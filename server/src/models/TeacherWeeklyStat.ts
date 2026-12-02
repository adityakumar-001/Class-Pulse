import { Schema, model, Types, type HydratedDocument } from "mongoose";

export interface TeacherWeeklyStatShape {
  academicYear: string;
  weekStartKey: string;
  teacherId: Types.ObjectId;
  assignedPeriods: number;
  substitutionPeriods: number;
  completedSubstitutions: number;
  missedPeriods: number;
  effectiveTeachingLoad: number;
  teachingMinutes: number;
  dutyMinutes: number;
  absentDays: number;
  leaveDays: number;
  freePeriods: number;
  fairnessScore: number;
  computedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const teacherWeeklyStatSchema = new Schema<TeacherWeeklyStatShape>(
  {
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    weekStartKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    assignedPeriods: { type: Number, default: 0, min: 0 },
    substitutionPeriods: { type: Number, default: 0, min: 0 },
    completedSubstitutions: { type: Number, default: 0, min: 0 },
    missedPeriods: { type: Number, default: 0, min: 0 },
    effectiveTeachingLoad: { type: Number, default: 0, min: 0 },
    teachingMinutes: { type: Number, default: 0, min: 0 },
    dutyMinutes: { type: Number, default: 0, min: 0 },
    absentDays: { type: Number, default: 0, min: 0 },
    leaveDays: { type: Number, default: 0, min: 0 },
    freePeriods: { type: Number, default: 0, min: 0 },
    fairnessScore: { type: Number, default: 50, min: 0, max: 100 },
    computedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
);

teacherWeeklyStatSchema.index({ weekStartKey: 1, teacherId: 1 }, { unique: true });
teacherWeeklyStatSchema.index({ academicYear: 1, weekStartKey: 1, fairnessScore: 1 });
teacherWeeklyStatSchema.index({ teacherId: 1, weekStartKey: -1 });

export type TeacherWeeklyStatDocument = HydratedDocument<TeacherWeeklyStatShape>;

export const TeacherWeeklyStat = model<TeacherWeeklyStatShape>(
  "TeacherWeeklyStat",
  teacherWeeklyStatSchema,
);
