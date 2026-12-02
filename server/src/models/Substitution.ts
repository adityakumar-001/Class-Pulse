import { Schema, model, Types, type HydratedDocument } from "mongoose";
import {
  SUBSTITUTION_ASSIGNERS,
  SUBSTITUTION_REASONS,
  SUBSTITUTION_STATUSES,
  type SubstitutionAssigner,
  type SubstitutionReason,
  type SubstitutionStatus,
} from "@classpulse/shared";

export interface SubstitutionScoreBreakdownShape {
  subjectMatch: number;
  freePeriods: number;
  substitutionsTaken: number;
  loadRatio: number;
  recencyPenalty: number;
  total: number;
}

export interface SubstitutionSnapshotShape {
  sectionCode: string;
  subjectName: string;
  absentTeacherName: string;
  substituteTeacherName: string;
}

export interface SubstitutionShape {
  dateKey: string;
  academicYear: string;
  timetableId: Types.ObjectId;
  timetableSlotId: Types.ObjectId;
  sectionId: Types.ObjectId;
  dayOfWeek: number;
  periodNo: number;
  subjectId: Types.ObjectId;
  absentTeacherId: Types.ObjectId;
  substituteTeacherId: Types.ObjectId | null;
  status: SubstitutionStatus;
  reason: SubstitutionReason;
  assignedBy: SubstitutionAssigner;
  assignedByUserId: Types.ObjectId | null;
  score: number | null;
  scoreBreakdown: SubstitutionScoreBreakdownShape | null;
  candidateCount: number | null;
  notes: string;
  acceptedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  snapshot: SubstitutionSnapshotShape;
  createdAt: Date;
  updatedAt: Date;
}

const scoreBreakdownSchema = new Schema<SubstitutionScoreBreakdownShape>(
  {
    subjectMatch: { type: Number, default: 0, min: 0 },
    freePeriods: { type: Number, default: 0, min: 0 },
    substitutionsTaken: { type: Number, default: 0, min: 0 },
    loadRatio: { type: Number, default: 0, min: 0 },
    recencyPenalty: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const snapshotSchema = new Schema<SubstitutionSnapshotShape>(
  {
    sectionCode: { type: String, default: "", trim: true, maxlength: 40 },
    subjectName: { type: String, default: "", trim: true, maxlength: 80 },
    absentTeacherName: { type: String, default: "", trim: true, maxlength: 80 },
    substituteTeacherName: { type: String, default: "", trim: true, maxlength: 80 },
  },
  { _id: false },
);

const substitutionSchema = new Schema<SubstitutionShape>(
  {
    dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    timetableId: { type: Schema.Types.ObjectId, ref: "Timetable", required: true, index: true },
    timetableSlotId: {
      type: Schema.Types.ObjectId,
      ref: "TimetableSlot",
      required: true,
      index: true,
    },
    sectionId: { type: Schema.Types.ObjectId, ref: "Section", required: true, index: true },
    dayOfWeek: { type: Number, required: true, min: 1, max: 6 },
    periodNo: { type: Number, required: true, min: 1, max: 8 },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    absentTeacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    substituteTeacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: SUBSTITUTION_STATUSES,
      default: "pending",
      index: true,
    },
    reason: { type: String, enum: SUBSTITUTION_REASONS, default: "teacher_absent" },
    assignedBy: { type: String, enum: SUBSTITUTION_ASSIGNERS, default: "auto" },
    assignedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    score: { type: Number, default: null, min: 0, max: 100 },
    scoreBreakdown: { type: scoreBreakdownSchema, default: null },
    candidateCount: { type: Number, default: null, min: 0 },
    notes: { type: String, default: "", trim: true, maxlength: 300 },
    acceptedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    snapshot: { type: snapshotSchema, default: () => ({}) },
  },
  { timestamps: true, versionKey: false },
);

substitutionSchema.index({ dateKey: 1, timetableSlotId: 1 }, { unique: true });
substitutionSchema.index({ dateKey: 1, substituteTeacherId: 1, periodNo: 1 });
substitutionSchema.index({ dateKey: 1, status: 1 });
substitutionSchema.index({ absentTeacherId: 1, dateKey: -1 });
substitutionSchema.index({ substituteTeacherId: 1, dateKey: -1 });
substitutionSchema.index({ academicYear: 1, dateKey: 1, status: 1 });
substitutionSchema.index({ substituteTeacherId: 1, dateKey: 1, status: 1 });

export type SubstitutionDocument = HydratedDocument<SubstitutionShape>;

export const Substitution = model<SubstitutionShape>("Substitution", substitutionSchema);
