# 08 — Hardening, testing, and deployment

**Status:** Phase 8 complete · 3 December 2026

This document is the operational companion to the code. It records what was hardened, how the system is tested, the measured load profile, and the runbook for deploying, backing up, and restoring ClassPulse.

---

## 1. Production topology

ClassPulse ships as **one origin**: the Express process serves `/api/v1`, Socket.IO, and the built React SPA from `client/dist`.

```text
Browser
  │  HTTPS
  ▼
TLS reverse proxy (Caddy / Nginx / cloud load balancer)
  │  HTTP :4000
  ▼
Node 22 · Express 5
  ├── /api/v1/*        REST + readiness/liveness
  ├── /socket.io       live attendance, cover, leave, notifications
  └── /*               client/dist SPA fallback
  │
  ▼
MongoDB 7 (Atlas or self-hosted)
```

Why single origin: no CORS in production, one cookie scope, one TLS certificate, one health check, and no separate static host to keep in sync. The client still uses `CLIENT_ORIGIN` in development, where Vite runs on `:5173` and proxies `/api` and `/socket.io` to `:4000`.

Health endpoints:

| Endpoint                   | Purpose                                 | Success                                         |
| -------------------------- | --------------------------------------- | ----------------------------------------------- |
| `GET /api/v1/health`       | Liveness; process is accepting requests | `200`                                           |
| `GET /api/v1/health/ready` | Readiness; MongoDB is connected         | `200`, or `503` with `database: "disconnected"` |

The Docker image health check calls `/health/ready` every 30 seconds.

---

## 2. Environment variables

Copy `.env.example` to `.env` for local work. Production values are supplied by the platform (Docker Compose, CI, or the host secret manager).

| Variable                                | Default                 | Notes                                                                                             |
| --------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                              | `development`           | `production` enables the SPA static server and the strict CSP.                                    |
| `PORT`                                  | `4000`                  | HTTP port inside the container.                                                                   |
| `LOG_LEVEL`                             | `info`                  | Pino level. Use `debug` only while diagnosing.                                                    |
| `MONGODB_URI`                           | —                       | Required. Include the database name, e.g. `.../School-Management`.                                |
| `JWT_ACCESS_SECRET`                     | —                       | Required, ≥32 characters. Rotating it signs everyone out.                                         |
| `ACCESS_TOKEN_TTL`                      | `15m`                   | Short-lived access JWT.                                                                           |
| `REFRESH_TOKEN_TTL_DAYS`                | `7`                     | Opaque refresh cookie lifetime.                                                                   |
| `CLIENT_ORIGIN`                         | `http://localhost:5173` | Comma-separated CORS allowlist. In single-origin production use the public origin.                |
| `COOKIE_SECURE`                         | `false`                 | **Set `true` in production behind TLS.**                                                          |
| `TRUST_PROXY`                           | `0`                     | Number of reverse-proxy hops. Set `1` behind one proxy so client IPs and rate limits are correct. |
| `RATE_LIMIT_GENERAL_MAX`                | `10000`                 | Per IP per 15 minutes. Sized for a whole school behind one NAT address.                           |
| `RATE_LIMIT_LOGIN_MAX`                  | `10`                    | Per **sign-in identifier + IP** per 15 minutes.                                                   |
| `RATE_LIMIT_REGISTER_MAX`               | `100`                   | Per IP per hour.                                                                                  |
| `RATE_LIMIT_REFRESH_MAX`                | `1000`                  | Per IP per 15 minutes.                                                                            |
| `SEED_ADMIN_*`, `SEED_TEACHER_PASSWORD` | demo values             | Used by the idempotent seed. Change the admin password after first sign-in.                       |

Generate a production secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 3. Security review

### 3.1 Headers and transport

`helmet` is enabled for every request. `x-powered-by` is disabled. In production the app sets an explicit CSP rather than helmet's defaults:

| Directive                   | Value                                                 | Reason                                                                                |
| --------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `default-src`               | `'self'`                                              | Deny by default.                                                                      |
| `script-src`                | `'self'`                                              | No inline scripts; Vite emits hashed assets.                                          |
| `script-src-attr`           | `'none'`                                              | No inline event handlers.                                                             |
| `style-src`                 | `'self' 'unsafe-inline' https://fonts.googleapis.com` | Tailwind injects style attributes; Google Fonts supplies the display font stylesheet. |
| `font-src`                  | `'self' https://fonts.gstatic.com data:`              | Font files.                                                                           |
| `img-src`                   | `'self' data:`                                        | Same-origin profile photos and data-URL crop previews.                                |
| `connect-src`               | `'self'`                                              | REST and Socket.IO stay same-origin.                                                  |
| `frame-ancestors`           | `'self'`                                              | Clickjacking protection.                                                              |
| `object-src`                | `'none'`                                              | No plugins.                                                                           |
| `base-uri`, `form-action`   | `'self'`                                              | No base/form hijacking.                                                               |
| `upgrade-insecure-requests` | enabled                                               | Force HTTPS asset URLs.                                                               |

Helmet also sets HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, and cross-origin isolation headers. API responses carry `Cache-Control: no-store` so authenticated JSON is never cached by a shared proxy.

CORS is an explicit allowlist from `CLIENT_ORIGIN` with credentials enabled; unknown origins receive no `Access-Control-Allow-Origin` header. JSON bodies are capped at 1 MB.

### 3.2 Authentication and authorization

- Access tokens are 15-minute JWTs; refresh tokens are opaque 48-byte values stored only as SHA-256 hashes.
- Refresh tokens rotate on every use and are claimed atomically, so a replayed token cannot mint two sessions.
- The refresh cookie is `httpOnly`, `SameSite=Lax`, path-scoped, and `Secure` when `COOKIE_SECURE=true`.
- Logout revokes the session; changing a password revokes every other device.
- Pending, suspended, and rejected teachers cannot sign in.
- Every admin route is guarded by `requireAuth` + `requireRole("admin")`; teacher routes resolve the teacher from the token, not from a client-supplied ID.
- RBAC is enforced server-side. The SPA guards are a UX layer only; the E2E suite verifies a teacher is redirected away from `/admin` and receives `403` from the API.

### 3.3 Rate limits

Limits are configurable because a school typically shares one public IP.

| Limiter     | Default         | Key                 | Rationale                                                              |
| ----------- | --------------- | ------------------- | ---------------------------------------------------------------------- |
| General API | 10,000 / 15 min | Client IP           | One school behind NAT must not throttle itself.                        |
| Login       | 10 / 15 min     | **Identifier + IP** | Brute-force protection per account without locking out the staff room. |
| Register    | 100 / hour      | Client IP           | Onboarding a cohort is possible; bulk abuse is bounded.                |
| Refresh     | 1,000 / 15 min  | Client IP           | 60 teachers reloading through one NAT is normal.                       |

The limiter is in-memory. A multi-instance deployment would need a shared store (Redis) or sticky sessions; the current topology is a single Node process.

### 3.4 Input, injection, and data exposure

- Every request body, query, and route parameter is parsed with Zod schemas from `@classpulse/shared`.
- Mongoose casts and validates; audit search escapes user regex input.
- Errors use one envelope (`success: false`, `error.code`, `error.message`, `requestId`) and never expose stack traces in production.
- Pino redacts `authorization`, `cookie`, `password`, `passwordHash`, and `refreshToken`.
- Passwords are hashed with bcrypt; refresh tokens are never stored in plaintext.
- CSV exports escape quotes, commas, and newlines.

### 3.5 Dependency scan

```bash
npm audit --omit=dev --audit-level=high
# found 0 vulnerabilities
```

An earlier `ws` advisory reached the tree through `socket.io-client`. It is pinned with a root `overrides` entry (`ws@8.23.1`) and the lockfile was deduped. CI fails on high-severity production advisories.

### 3.6 Residual risks

| Risk                                     | Status / mitigation                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| No MFA                                   | Accepted for a school demo; add TOTP/SSO before handling sensitive district data.                                                    |
| No self-service password reset           | Admin can reset a teacher password; email delivery is not configured.                                                                |
| In-memory rate limits and fairness cache | Correct for one instance; use Redis before horizontal scaling.                                                                       |
| CSP allows inline styles                 | Required by Tailwind's generated style attributes. Scripts remain strict.                                                            |
| Google Fonts is a third-party request    | Allowlisted in CSP; self-host the font files for a fully offline deployment.                                                         |
| No CSRF token                            | Refresh cookie is `SameSite=Lax`, API is JSON-only, and CORS is allowlisted. Add a double-submit token if the cookie policy changes. |
| No WAF / DDoS protection                 | Terminate TLS at a provider that offers it, or put Cloudflare in front.                                                              |
| Atlas network latency                    | Remote free-tier clusters add 300–800 ms per query; co-locate the app and database.                                                  |

---

## 4. Test suite

### 4.1 Unit and integration

```bash
npm test
```

Vitest + Supertest, **5 files / 27 tests**:

| File                            | Covers                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `assignment-allocation.test.ts` | Subject allocation and coverage rules.                                                    |
| `fairness.test.ts`              | Candidate ranking, caps, weights, recency.                                                |
| `leave-rules.test.ts`           | Leave overlap, date bounds, status transitions.                                           |
| `timetable-generator.test.ts`   | Period quotas, Saturday rules, hard conflicts.                                            |
| `http-hardening.test.ts`        | Helmet headers, no `x-powered-by`, `no-store`, readiness `503`, JSON 404, CORS allowlist. |

Tests run with `NODE_ENV=test`; the logger is silenced so CI output stays readable.

### 4.2 End-to-end

```bash
# local, using the installed Chrome
$env:PLAYWRIGHT_CHANNEL="chrome"; npm run e2e

# CI / Linux, using Playwright's Chromium
npm run e2e
```

Playwright **18 tests** across four projects:

| Project   | Tests | What it proves                                                                                                                                        |
| --------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setup`   | 2     | Admin and teacher sign-in; writes `playwright/.auth/*.json`.                                                                                          |
| `public`  | 4     | Landing page, unauthenticated redirect, invalid credentials, mobile-number sign-in.                                                                   |
| `admin`   | 7     | Dashboard totals, people/academic pages, attendance/timetable/substitutions/leaves, reports tabs, settings/audit/notifications, profile, print sheet. |
| `teacher` | 5     | Dashboard, all workspace routes, workload/fairness, print sheet, admin-console rejection.                                                             |

Refresh tokens rotate, so a static `storageState` file goes stale after the first page boot. `e2e/fixtures.ts` writes the rotated cookie back after every test; tests run with `workers: 1` to keep that update race-free. The config reuses running dev servers locally and starts them itself in CI.

### 4.3 CI

`.github/workflows/ci.yml` has two jobs:

1. **verify** — `npm ci`, `format:check`, `lint`, `typecheck`, `test`, `build`, and `npm audit --omit=dev --audit-level=high`.
2. **e2e** — MongoDB 7 service, Chromium install, shared build, `npm run seed`, `npm run e2e`; uploads the Playwright report on failure.

`npm run verify` runs the same local gate: format, lint, typecheck, unit tests, and build.

### 4.4 Manual checks completed

- Browser smoke across all admin and teacher surfaces after a clean API restart.
- Print preview for admin and teacher timetables (A4 landscape, shell hidden, school/version/effective-date headers).
- Backup verification against the live Atlas database, then a restore drill into a scratch database.
- Docker image build and container boot (see §9).
- Load probe with and without timetable generation (see §6).

---

## 5. ESLint and formatting

```bash
npm run lint
npm run format:check
npm run format
```

ESLint 10 flat config covers TypeScript, React hooks, React refresh, Node globals, and the E2E/scripts folders. Two React Compiler-era hook rules that conflict with established patterns (`set-state-in-effect`, `incompatible-library`) are disabled explicitly; the remaining hook warnings are advisory. Prettier is the single formatter for TS, JSON, YAML, Markdown, and CSS.

---

## 6. Load and performance

### 6.1 Method

`scripts/loadtest.mjs` signs in once, warms every endpoint, then runs a fixed-duration loop with a configurable concurrency. It reports requests/second, p50/p95/p99, status counts, and separates `429` responses from real errors.

```bash
npm run loadtest
npm run loadtest -- --duration=10000 --concurrency=8
npm run loadtest -- --duration=2000 --concurrency=2 --generation
```

The results below were measured on **3 December 2026** from a Windows development machine against the **MongoDB Atlas free tier** (remote cluster), with the API running locally in development mode. Absolute numbers are therefore dominated by internet round-trip time; use them as a regression baseline, not as a production SLA.

### 6.2 Dashboard probe (10 s per scenario, concurrency 8)

| Scenario                          | Requests |     RPS |    p50 |      p95 |      p99 | Errors |
| --------------------------------- | -------: | ------: | -----: | -------: | -------: | -----: |
| `/health`                         |   47,522 | 4,752.2 |   1 ms |     5 ms |     8 ms |      0 |
| `/admin/overview`                 |       87 |     8.7 | 859 ms | 1,560 ms | 2,602 ms |      0 |
| `/admin/teachers?page=1&limit=50` |      114 |    11.4 | 578 ms | 1,618 ms | 1,889 ms |      0 |
| `/admin/reports/workload`         |      568 |    56.8 | 134 ms |   177 ms |   237 ms |      0 |
| `/notifications?page=1&limit=20`  |      172 |    17.2 | 318 ms | 1,086 ms | 1,111 ms |      0 |

Single-user latency on the same cluster was ~546 ms p50 for the admin overview, ~494 ms for the teacher directory, ~148 ms for the workload report, and ~301 ms for notifications.

### 6.3 Timetable generation

Three consecutive generations of the full 48-section, 20,736-slot timetable:

| Attempt | HTTP | Server-side | End-to-end | Hard conflicts | Soft warnings |
| ------- | ---: | ----------: | ---------: | -------------: | ------------: |
| 1       |  201 |    1,027 ms |   7,647 ms |              0 |             0 |
| 2       |  201 |      899 ms |  18,425 ms |              0 |             0 |
| 3       |  201 |      920 ms |  10,683 ms |              0 |             0 |

The solver itself is ~1 second. Most end-to-end time is writing 20,736 slots to a remote Atlas cluster; a co-located database removes most of that gap.

### 6.4 Performance changes made in Phase 8

- **Fairness read cache** — `getFairnessOverview` used to rebuild weekly stats on every report request, pulling all 20,736 timetable slots. It now caches the assembled result for 5 minutes, dedupes concurrent rebuilds, and is invalidated by cover, leave, and attendance mutations. Workload reports improved from ~1.3 RPS / 6.4 s p50 to ~57 RPS / 134 ms p50 under the same probe.
- **Published-slot cache** — published timetables are immutable, so their teacher/day/period map is cached in memory and reused across weekly-stat rebuilds.
- **Admin overview batching** — the teacher status counts, master-data counts, subject rollup, and recent-teacher list now run in one `Promise.all` batch instead of two sequential batches.
- **Teacher list** — profiles and the subject lookup run in parallel, removing one round trip from every directory page.
- **Rate limits** — general and refresh limits were raised to school-NAT levels; login is keyed by sign-in identifier + IP so one campus address cannot lock out the staff room.

### 6.5 Capacity guidance

A single instance is comfortably sized for the stated school: 60 teachers, 48 sections, one admin team. The read-heavy surfaces stay under ~0.9 s p50 even on a remote free-tier Atlas cluster; co-locating MongoDB with the app should bring them under ~100 ms. Timetable generation is a bursty admin action; run it outside class hours and expect a few seconds of write time on a remote cluster. Add Redis before running more than one Node instance, because the rate limiter and fairness cache are process-local.

---

## 7. MongoDB Atlas

1. Create an M0/M10 cluster in the region closest to the app.
2. Create a database user with `readWrite` on the application database only.
3. Add the app's egress IP to **Network Access** (use a static NAT/EIP in production; avoid `0.0.0.0/0`).
4. Set `MONGODB_URI` to `mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority`.
5. Enable **Cloud Backup** (continuous or daily snapshots) on the cluster. Snapshots complement the logical backups in §8.
6. On first boot, Mongoose creates the schema indexes. To make this explicit and to drop obsolete indexes, run:

```bash
npm run db:indexes                       # source checkout (tsx)
node server/dist/scripts/syncIndexes.js  # production image (compiled, no dev deps)
```

The drill on 3 December 2026 synced 18 models, created any missing indexes, and dropped one obsolete `Timetable.academicYear_1` index. Index declarations live with the schemas (`42` `index(...)` declarations and `21` unique constraints); `db:verify-backup` reports the index count per collection after a restore.

---

## 8. Backups and restore

### 8.1 Logical backup

The backup script captures every user collection as canonical MongoDB Extended JSON, gzips it, and records a manifest of document counts. ObjectIds, dates, Decimal128, and binary values survive the round trip.

```bash
npm run db:backup
# E:\ClassPulse\backups\School-Management-2026-12-03T03-11-15-922Z.json.gz

npm run db:backup -- --out backups/nightly.json.gz

# Inside the production image (compiled, no dev dependencies):
docker compose exec app node server/dist/scripts/backup.js
```

`backups/` is git-ignored and is a Docker volume in the Compose deployment. Copy backups off the host (object storage, another region) — a backup on the same disk is not a disaster recovery plan.

### 8.2 Verify a backup

```bash
npm run db:verify-backup
```

The verifier captures the live database, writes a temporary compressed backup, restores it into a short-lived scratch database (`cp_check_<timestamp>`), compares every collection count and index count, then drops the scratch database. A non-zero exit means the backup is not trustworthy.

Example drill (3 December 2026): 18 collections, 356,598 compressed bytes, all collection and index counts matched, scratch database dropped.

### 8.3 Restore

```bash
# Restore into an empty scratch database (safe drill)
npm run db:restore -- --in backups/nightly.json.gz --db classpulse_restore

# Replace an existing target database
npm run db:restore -- --in backups/nightly.json.gz --db classpulse_restore --drop

# Restore over the live database (requires --force)
npm run db:restore -- --in backups/nightly.json.gz --db School-Management --drop --force
```

Safety rails: the script refuses to restore into the live database without `--force`, and refuses a non-empty target without `--drop`. Restore is **not** transactional across collections; stop the app (or put it in maintenance mode) before a live restore, and take a fresh backup first.

### 8.4 Schedule

| Frequency           | Action                                                                    |
| ------------------- | ------------------------------------------------------------------------- |
| Daily               | Atlas snapshot (provider-managed) + `npm run db:backup`, copied off-host. |
| Weekly              | `npm run db:verify-backup` in a maintenance window.                       |
| Before every deploy | `npm run db:backup` and record the file name in the change ticket.        |
| Quarterly           | Full restore drill into a scratch database and a smoke test against it.   |

Retention is a policy decision; a reasonable starting point is 7 daily, 4 weekly, and 12 monthly copies.

---

## 9. Deployment

### 9.1 Docker Compose (single host)

The repository ships a multi-stage `Dockerfile` and a `docker-compose.yml` with MongoDB 7, a persistent database volume, a backups volume, and a readiness health check.

```bash
# 1. Create the production environment file (never commit it)
copy .env.example .env

# 2. Set at minimum:
#    NODE_ENV=production
#    JWT_ACCESS_SECRET=<48 random bytes>
#    CLIENT_ORIGIN=https://classpulse.example.com
#    COOKIE_SECURE=true
#    TRUST_PROXY=1
#    SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD

# 3. Build and start
docker compose up -d --build

# 4. First boot: create/refresh master data and demo accounts
docker compose exec app node server/dist/seed/run.js

# 5. Check readiness
curl http://localhost:4000/api/v1/health/ready
```

The Compose file defaults to a bundled `mongo:7` service. To use Atlas instead, remove the `mongo` service and set `MONGODB_URI` to the Atlas URI in the `app` environment (or an `.env` file consumed by Compose).

The app container runs as the unprivileged `node` user, exposes only port 4000, and has a `HEALTHCHECK` that fails when MongoDB is unreachable.

### 9.2 TLS reverse proxy

Terminate TLS in front of the app and forward the original scheme and client IP. Caddy example:

```caddyfile
classpulse.example.com {
  reverse_proxy 127.0.0.1:4000
}
```

Nginx equivalent:

```nginx
server {
  listen 443 ssl http2;
  server_name classpulse.example.com;

  location / {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
```

With one proxy hop, set `TRUST_PROXY=1` and `COOKIE_SECURE=true`.

### 9.3 Without Docker

```bash
npm ci
npm run build
npm run seed:prod        # node server/dist/seed/run.js
NODE_ENV=production node server/dist/server.js
```

`server/dist` and `client/dist` must both exist. The server serves the SPA only when `NODE_ENV=production`.

### 9.4 Upgrade and rollback

1. Back up the database.
2. Pull the new image / code.
3. Run migrations if any (there are none yet; schema changes are additive and index sync is `npm run db:indexes`).
4. Restart the app; readiness must return `200`.
5. Smoke the admin dashboard, a teacher login, and one timetable read.
6. Roll back by redeploying the previous image. Database changes are backward-compatible for the current release line.

---

## 10. Runbook

### First deploy

- [ ] Production `.env` set: `NODE_ENV`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `CLIENT_ORIGIN`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`.
- [ ] DNS and TLS certificate active.
- [ ] `docker compose up -d --build` or the equivalent Node process.
- [ ] `docker compose exec app node server/dist/scripts/syncIndexes.js` once (or `npm run db:indexes` from a source checkout).
- [ ] `npm run seed:prod` (idempotent).
- [ ] Change the seeded admin password.
- [ ] `/api/v1/health/ready` returns `200` through the proxy.
- [ ] Sign in as admin and as a teacher; open the timetable print view.
- [ ] Take the first backup and verify it.

### Daily

- Check readiness and container health.
- Review 5xx/429 rates in the logs (`RATE_LIMITED` is expected only under abuse or a mis-sized limit).
- Confirm the Atlas snapshot completed and the off-host logical backup exists.

### Weekly

- `npm run db:verify-backup`.
- `npm audit --omit=dev --audit-level=high`.
- Review audit-log anomalies (repeated status changes, unusual leave approvals).

### Incident quick reference

| Symptom                         | Check                                           | Action                                                                            |
| ------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------- |
| Readiness `503`                 | Atlas status, IP allowlist, `MONGODB_URI`       | Restore connectivity; restart the app; fail over to the replica if Atlas is down. |
| Everyone gets `429`             | `RATE_LIMIT_GENERAL_MAX`, proxy `TRUST_PROXY`   | Raise the limit or fix proxy hops; restart to clear the in-memory window.         |
| One account cannot sign in      | Login limiter (10/15 min per email+IP)          | Wait for the window, or restart the API to clear the limiter.                     |
| Cover board empty after absence | Attendance status, published timetable, holiday | Re-mark attendance, regenerate cover from the substitution board.                 |
| Timetable generation fails      | Validation panel, curriculum rules, assignments | Fix the reported hard conflict; regenerate with a new seed.                       |
| Bad deploy                      | Health check, logs                              | Roll back the image; restore the pre-deploy backup only if data changed.          |

### Demo and handover

`npm run seed` is idempotent and keeps the demo dataset: admin, master data, 60 active teachers + 4 pending applicants, assignments, a published timetable, attendance, leaves, and substitutions. There is deliberately **no destructive reset command**; erase demo data only when the school explicitly asks.

---

## 11. Known issues

1. **Remote Atlas latency** — the measured p50s include 300–800 ms internet round trips. Co-locate the app and database for production.
2. **Timetable generation write time** — ~20,736 slot documents take several seconds to persist to a remote cluster, even though the solver takes ~1 second.
3. **Single-instance assumptions** — rate limits and the fairness cache are in-memory; horizontal scaling needs Redis (or sticky sessions for the limiter) and a shared cache.
4. **No email/SMS delivery** — notifications are in-app only; password reset is admin-assisted.
5. **No MFA** — acceptable for the current scope, but required before handling sensitive student/staff data at scale.
6. **CSP permits inline styles** — Tailwind's generated style attributes require `'unsafe-inline'` for `style-src`; scripts remain `'self'` only.
7. **Google Fonts is external** — self-host the font files for an offline or privacy-sensitive deployment.
8. **Postman Phase 3 school-hours assertions** — check-in/out requests require 07:00–16:00 IST; run that folder during school hours or expect `OUTSIDE_SCHOOL_HOURS`.
9. **Dummy data is retained** — leaves/substitutions from earlier phase testing remain in the demo database by design.
10. **No registry publishing** — the Docker image is built locally; add a registry/pipeline step before multi-host deployment.

---

## 12. Phase 8 exit criteria

| Criterion                                             | Evidence                                                                                                        |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| A new developer can run the app from the README       | README quick start, env table, commands, and this runbook.                                                      |
| CI passes lint, typecheck, unit, integration, and E2E | `.github/workflows/ci.yml`; local `npm run verify` and `npm run e2e` (16/16).                                   |
| Staging demo completes the full admin/teacher journey | Playwright admin (6) and teacher (5) journeys; manual smoke and print checks.                                   |
| Backups and restore are verified                      | `npm run db:verify-backup`: 18 collections and all indexes matched; restore drill dropped the scratch database. |
| Known issues are documented                           | §11.                                                                                                            |

---

## 13. Related documents

- [02 — Architecture](02-architecture.md)
- [05 — API map](05-api-map.md)
- [06 — UI map](06-ui-map.md)
- [07 — Build plan](07-build-plan.md)
- [README](../README.md)
