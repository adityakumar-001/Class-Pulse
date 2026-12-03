import { Schema, model, Types, type HydratedDocument } from "mongoose";
import type { Role } from "@classpulse/shared";

export interface AuditLogShape {
  actorId: Types.ObjectId | null;
  actorName: string;
  actorRole: Role | "system";
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ip: string;
  requestId: string;
  createdAt: Date;
  updatedAt: Date;
}

const auditLogSchema = new Schema<AuditLogShape>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    actorName: { type: String, default: "System", trim: true, maxlength: 80 },
    actorRole: { type: String, enum: ["admin", "teacher", "system"], default: "system" },
    action: { type: String, required: true, trim: true, maxlength: 60, index: true },
    entityType: { type: String, required: true, trim: true, maxlength: 40, index: true },
    entityId: { type: String, default: null, trim: true, maxlength: 60 },
    summary: { type: String, required: true, trim: true, maxlength: 300 },
    metadata: { type: Schema.Types.Mixed, default: null },
    ip: { type: String, default: "", maxlength: 80 },
    requestId: { type: String, default: "", maxlength: 80 },
  },
  { timestamps: true, versionKey: false },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

export type AuditLogDocument = HydratedDocument<AuditLogShape>;

export const AuditLog = model<AuditLogShape>("AuditLog", auditLogSchema);
