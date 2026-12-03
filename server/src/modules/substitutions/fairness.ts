import {
  FAIRNESS_POLICY,
  PERIODS,
  addDaysToDateKey,
  dateKeyDayOfWeek,
  minutesOfDay,
  parseTimeToMinutes,
  toDateKey,
  type FairnessWeightKey,
  type SubstitutionScoreBreakdown,
} from "@classpulse/shared";
import { getRuntimePeriodTimes, getRuntimeSettings } from "../../config/schoolSettings.js";

export interface FairnessCandidate {
  teacherId: string;
  fullName: string;
  employeeCode: string | null;
  mainSubjectId: string | null;
  extraSubjectIds: string[];
  assignedPeriods: number;
  substitutionsTaken: number;
  completedSubstitutions: number;
  effectiveLoad: number;
  remainingFreePeriods: number;
  dayLoad: number;
  dayCap: number;
  freeInPeriod: boolean;
  unavailable: boolean;
  lastSubstitutedOn: string | null;
}

export interface FairnessSlot {
  subjectId: string;
  subjectName: string;
  dayOfWeek: number;
}

export interface ScoredCandidate {
  candidate: FairnessCandidate;
  score: number;
  breakdown: SubstitutionScoreBreakdown;
  reasons: string[];
  blockedBy: string[];
  eligible: boolean;
  subjectMatch: "main" | "extra" | "none";
}

export interface RankOptions {
  allowOverload?: boolean;
  includeIneligible?: boolean;
  dateKey?: string;
  weights?: Record<FairnessWeightKey, number>;
}

export function isWorkingDay(dateKey: string): boolean {
  const dayOfWeek = dateKeyDayOfWeek(dateKey);
  return dayOfWeek >= 1 && dayOfWeek <= 6;
}

export function weekStartOf(dateKey: string): string {
  const dayOfWeek = dateKeyDayOfWeek(dateKey);
  const offset = (dayOfWeek + 6) % 7;
  return addDaysToDateKey(dateKey, -offset);
}

export function weekEndOf(dateKey: string): string {
  return addDaysToDateKey(weekStartOf(dateKey), 6);
}

export function daysBetweenDateKeys(from: string, to: string): number {
  const fromTime = Date.parse(`${from}T00:00:00Z`);
  const toTime = Date.parse(`${to}T00:00:00Z`);
  return Math.round((toTime - fromTime) / 86_400_000);
}

export function periodDurationMinutes(periodNo: number): number {
  return PERIODS.find((period) => period.periodNo === periodNo)?.durationMinutes ?? 30;
}

/**
 * True when a period has not started yet. Cover is generated only for periods
 * that can still be taught: marking an absence at 09:15 must not create cover
 * for P1 or P2. `force` is the admin's explicit full-day recalculation.
 */
export function isPeriodRemaining(
  dateKey: string,
  periodNo: number,
  now: Date = new Date(),
  force = false,
): boolean {
  if (force) return true;
  const todayKey = toDateKey(now);
  if (dateKey > todayKey) return true;
  if (dateKey < todayKey) return false;

  const timing = getRuntimePeriodTimes()[periodNo];
  if (!timing) return false;
  const nowMinutes = minutesOfDay(now);
  return nowMinutes < parseTimeToMinutes(timing.start);
}

export function dayCapFor(dayOfWeek: number): number {
  return dayOfWeek === 6 ? FAIRNESS_POLICY.saturdayDailyCap : FAIRNESS_POLICY.weekdayDailyCap;
}

export function scoreCandidate(
  candidate: FairnessCandidate,
  slot: FairnessSlot,
  dateKey: string,
  allowOverload = false,
  weights: Record<FairnessWeightKey, number> = getRuntimeSettings().fairnessWeights,
): ScoredCandidate {
  const reasons: string[] = [];
  const blockedBy: string[] = [];

  const subjectMatch: "main" | "extra" | "none" =
    candidate.mainSubjectId === slot.subjectId
      ? "main"
      : candidate.extraSubjectIds.includes(slot.subjectId)
        ? "extra"
        : "none";

  const subjectPoints =
    subjectMatch === "main"
      ? weights.subjectMatch
      : subjectMatch === "extra"
        ? Math.round(weights.subjectMatch * 0.5)
        : 0;
  if (subjectMatch === "main") reasons.push("teaches_this_subject");
  if (subjectMatch === "extra") reasons.push("eligible_activity");

  const freeRatio = Math.min(
    1,
    Math.max(0, candidate.remainingFreePeriods) / 12,
  );
  const freePoints = Math.round(freeRatio * weights.freePeriods);
  if (candidate.remainingFreePeriods > 0) reasons.push("free_period");

  const substitutionRatio = Math.min(
    1,
    Math.max(0, candidate.substitutionsTaken) / FAIRNESS_POLICY.maxWeeklySubstitutions,
  );
  const substitutionPoints = Math.round((1 - substitutionRatio) * weights.substitutionsTaken);
  if (candidate.substitutionsTaken === 0) reasons.push("no_cover_yet_this_week");

  const loadRatio = Math.min(
    1,
    Math.max(0, FAIRNESS_POLICY.totalWeeklyPeriods - candidate.effectiveLoad) / 12,
  );
  const loadPoints = Math.round(loadRatio * weights.loadRatio);
  if (candidate.effectiveLoad <= FAIRNESS_POLICY.targetWeeklyPeriods) {
    reasons.push("load_headroom");
  }

  let recencyPenalty = 0;
  let recencyPoints = weights.recency;
  if (candidate.lastSubstitutedOn) {
    const elapsed = Math.max(0, daysBetweenDateKeys(candidate.lastSubstitutedOn, dateKey));
    const ratio = Math.min(1, elapsed / FAIRNESS_POLICY.recencyWindowDays);
    recencyPenalty = Math.round((1 - ratio) * weights.recency);
    recencyPoints = weights.recency - recencyPenalty;
    if (elapsed === 0) reasons.push("already_covering_today");
    else if (elapsed >= FAIRNESS_POLICY.recencyWindowDays) reasons.push("recently_unused");
  } else {
    reasons.push("never_used_for_cover");
  }

  const total = Math.max(
    0,
    Math.min(
      100,
      subjectPoints + freePoints + substitutionPoints + loadPoints + recencyPoints,
    ),
  );

  if (candidate.unavailable) blockedBy.push("absent_or_on_leave");
  if (!candidate.freeInPeriod) blockedBy.push("not_free_in_period");
  if (!allowOverload) {
    if (candidate.dayLoad >= candidate.dayCap) blockedBy.push("daily_cap_reached");
    if (candidate.substitutionsTaken >= FAIRNESS_POLICY.maxWeeklySubstitutions) {
      blockedBy.push("weekly_substitution_cap");
    }
    if (candidate.remainingFreePeriods <= 0) blockedBy.push("no_free_periods");
  }

  return {
    candidate,
    score: total,
    breakdown: {
      subjectMatch: subjectPoints,
      freePeriods: freePoints,
      substitutionsTaken: substitutionPoints,
      loadRatio: loadPoints,
      recencyPenalty,
      total,
    },
    reasons,
    blockedBy,
    eligible: blockedBy.length === 0,
    subjectMatch,
  };
}

/**
 * Rank candidates by fairness score, then employee code for a stable,
 * reproducible tie-break. Ineligible candidates can be returned for the admin
 * candidate drawer with their blocking reasons.
 */
export function rankCandidates(
  candidates: FairnessCandidate[],
  slot: FairnessSlot,
  options: RankOptions = {},
): ScoredCandidate[] {
  const allowOverload = options.allowOverload ?? false;
  const dateKey = options.dateKey ?? toDateKey();
  return candidates
    .map((candidate) => scoreCandidate(candidate, slot, dateKey, allowOverload, options.weights))
    .filter((candidate) => (options.includeIneligible ? true : candidate.eligible))
    .sort((first, second) => {
      if (first.eligible !== second.eligible) return first.eligible ? -1 : 1;
      if (second.score !== first.score) return second.score - first.score;
      const firstCode = first.candidate.employeeCode ?? first.candidate.fullName;
      const secondCode = second.candidate.employeeCode ?? second.candidate.fullName;
      const codeCompare = firstCode.localeCompare(secondCode, undefined, {
        numeric: true,
        sensitivity: "base",
      });
      if (codeCompare !== 0) return codeCompare;
      return first.candidate.teacherId.localeCompare(second.candidate.teacherId);
    });
}
