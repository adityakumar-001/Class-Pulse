import type { CookieOptions, Response } from "express";
import { API_PREFIX, REFRESH_COOKIE_NAME, SESSION_HINT_COOKIE_NAME } from "@classpulse/shared";
import { env } from "../../config/env.js";

const refreshTtlMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

function baseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: `${API_PREFIX}/auth`,
  };
}

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    maxAge: refreshTtlMs,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions());
}

/**
 * A non-httpOnly, non-secret hint that a refresh session may exist. It lets the client skip
 * the boot refresh request for first-time visitors instead of logging an expected 401.
 */
export function setSessionHint(res: Response): void {
  res.cookie(SESSION_HINT_COOKIE_NAME, "1", {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
    maxAge: refreshTtlMs,
  });
}

export function clearSessionHint(res: Response): void {
  res.clearCookie(SESSION_HINT_COOKIE_NAME, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
  });
}
