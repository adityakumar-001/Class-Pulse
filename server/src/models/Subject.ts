import { Schema, model, type HydratedDocument } from "mongoose";
import { STAGES, SUBJECT_TYPES, type Stage, type SubjectType } from "@classpulse/shared";

export interface SubjectShape {
  key: string;
  name: string;
  shortName: string;
  code: string;
  type: SubjectType;
  color: string;
  applicableStages: Stage[];
  active: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<SubjectShape>(
  {
    key: { type: String, required: true, unique: true, trim: true, maxlength: 40 },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    shortName: { type: String, required: true, trim: true, maxlength: 20 },
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 20,
    },
    type: { type: String, enum: SUBJECT_TYPES, required: true, index: true },
    color: { type: String, default: "#6366f1", trim: true, maxlength: 20 },
    applicableStages: {
      type: [String],
      enum: STAGES,
      default: [...STAGES],
    },
    active: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

subjectSchema.index({ type: 1, active: 1, order: 1 });

export type SubjectDocument = HydratedDocument<SubjectShape>;

export const Subject = model<SubjectShape>("Subject", subjectSchema);
