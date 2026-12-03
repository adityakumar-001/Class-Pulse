import { Schema, model, Types, type HydratedDocument } from "mongoose";
import type { FairnessWeightKey } from "@classpulse/shared";

export interface PeriodSettingShape {
  periodNo: number;
  durationMinutes: number;
}

export interface SchoolSettingsShape {
  key: "school";
  schoolName: string;
  academicYear: string;
  timezone: string;
  workingDays: number[];
  dayStart: string;
  dayEnd: string;
  campusMinutesPerDay: number;
  officialBreakMinutes: number;
  assemblyMinutes: number;
  firstPeriodStart: string;
  periods: PeriodSettingShape[];
  lunch: { afterPeriod: number; durationMinutes: number };
  attendanceCutoff: string;
  requiredDutyMinutes: number;
  maxPeriodsPerDay: number;
  maxPeriodsPerWeek: number;
  allowOverloadForSubstitution: boolean;
  allowGeneralCover: boolean;
  fairnessWeights: Record<FairnessWeightKey, number>;
  extraSubjectsPerWeek: number;
  mainSubjectsStartDay: boolean;
  saturday: { yogaPeriod: number; activityPeriods: number[] };
  autoCloseAttendance: boolean;
  notificationToggles: {
    substitutions: boolean;
    leaves: boolean;
    attendance: boolean;
    timetables: boolean;
  };
  updatedBy: Types.ObjectId | null;
  updatedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const periodSettingSchema = new Schema<PeriodSettingShape>(
  {
    periodNo: { type: Number, required: true, min: 1, max: 12 },
    durationMinutes: { type: Number, required: true, min: 5, max: 180 },
  },
  { _id: false },
);

const schoolSettingsSchema = new Schema<SchoolSettingsShape>(
  {
    key: { type: String, required: true, unique: true, enum: ["school"] },
    schoolName: { type: String, required: true, trim: true, maxlength: 120 },
    academicYear: { type: String, required: true, trim: true, maxlength: 9 },
    timezone: { type: String, required: true, trim: true, maxlength: 60 },
    workingDays: { type: [Number], default: [1, 2, 3, 4, 5, 6] },
    dayStart: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    dayEnd: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    campusMinutesPerDay: { type: Number, required: true, min: 60, max: 1440 },
    officialBreakMinutes: { type: Number, required: true, min: 0, max: 600 },
    assemblyMinutes: { type: Number, default: 10, min: 0, max: 120 },
    firstPeriodStart: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    periods: { type: [periodSettingSchema], required: true },
    lunch: {
      afterPeriod: { type: Number, required: true, min: 1, max: 12 },
      durationMinutes: { type: Number, required: true, min: 0, max: 180 },
    },
    attendanceCutoff: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    requiredDutyMinutes: { type: Number, required: true, min: 0, max: 1440 },
    maxPeriodsPerDay: { type: Number, required: true, min: 1, max: 12 },
    maxPeriodsPerWeek: { type: Number, required: true, min: 1, max: 60 },
    allowOverloadForSubstitution: { type: Boolean, default: false },
    allowGeneralCover: { type: Boolean, default: true },
    fairnessWeights: {
      subjectMatch: { type: Number, default: 40, min: 0, max: 100 },
      freePeriods: { type: Number, default: 25, min: 0, max: 100 },
      substitutionsTaken: { type: Number, default: 20, min: 0, max: 100 },
      loadRatio: { type: Number, default: 10, min: 0, max: 100 },
      recency: { type: Number, default: 5, min: 0, max: 100 },
    },
    extraSubjectsPerWeek: { type: Number, default: 2, min: 0, max: 12 },
    mainSubjectsStartDay: { type: Boolean, default: true },
    saturday: {
      yogaPeriod: { type: Number, default: 1, min: 1, max: 12 },
      activityPeriods: { type: [Number], default: [7, 8] },
    },
    autoCloseAttendance: { type: Boolean, default: false },
    notificationToggles: {
      substitutions: { type: Boolean, default: true },
      leaves: { type: Boolean, default: true },
      attendance: { type: Boolean, default: true },
      timetables: { type: Boolean, default: true },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedByName: { type: String, default: "", trim: true, maxlength: 80 },
  },
  { timestamps: true, versionKey: false },
);

export type SchoolSettingsDocument = HydratedDocument<SchoolSettingsShape>;

export const SchoolSettings = model<SchoolSettingsShape>(
  "SchoolSettings",
  schoolSettingsSchema,
);
