import {
  SCHOOL_DAY,
  buildPeriodTimes,
  parseTimeToMinutes,
  type SchoolSettingsData,
  type SchoolSettingsUpdateInput,
  type SchoolSettingsUpdateResult,
} from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { Timetable } from "../../models/Timetable.js";
import {
  SchoolSettings,
  type SchoolSettingsDocument,
} from "../../models/SchoolSettings.js";
import {
  applySettingsToCache,
  ensureSchoolSettings,
} from "../../config/schoolSettings.js";
import type { UserDocument } from "../../models/User.js";

function publishedVersion(): Promise<number | null> {
  return Timetable.findOne({ status: "published" })
    .select("version")
    .lean()
    .then((timetable) => timetable?.version ?? null);
}

function toData(
  document: SchoolSettingsDocument,
  version: number | null,
): SchoolSettingsData {
  return {
    id: document._id.toString(),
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
    periodTimes: buildPeriodTimes(
      document.firstPeriodStart,
      document.periods.map((period) => ({
        periodNo: period.periodNo,
        durationMinutes: period.durationMinutes,
      })),
      {
        afterPeriod: document.lunch.afterPeriod,
        durationMinutes: document.lunch.durationMinutes,
      },
    ),
    updatedByName: document.updatedByName || null,
    updatedAt: document.updatedAt.toISOString(),
    publishedTimetableVersion: version,
  };
}

export async function getSchoolSettings(): Promise<SchoolSettingsData> {
  const [document, version] = await Promise.all([ensureSchoolSettings(), publishedVersion()]);
  return toData(document, version);
}

interface CandidateSettings {
  dayStart: string;
  dayEnd: string;
  campusMinutesPerDay: number;
  officialBreakMinutes: number;
  requiredDutyMinutes: number;
  firstPeriodStart: string;
  periods: Array<{ periodNo: number; durationMinutes: number }>;
  lunch: { afterPeriod: number; durationMinutes: number };
  attendanceCutoff: string;
  workingDays: number[];
  maxPeriodsPerDay: number;
  maxPeriodsPerWeek: number;
  fairnessWeights: Record<string, number>;
  saturday: { yogaPeriod: number; activityPeriods: number[] };
}

function validateSettings(candidate: CandidateSettings): void {
  const details: Array<{ field?: string; message: string }> = [];
  const start = parseTimeToMinutes(candidate.dayStart);
  const end = parseTimeToMinutes(candidate.dayEnd);

  if (end <= start) {
    details.push({ field: "dayEnd", message: "The campus day must end after it starts." });
  } else if (end - start !== candidate.campusMinutesPerDay) {
    details.push({
      field: "campusMinutesPerDay",
      message: `The campus window is ${end - start} minutes but the day is set to ${candidate.campusMinutesPerDay}.`,
    });
  }

  if (candidate.requiredDutyMinutes !== candidate.campusMinutesPerDay - candidate.officialBreakMinutes) {
    details.push({
      field: "requiredDutyMinutes",
      message: "Required duty must equal the campus day minus official breaks.",
    });
  }

  const periodNos = candidate.periods.map((period) => period.periodNo).sort((a, b) => a - b);
  const expected = Array.from({ length: SCHOOL_DAY.periodCount }, (_, index) => index + 1);
  if (periodNos.length !== expected.length || periodNos.some((value, index) => value !== expected[index])) {
    details.push({
      field: "periods",
      message: `Configure exactly ${SCHOOL_DAY.periodCount} periods numbered 1 to ${SCHOOL_DAY.periodCount}.`,
    });
  }

  const durationTotal = candidate.periods.reduce(
    (total, period) => total + period.durationMinutes,
    0,
  );
  if (durationTotal !== SCHOOL_DAY.instructionMinutes) {
    details.push({
      field: "periods",
      message: `Period durations must total ${SCHOOL_DAY.instructionMinutes} minutes (currently ${durationTotal}).`,
    });
  }

  if (candidate.lunch.durationMinutes !== SCHOOL_DAY.lunchMinutes) {
    details.push({
      field: "lunch",
      message: `The lunch break must be ${SCHOOL_DAY.lunchMinutes} minutes.`,
    });
  }

  const weightTotal = Object.values(candidate.fairnessWeights).reduce(
    (total, weight) => total + weight,
    0,
  );
  if (weightTotal !== 100) {
    details.push({
      field: "fairnessWeights",
      message: `Fairness weights must sum to 100% (currently ${weightTotal}%).`,
    });
  }

  if (!candidate.workingDays.includes(6)) {
    details.push({
      field: "workingDays",
      message: "Saturday must stay a working day for the special schedule.",
    });
  }
  if (new Set(candidate.workingDays).size !== candidate.workingDays.length) {
    details.push({ field: "workingDays", message: "Working days cannot repeat." });
  }

  const cutoff = parseTimeToMinutes(candidate.attendanceCutoff);
  if (cutoff < start || cutoff > end) {
    details.push({
      field: "attendanceCutoff",
      message: "The attendance cutoff must fall inside the campus day.",
    });
  }

  const times = buildPeriodTimes(candidate.firstPeriodStart, candidate.periods, candidate.lunch);
  const lastPeriod = times[SCHOOL_DAY.periodCount];
  if (lastPeriod && parseTimeToMinutes(lastPeriod.end) > end) {
    details.push({
      field: "periods",
      message: "The period schedule must finish before the campus day ends.",
    });
  }

  if (candidate.maxPeriodsPerDay > candidate.periods.length) {
    details.push({
      field: "maxPeriodsPerDay",
      message: "The daily period cap cannot exceed the number of periods.",
    });
  }
  if (candidate.maxPeriodsPerWeek > candidate.periods.length * 6) {
    details.push({
      field: "maxPeriodsPerWeek",
      message: "The weekly cap cannot exceed six days of periods.",
    });
  }

  if (
    candidate.saturday.activityPeriods.some(
      (periodNo) => !expected.includes(periodNo) || periodNo === candidate.saturday.yogaPeriod,
    )
  ) {
    details.push({
      field: "saturday",
      message: "Saturday activity periods must be valid and different from the Yoga period.",
    });
  }

  if (details.length > 0) {
    throw new AppError(400, "INVALID_SETTINGS", "Check the school settings values.", details);
  }
}

function structuralChanged(
  document: SchoolSettingsDocument,
  input: SchoolSettingsUpdateInput,
): boolean {
  if (input.periods) {
    const current = document.periods
      .map((period) => `${period.periodNo}:${period.durationMinutes}`)
      .join(",");
    const next = [...input.periods]
      .sort((a, b) => a.periodNo - b.periodNo)
      .map((period) => `${period.periodNo}:${period.durationMinutes}`)
      .join(",");
    if (current !== next) return true;
  }
  if (input.lunch) {
    if (
      input.lunch.afterPeriod !== document.lunch.afterPeriod ||
      input.lunch.durationMinutes !== document.lunch.durationMinutes
    ) {
      return true;
    }
  }
  if (input.workingDays) {
    const current = [...document.workingDays].sort().join(",");
    const next = [...input.workingDays].sort().join(",");
    if (current !== next) return true;
  }
  for (const key of ["dayStart", "dayEnd", "firstPeriodStart"] as const) {
    if (input[key] && input[key] !== document[key]) return true;
  }
  return false;
}

export async function updateSchoolSettings(
  actor: UserDocument,
  input: SchoolSettingsUpdateInput,
): Promise<SchoolSettingsUpdateResult> {
  const document = await ensureSchoolSettings();
  const version = await publishedVersion();

  if (version !== null && structuralChanged(document, input)) {
    throw AppError.conflict(
      `Published timetable v${version} uses the current bell schedule. Generate and publish a new draft before changing periods or working days.`,
      "TIMETABLE_REGEN_REQUIRED",
    );
  }

  const merged: CandidateSettings = {
    dayStart: input.dayStart ?? document.dayStart,
    dayEnd: input.dayEnd ?? document.dayEnd,
    campusMinutesPerDay: input.campusMinutesPerDay ?? document.campusMinutesPerDay,
    officialBreakMinutes: input.officialBreakMinutes ?? document.officialBreakMinutes,
    requiredDutyMinutes: input.requiredDutyMinutes ?? document.requiredDutyMinutes,
    firstPeriodStart: input.firstPeriodStart ?? document.firstPeriodStart,
    periods: (input.periods ?? document.periods).map((period) => ({
      periodNo: period.periodNo,
      durationMinutes: period.durationMinutes,
    })),
    lunch: input.lunch ?? {
      afterPeriod: document.lunch.afterPeriod,
      durationMinutes: document.lunch.durationMinutes,
    },
    attendanceCutoff: input.attendanceCutoff ?? document.attendanceCutoff,
    workingDays: input.workingDays ?? [...document.workingDays],
    maxPeriodsPerDay: input.maxPeriodsPerDay ?? document.maxPeriodsPerDay,
    maxPeriodsPerWeek: input.maxPeriodsPerWeek ?? document.maxPeriodsPerWeek,
    fairnessWeights: input.fairnessWeights ?? {
      subjectMatch: document.fairnessWeights.subjectMatch,
      freePeriods: document.fairnessWeights.freePeriods,
      substitutionsTaken: document.fairnessWeights.substitutionsTaken,
      loadRatio: document.fairnessWeights.loadRatio,
      recency: document.fairnessWeights.recency,
    },
    saturday: input.saturday ?? {
      yogaPeriod: document.saturday.yogaPeriod,
      activityPeriods: [...document.saturday.activityPeriods],
    },
  };
  validateSettings(merged);
  const regenerationRequired = structuralChanged(document, input);

  document.set({
    ...input,
    updatedBy: actor._id,
    updatedByName: actor.fullName,
  });
  await document.save();
  applySettingsToCache(document);
  const settings = toData(document, version);

  return {
    settings,
    regenerationRequired,
    message: regenerationRequired
      ? "School settings saved. Generate a new timetable draft to apply the new bell schedule."
      : "School settings saved.",
  };
}
