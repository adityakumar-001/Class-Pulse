import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError.js";
import { verifyAccessToken } from "../utils/tokens.js";
import { User } from "../models/User.js";

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.header("authorization");
    if (!header?.startsWith("Bearer ")) {
      throw AppError.unauthorized("Authentication is required.", "MISSING_TOKEN");
    }

    const token = header.slice("Bearer ".length).trim();
    if (!token) {
      throw AppError.unauthorized("Authentication is required.", "MISSING_TOKEN");
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw AppError.unauthorized("Your session has expired.", "TOKEN_EXPIRED");
      }
      throw AppError.unauthorized("Your session is invalid.", "INVALID_TOKEN");
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      throw AppError.unauthorized("This account no longer exists.", "ACCOUNT_NOT_FOUND");
    }

    if (user.status !== "active") {
      throw AppError.forbidden(
        "This account is not active. Contact the school admin.",
        "ACCOUNT_INACTIVE",
      );
    }

    req.user = user;
    req.auth = {
      userId: user._id.toString(),
      role: user.role,
      sessionId: payload.sid,
    };

    next();
  } catch (error) {
    next(error);
  }
}
