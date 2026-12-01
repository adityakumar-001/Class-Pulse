import { Schema, model, Types, type HydratedDocument } from "mongoose";
import { TIMETABLE_STATUSES, type TimetableStatus } from "@classpulse/shared";

export interface TimetableValidationSummaryShape {
  hardConflicts: number;
  softWarnings: number;
  teacherLoadWarnings: number;
}

export interface TimetableGenerationMetaShape {
  seed: number;
  durationMs: number;
  attempts: number;
}

export interface TimetableShape {
  academicYear: string;
  version: number;
  status: TimetableStatus;
  effectiveFrom: string;
  name: string;
  notes: string;
  createdBy: Types.ObjectId | null;
  publishedBy: Types.ObjectId | null;
  publishedAt: Date | null;
  validationSummary: TimetableValidationSummaryShape | null;
  generationMeta: TimetableGenerationMetaShape | null;
  createdAt: Date;
  updatedAt: Date;
}

const validationSummarySchema = new Schema<TimetableValidationSummaryShape>(
  {
    hardConflicts: { type: Number, default: 0, min: 0 },
    softWarnings: { type: Number, default: 0, min: 0 },
    teacherLoadWarnings: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const generationMetaSchema = new Schema<TimetableGenerationMetaShape>(
  {
    seed: { type: Number, required: true },
    durationMs: { type: Number, required: true, min: 0 },
    attempts: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const timetableSchema = new Schema<TimetableShape>(
  {
    academicYear: { type: String, required: true, trim: true, maxlength: 9 },
    version: { type: Number, required: true, min: 1 },
    status: { type: String, enum: TIMETABLE_STATUSES, default: "draft", index: true },
    effectiveFrom: { type: String, required: true, trim: true, maxlength: 10 },
    name: { type: String, default: "", trim: true, maxlength: 80 },
    notes: { type: String, default: "", trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    publishedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    publishedAt: { type: Date, default: null },
    validationSummary: { type: validationSummarySchema, default: null },
    generationMeta: { type: generationMetaSchema, default: null },
  },
  { timestamps: true, versionKey: false },
);

timetableSchema.index({ academicYear: 1, version: 1 }, { unique: true });
timetableSchema.index({ academicYear: 1, status: 1 });
timetableSchema.index(
  { academicYear: 1 },
  { unique: true, partialFilterExpression: { status: "published" } },
);

export type TimetableDocument = HydratedDocument<TimetableShape>;

export const Timetable = model<TimetableShape>("Timetable", timetableSchema);
