import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { AppError } from "../utils/AppError.js";

/**
 * Validates and replaces the request body with the parsed result.
 * Query/param schemas can be added when list endpoints arrive.
 */
export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join(".") || undefined,
        message: issue.message,
      }));

      next(
        new AppError(
          422,
          "VALIDATION_ERROR",
          "Please check the highlighted fields and try again.",
          details,
        ),
      );
      return;
    }

    req.body = result.data;
    next();
  };
}
