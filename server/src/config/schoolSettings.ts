import {
  ATTENDANCE_POLICY,
  DEFAULT_SCHOOL_SETTINGS,
  buildPeriodTimes,
  getAcademicYear,
  type FairnessWeightKey,
} from "@classpulse/shared";
import { SchoolSettings, type SchoolSettingsDocument } from "../models/SchoolSettings.js";

export interface RuntimeSchoolSettings {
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
  periods: Array<{ periodNo: number; durationMinutes: number }>;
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
}

function cloneDefaults(): RuntimeSchoolSettings {
  return {
    ...DEFAULT_SCHOOL_SETTINGS,
    academicYear: getAcademicYear(),
    workingDays: [...DEFAULT_SCHOOL_SETTINGS.workingDays],
    periods: DEFAULT_SCHOOL_SETTINGS.periods.map((period) => ({ ...period })),
    lunch: { ...DEFAULT_SCHOOL_SETTINGS.lunch },
    fairnessWeights: { ...DEFAULT_SCHOOL_SETTINGS.fairnessWeights },
    saturday: {
      ...DEFAULT_SCHOOL_SETTINGS.saturday,
      activityPeriods: [...DEFAULT_SCHOOL_SETTINGS.saturday.activityPeriods],
    },
    notificationToggles: { ...DEFAULT_SCHOOL_SETTINGS.notificationToggles },
  };
}

let cache: RuntimeSchoolSettings = cloneDefaults();

export function getRuntimeSettings(): RuntimeSchoolSettings {
  return cache;
}

export function getRuntimePeriodTimes(): Record<number, { start: string; end: string }> {
  return buildPeriodTimes(cache.firstPeriodStart, cache.periods, cache.lunch);
}

export function getRuntimeAttendancePolicy(): typeof ATTENDANCE_POLICY {
  return {
    ...ATTENDANCE_POLICY,
    timezone: cache.timezone,
    dayStart: cache.dayStart,
    dayEnd: cache.dayEnd,
    cutoff: cache.attendanceCutoff,
    campusMinutes: cache.campusMinutesPerDay,
    requiredDutyMinutes: cache.requiredDutyMinutes,
  } as typeof ATTENDANCE_POLICY;
}

export function applySettingsToCache(document: SchoolSettingsDocument): RuntimeSchoolSettings {
  cache = {
    schoolName: document.schoolName,
    academicYear: document.academicYear,
    timezone: document.timezone,
    workingDays: [...document.workingDays],
    dayStart: document.dayStart,
    dayEnd: document.dayEnd,
    campusMinutesPerDay: document.campusMinutesPerDay,
    officialBreakMinutes: document.officialBreakMinutes,
    assemblyMinutes: document.assemblyMinutes,
    firstPeriodStart: document.firstPeriodStart,
    periods: document.periods.map((period) => ({
      periodNo: period.periodNo,
      durationMinutes: period.durationMinutes,
    })),
    lunch: {
      afterPeriod: document.lunch.afterPeriod,
      durationMinutes: document.lunch.durationMinutes,
    },
    attendanceCutoff: document.attendanceCutoff,
    requiredDutyMinutes: document.requiredDutyMinutes,
    maxPeriodsPerDay: document.maxPeriodsPerDay,
    maxPeriodsPerWeek: document.maxPeriodsPerWeek,
    allowOverloadForSubstitution: document.allowOverloadForSubstitution,
    allowGeneralCover: document.allowGeneralCover,
    fairnessWeights: {
      subjectMatch: document.fairnessWeights.subjectMatch,
      freePeriods: document.fairnessWeights.freePeriods,
      substitutionsTaken: document.fairnessWeights.substitutionsTaken,
      loadRatio: document.fairnessWeights.loadRatio,
      recency: document.fairnessWeights.recency,
    },
    extraSubjectsPerWeek: document.extraSubjectsPerWeek,
    mainSubjectsStartDay: document.mainSubjectsStartDay,
    saturday: {
      yogaPeriod: document.saturday.yogaPeriod,
      activityPeriods: [...document.saturday.activityPeriods],
    },
    autoCloseAttendance: document.autoCloseAttendance,
    notificationToggles: {
      substitutions: document.notificationToggles.substitutions,
      leaves: document.notificationToggles.leaves,
      attendance: document.notificationToggles.attendance,
      timetables: document.notificationToggles.timetables,
    },
  };
  return cache;
}

/**
 * Loads the singleton settings document, creating it from the shipped defaults
 * on first boot. Every module reads the in-process cache, so requests never pay
 * a settings round-trip.
 */
export async function ensureSchoolSettings(): Promise<SchoolSettingsDocument> {
  let document = await SchoolSettings.findOne({ key: "school" });
  if (!document) {
    const defaults = cloneDefaults();
    document = await SchoolSettings.create({ key: "school", ...defaults });
  }
  applySettingsToCache(document);
  return document;
}
