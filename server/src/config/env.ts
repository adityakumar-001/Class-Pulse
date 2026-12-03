import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// The repository keeps one .env at the root, shared by both workspaces.
dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

const booleanFromString = z
  .string()
  .default("false")
  .transform((value) => value.toLowerCase() === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required."),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters."),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  COOKIE_SECURE: booleanFromString,
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  // One school usually shares a single NAT address, so per-IP limits must be
  // generous enough for the whole staff. Login attempts are additionally keyed
  // by email, which keeps brute-force protection per account.
  RATE_LIMIT_GENERAL_MAX: z.coerce.number().int().min(100).default(10_000),
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().min(5).default(10),
  RATE_LIMIT_REGISTER_MAX: z.coerce.number().int().min(5).default(100),
  RATE_LIMIT_REFRESH_MAX: z.coerce.number().int().min(50).default(1_000),
  SEED_ADMIN_NAME: z.string().default("School Admin"),
  SEED_ADMIN_EMAIL: z.email().default("admin@classpulse.school"),
  SEED_ADMIN_PASSWORD: z.string().min(8).default("Admin@12345"),
  SEED_TEACHER_PASSWORD: z.string().min(8).default("Teacher@12345"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map(
    (issue) => `  • ${issue.path.join(".")}: ${issue.message}`,
  );
  console.error(`Invalid environment configuration:\n${issues.join("\n")}`);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === "production",
  isDevelopment: raw.NODE_ENV === "development",
  corsOrigins: raw.CLIENT_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
} as const;

export type Env = typeof env;
