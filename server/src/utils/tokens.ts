import { createHash, randomBytes } from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { Role } from "@classpulse/shared";
import { env } from "../config/env.js";

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  sid: string;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"],
    issuer: "classpulse",
    audience: "classpulse-web",
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: "classpulse",
    audience: "classpulse-web",
  });

  if (typeof decoded === "string" || !decoded.sub || !decoded.role || !decoded.sid) {
    throw new jwt.JsonWebTokenError("Malformed access token");
  }

  return {
    sub: decoded.sub,
    role: decoded.role as Role,
    sid: String(decoded.sid),
  };
}
