import type { Request, Response } from "express";
import {
  REFRESH_COOKIE_NAME,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
} from "@classpulse/shared";
import { sendSuccess } from "../../utils/http.js";
import {
  clearRefreshCookie,
  clearSessionHint,
  setRefreshCookie,
  setSessionHint,
} from "./auth.cookies.js";
import {
  changePassword,
  loginUser,
  logoutSession,
  refreshSession,
  registerUser,
  toAuthUser,
  type SessionMeta,
} from "./auth.service.js";

function sessionMeta(req: Request): SessionMeta {
  return {
    ip: req.ip ?? "",
    userAgent: req.header("user-agent") ?? "",
  };
}

function refreshTokenFrom(req: Request): string | undefined {
  const value = req.cookies?.[REFRESH_COOKIE_NAME];
  return typeof value === "string" ? value : undefined;
}

export async function register(req: Request, res: Response): Promise<void> {
  const result = await registerUser(req.body as RegisterInput);
  sendSuccess(res, result, 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await loginUser(req.body as LoginInput, sessionMeta(req));
  setRefreshCookie(res, result.refreshToken);
  setSessionHint(res);
  sendSuccess(res, {
    user: result.user,
    accessToken: result.accessToken,
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  try {
    const result = await refreshSession(refreshTokenFrom(req), sessionMeta(req));
    setRefreshCookie(res, result.refreshToken);
    setSessionHint(res);
    sendSuccess(res, {
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (error) {
    clearRefreshCookie(res);
    clearSessionHint(res);
    throw error;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  await logoutSession(refreshTokenFrom(req));
  clearRefreshCookie(res);
  clearSessionHint(res);
  sendSuccess(res, { message: "You have been signed out." });
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Authentication is required." },
    });
    return;
  }

  sendSuccess(res, { user: toAuthUser(req.user) });
}

export async function updatePassword(req: Request, res: Response): Promise<void> {
  if (!req.user || !req.auth) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Authentication is required." },
    });
    return;
  }

  const result = await changePassword(
    req.auth.userId,
    req.auth.sessionId,
    req.body as ChangePasswordInput,
  );
  sendSuccess(res, result);
}
