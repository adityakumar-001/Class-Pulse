import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import type { Request, Response } from "express";
import { parseLoginIdentifier } from "@classpulse/shared";
import { env } from "../config/env.js";

function limitHandler(_req: Request, res: Response): void {
  res.status(429).json({
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many attempts. Please wait a few minutes and try again.",
    },
    requestId: res.locals.requestId,
  });
}

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_GENERAL_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: limitHandler,
});

/**
 * Brute-force protection is per account, not per campus IP: a whole school can
 * sign in from one NAT address, so the IP alone would lock everyone out.
 */
function loginKey(req: Request): string {
  const body = req.body as { identifier?: unknown; email?: unknown } | undefined;
  const raw = [body?.identifier, body?.email].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );
  const identity = raw ? parseLoginIdentifier(raw) : null;
  const key = identity
    ? `${identity.kind}:${identity.value}`
    : raw
      ? raw.trim().toLowerCase().slice(0, 120)
      : "unknown";
  return `${ipKeyGenerator(req.ip ?? "0.0.0.0")}:${key}`;
}

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_LOGIN_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: limitHandler,
  keyGenerator: loginKey,
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.RATE_LIMIT_REGISTER_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: limitHandler,
});

export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_REFRESH_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: limitHandler,
});
