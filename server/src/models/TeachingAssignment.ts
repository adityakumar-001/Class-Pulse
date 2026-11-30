import { Schema, model, Types, type HydratedDocument } from "mongoose";
import { ASSIGNMENT_SOURCES, type AssignmentSource } from "@classpulse/shared";

export interface TeachingAssignmentShape {
  academicYear: string;
  sectionId: Types.ObjectId;
  subjectId: Types.ObjectId;
  teacherId: Types.ObjectId;
  weeklyPeriods: number;
  source: AssignmentSource;
  active: boolean;
  createdBy: Types.ObjectId | null;
  updatedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const teachingAssignmentSchema = new Schema<TeachingAssignmentShape>(
  {
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: "Section", required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    weeklyPeriods: { type: Number, required: true, min: 0, max: 48 },
    source: { type: String, enum: ASSIGNMENT_SOURCES, default: "manual" },
    active: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false },
);

teachingAssignmentSchema.index({ academicYear: 1, sectionId: 1, subjectId: 1 }, { unique: true });
teachingAssignmentSchema.index({ academicYear: 1, teacherId: 1 });
teachingAssignmentSchema.index({ academicYear: 1, subjectId: 1 });

export type TeachingAssignmentDocument = HydratedDocument<TeachingAssignmentShape>;

export const TeachingAssignment = model<TeachingAssignmentShape>(
  "TeachingAssignment",
  teachingAssignmentSchema,
);
