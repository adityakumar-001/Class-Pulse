import { Schema, model, Types, type HydratedDocument } from "mongoose";
import {
  ATTENDANCE_SOURCES,
  ATTENDANCE_STATUSES,
  type AttendanceSource,
  type AttendanceStatus,
} from "@classpulse/shared";

export interface TeacherAttendanceShape {
  teacherId: Types.ObjectId;
  dateKey: string;
  academicYear: string;
  status: AttendanceStatus;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  campusMinutes: number;
  breakMinutes: number;
  dutyMinutes: number;
  shortDuty: boolean;
  source: AttendanceSource;
  markedBy: Types.ObjectId | null;
  markedByName: string;
  note: string;
  leaveRequestId: Types.ObjectId | null;
  locked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const teacherAttendanceSchema = new Schema<TeacherAttendanceShape>(
  {
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true, index: true },
    checkInAt: { type: Date, default: null },
    checkOutAt: { type: Date, default: null },
    campusMinutes: { type: Number, default: 0, min: 0, max: 1440 },
    breakMinutes: { type: Number, default: 0, min: 0, max: 1440 },
    dutyMinutes: { type: Number, default: 0, min: 0, max: 1440 },
    shortDuty: { type: Boolean, default: false, index: true },
    source: { type: String, enum: ATTENDANCE_SOURCES, default: "self", required: true },
    markedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    markedByName: { type: String, default: "", trim: true, maxlength: 80 },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    leaveRequestId: { type: Schema.Types.ObjectId, ref: "LeaveRequest", default: null },
    locked: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

teacherAttendanceSchema.index({ teacherId: 1, dateKey: 1 }, { unique: true });
teacherAttendanceSchema.index({ dateKey: 1, status: 1 });
teacherAttendanceSchema.index({ academicYear: 1, dateKey: 1 });
teacherAttendanceSchema.index({ teacherId: 1, dateKey: -1 });

export type TeacherAttendanceDocument = HydratedDocument<TeacherAttendanceShape>;

export const TeacherAttendance = model<TeacherAttendanceShape>(
  "TeacherAttendance",
  teacherAttendanceSchema,
);
