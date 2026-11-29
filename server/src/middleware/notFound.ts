import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError.js";

export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(
    new AppError(
      404,
      "ROUTE_NOT_FOUND",
      `The route ${req.method} ${req.originalUrl} does not exist.`,
    ),
  );
}
