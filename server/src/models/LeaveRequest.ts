import { Schema, model, Types, type HydratedDocument } from "mongoose";
import { LEAVE_STATUSES, LEAVE_TYPES, type LeaveStatus, type LeaveType } from "@classpulse/shared";

export interface LeaveRequestShape {
  teacherId: Types.ObjectId;
  academicYear: string;
  fromDateKey: string;
  toDateKey: string;
  type: LeaveType;
  reason: string;
  status: LeaveStatus;
  reviewedBy: Types.ObjectId | null;
  reviewerName: string;
  reviewNote: string;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const leaveRequestSchema = new Schema<LeaveRequestShape>(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    fromDateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    toDateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    type: { type: String, enum: LEAVE_TYPES, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    status: { type: String, enum: LEAVE_STATUSES, default: "pending", index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewerName: { type: String, default: "", trim: true, maxlength: 80 },
    reviewNote: { type: String, default: "", trim: true, maxlength: 300 },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

leaveRequestSchema.index({ teacherId: 1, status: 1, fromDateKey: -1 });
leaveRequestSchema.index({ status: 1, createdAt: 1 });
leaveRequestSchema.index({ fromDateKey: 1, toDateKey: 1 });
leaveRequestSchema.index({ academicYear: 1, status: 1, fromDateKey: 1 });

export type LeaveRequestDocument = HydratedDocument<LeaveRequestShape>;

export const LeaveRequest = model<LeaveRequestShape>("LeaveRequest", leaveRequestSchema);
