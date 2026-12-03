#!/usr/bin/env node
/**
 * Lightweight load probe for the ClassPulse API.
 *
 * Usage:
 *   npm run loadtest
 *   npm run loadtest -- --duration=10000 --concurrency=12
 *   npm run loadtest -- --generation
 *
 * The script signs in once, exercises read-heavy dashboard/report endpoints,
 * and optionally benchmarks timetable generation. It prints p50/p95/p99
 * latency and requests per second per scenario.
 */

const BASE_URL = (process.env.LOADTEST_BASE_URL ?? "http://127.0.0.1:4000/api/v1").replace(
  /\/$/,
  "",
);
const EMAIL = process.env.LOADTEST_EMAIL ?? "admin@classpulse.school";
const PASSWORD = process.env.LOADTEST_PASSWORD ?? "Admin@12345";

function flag(name, fallback) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : fallback;
}

const DURATION_MS = Number(flag("duration", "6000"));
const CONCURRENCY = Math.max(1, Number(flag("concurrency", "8")));
const WITH_GENERATION = process.argv.includes("--generation");

function isoDateInKolkata(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function nextWorkingDate() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 1);
  while (date.getUTCDay() === 0) date.setUTCDate(date.getUTCDate() + 1);
  return isoDateInKolkata(date);
}

function percentile(sorted, ratio) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.floor(sorted.length * ratio));
  return sorted[index];
}

async function login() {
  const response = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const body = await response.json();
  if (!response.ok || !body.data?.accessToken) {
    throw new Error(`Login failed (${response.status}): ${body.error?.message ?? "unknown"}`);
  }
  return body.data.accessToken;
}

async function runScenario(name, path, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const latencies = [];
  const statuses = {};
  let errors = 0;
  let rateLimited = 0;
  let count = 0;
  const endAt = Date.now() + DURATION_MS;

  async function worker() {
    while (Date.now() < endAt) {
      const started = performance.now();
      try {
        const response = await fetch(`${BASE_URL}${path}`, { headers });
        await response.arrayBuffer();
        statuses[response.status] = (statuses[response.status] ?? 0) + 1;
        if (response.status === 429) {
          rateLimited += 1;
        } else if (!response.ok) {
          errors += 1;
        }
      } catch {
        statuses.network = (statuses.network ?? 0) + 1;
        errors += 1;
      }
      latencies.push(performance.now() - started);
      count += 1;
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  latencies.sort((a, b) => a - b);

  return {
    name,
    requests: count,
    errors,
    rateLimited,
    statuses,
    rps: Number((count / (DURATION_MS / 1000)).toFixed(1)),
    p50Ms: Math.round(percentile(latencies, 0.5)),
    p95Ms: Math.round(percentile(latencies, 0.95)),
    p99Ms: Math.round(percentile(latencies, 0.99)),
  };
}

async function runGeneration(token) {
  const samples = [];
  const effectiveFrom = nextWorkingDate();
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const started = performance.now();
    const response = await fetch(`${BASE_URL}/admin/timetables/generate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ effectiveFrom }),
    });
    const body = await response.json();
    samples.push({
      attempt,
      status: response.status,
      durationMs: Math.round(performance.now() - started),
      serverDurationMs: body.data?.counts?.durationMs ?? null,
      hardConflicts: body.data?.validation?.summary?.hardConflicts ?? null,
      softWarnings: body.data?.validation?.summary?.softWarnings ?? null,
    });
    if (!response.ok) {
      throw new Error(
        `Generation failed (${response.status}): ${body.error?.message ?? "unknown"}`,
      );
    }
  }
  return { effectiveFrom, samples };
}

async function main() {
  console.log(`ClassPulse load probe → ${BASE_URL} (${DURATION_MS}ms per scenario)`);
  const token = await login();
  const scenarios = [
    ["health", "/health"],
    ["admin-overview", "/admin/overview"],
    ["teacher-directory", "/admin/teachers?page=1&limit=50"],
    ["workload-report", "/admin/reports/workload"],
    ["notifications", "/notifications?page=1&limit=20"],
  ];

  const results = [];
  // Warm connections and report caches so the probe measures steady state,
  // not first-request cold starts.
  for (const [, path] of scenarios) {
    await fetch(`${BASE_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((response) => response.arrayBuffer())
      .catch(() => undefined);
  }

  for (const [name, path] of scenarios) {
    results.push(await runScenario(name, path, token));
    console.log(`  ${name}: ${JSON.stringify(results.at(-1))}`);
  }

  const output = { baseUrl: BASE_URL, concurrency: CONCURRENCY, results };
  if (WITH_GENERATION) {
    output.generation = await runGeneration(token);
    console.log(`  generation: ${JSON.stringify(output.generation)}`);
  }

  const failed = results.filter((result) => result.errors > 0);
  const throttled = results.filter((result) => result.rateLimited > 0);
  if (throttled.length > 0) {
    console.warn(
      `\n${throttled.length} scenario(s) hit the general rate limiter (429). ` +
        "Raise RATE_LIMIT_GENERAL_MAX on the target server for a capacity probe.",
    );
  }
  if (failed.length > 0) {
    console.error(`\n${failed.length} scenario(s) returned errors.`);
    process.exitCode = 1;
  }
  console.log(`\n${JSON.stringify(output, null, 2)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
