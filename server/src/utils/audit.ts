import type { Request } from "express";
import { logger } from "../config/logger.js";
import { AuditLog } from "../models/AuditLog.js";

export interface AuditInput {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
}

/**
 * Audit logging must never break the operation it records, so failures are
 * logged and swallowed. The audit trail is append-only and retained.
 */
export async function writeAuditLog(req: Request, input: AuditInput): Promise<void> {
  try {
    await AuditLog.create({
      actorId: req.user?._id ?? null,
      actorName: req.user?.fullName ?? "System",
      actorRole: req.user?.role ?? "system",
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      ip: req.ip ?? "",
      requestId: (req.res?.locals.requestId as string | undefined) ?? "",
    });
  } catch (error) {
    logger.warn({ err: error, action: input.action }, "Could not write audit log entry");
  }
}
