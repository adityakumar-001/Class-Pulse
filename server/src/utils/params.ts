import type { Request } from "express";
import { AppError } from "./AppError.js";

/** Express 5 types params as string | string[]; route ids must be a single value. */
export function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== "string" || value.trim() === "") {
    throw AppError.badRequest(`Missing ${name} parameter.`, "MISSING_PARAMETER");
  }
  return value;
}
