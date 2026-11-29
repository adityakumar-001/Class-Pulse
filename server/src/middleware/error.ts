import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/AppError.js";

interface MongoDuplicateError {
  code?: number;
  keyValue?: Record<string, unknown>;
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = res.locals.requestId as string | undefined;

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details?.length ? { details: error.details } : {}),
      },
      requestId,
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check the highlighted fields and try again.",
        details: error.issues.map((issue) => ({
          field: issue.path.join(".") || undefined,
          message: issue.message,
        })),
      },
      requestId,
    });
    return;
  }

  if (error instanceof jwt.TokenExpiredError) {
    res.status(401).json({
      success: false,
      error: { code: "TOKEN_EXPIRED", message: "Your session has expired." },
      requestId,
    });
    return;
  }

  if (error instanceof jwt.JsonWebTokenError) {
    res.status(401).json({
      success: false,
      error: { code: "INVALID_TOKEN", message: "Your session is invalid." },
      requestId,
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "One or more fields are invalid.",
        details: Object.values(error.errors).map((item) => ({ message: item.message })),
      },
      requestId,
    });
    return;
  }

  const duplicate = error as MongoDuplicateError;
  if (duplicate?.code === 11000) {
    const fields = Object.keys(duplicate.keyValue ?? {});
    const field = fields[0];
    res.status(409).json({
      success: false,
      error: {
        code: field === "email" ? "EMAIL_IN_USE" : "DUPLICATE_VALUE",
        message:
          field === "email"
            ? "An account with this email already exists."
            : "A record with this value already exists.",
      },
      requestId,
    });
    return;
  }

  logger.error(
    { err: error, requestId, method: req.method, url: req.originalUrl },
    "Unhandled error",
  );

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: env.isProduction
        ? "Something went wrong. Please try again."
        : error instanceof Error
          ? error.message
          : "Unknown server error.",
    },
    requestId,
  });
}
