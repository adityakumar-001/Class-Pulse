import { Schema, model, Types, type HydratedDocument } from "mongoose";

export interface CurriculumRuleShape {
  academicYear: string;
  classLevelId: Types.ObjectId;
  subjectId: Types.ObjectId;
  weeklyPeriods: number;
  maxPerDay: number;
  firstPeriodEligible: boolean;
  fixedDayOfWeek: number | null;
  fixedPeriods: number[];
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const curriculumRuleSchema = new Schema<CurriculumRuleShape>(
  {
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    classLevelId: {
      type: Schema.Types.ObjectId,
      ref: "ClassLevel",
      required: true,
      index: true,
    },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    weeklyPeriods: { type: Number, required: true, min: 0, max: 48 },
    maxPerDay: { type: Number, default: 1, min: 1, max: 8 },
    firstPeriodEligible: { type: Boolean, default: false },
    fixedDayOfWeek: { type: Number, default: null, min: 1, max: 6 },
    fixedPeriods: { type: [Number], default: [] },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);

curriculumRuleSchema.index({ academicYear: 1, classLevelId: 1, subjectId: 1 }, { unique: true });
curriculumRuleSchema.index({ academicYear: 1, classLevelId: 1 });

export type CurriculumRuleDocument = HydratedDocument<CurriculumRuleShape>;

export const CurriculumRule = model<CurriculumRuleShape>("CurriculumRule", curriculumRuleSchema);
