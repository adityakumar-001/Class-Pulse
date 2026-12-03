import { ACADEMIC_YEAR_START_MONTH, ATTENDANCE_POLICY } from "../constants/index.js";

/** Academic year label for the school, e.g. "2026-27". */
export function getAcademicYear(date: Date = new Date(), timeZone = "Asia/Kolkata"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value ?? date.getFullYear());
  const month = Number(parts.find((part) => part.type === "month")?.value ?? date.getMonth() + 1);
  const startYear = month >= ACADEMIC_YEAR_START_MONTH ? year : year - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/** Date key in the school timezone, e.g. "2026-11-29". */
export function toDateKey(date: Date = new Date(), timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Normalise an Indian mobile number for comparison and sign-in. Accepts
 * separators, a leading 0, or a +91 country code and returns 10 digits.
 */
export function normalizeMobileNumber(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export type LoginIdentifier = { kind: "email"; value: string } | { kind: "phone"; value: string };

/**
 * Parse a login identifier into the exact field used to look the account up.
 * Returns null when the value is neither an email nor a valid Indian mobile.
 */
export function parseLoginIdentifier(raw: string): LoginIdentifier | null {
  const value = raw.trim();
  if (!value) return null;

  if (value.includes("@")) {
    const email = value.toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { kind: "email", value: email } : null;
  }

  const phone = normalizeMobileNumber(value);
  return /^[6-9]\d{9}$/.test(phone) ? { kind: "phone", value: phone } : null;
}

/* ------------------------------------------------------------------ */
/* Attendance date and duty helpers                                    */
/* ------------------------------------------------------------------ */

/** Minutes since midnight in the school timezone (Asia/Kolkata). */
export function minutesOfDay(date: Date, timeZone = ATTENDANCE_POLICY.timezone): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

/** Convert "08:15" to 495 minutes. */
export function parseTimeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

/** Convert 495 to "08:15". */
export function minutesToTime(value: number): string {
  const safe = Math.max(0, Math.min(24 * 60, Math.round(value)));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/**
 * Derive bell times from the settings document. Periods run back to back with
 * the configured lunch break inserted after its period. The same helper feeds
 * the settings preview and cover generation, so they cannot drift.
 */
export function buildPeriodTimes(
  firstPeriodStart: string,
  periods: ReadonlyArray<{ periodNo: number; durationMinutes: number }>,
  lunch: { afterPeriod: number; durationMinutes: number },
): Record<number, { start: string; end: string }> {
  let cursor = parseTimeToMinutes(firstPeriodStart);
  const times: Record<number, { start: string; end: string }> = {};
  for (const period of [...periods].sort((a, b) => a.periodNo - b.periodNo)) {
    const start = cursor;
    cursor += period.durationMinutes;
    times[period.periodNo] = { start: minutesToTime(start), end: minutesToTime(cursor) };
    if (period.periodNo === lunch.afterPeriod) cursor += lunch.durationMinutes;
  }
  return times;
}

/** Build a Date for a school-timezone date key and wall-clock time. */
export function dateKeyToDate(dateKey: string, time = "00:00"): Date {
  return new Date(`${dateKey}T${time}:00${ATTENDANCE_POLICY.utcOffset}`);
}

/** Calendar day of week for a date key (0 = Sunday). */
export function dateKeyDayOfWeek(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)).getUTCDay();
}

/** Add or subtract calendar days from a date key. */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "2026-11-29" -> "2026-11". */
export function monthKeyOfDateKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export interface DutyBreakdown {
  campusMinutes: number;
  breakMinutes: number;
  dutyMinutes: number;
}

function overlapMinutes(startA: number, endA: number, startB: number, endB: number): number {
  return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));
}

/**
 * Active duty = campus presence minus official breaks overlapping the window.
 * Campus presence is capped at the 8-hour campus day so a forgotten check-out
 * cannot inflate duty.
 */
export function calculateCampusDuty(
  checkInAt: Date,
  checkOutAt: Date,
  policy: typeof ATTENDANCE_POLICY = ATTENDANCE_POLICY,
): DutyBreakdown {
  const elapsedMinutes = Math.max(
    0,
    Math.round((checkOutAt.getTime() - checkInAt.getTime()) / 60_000),
  );
  const campusMinutes = Math.min(elapsedMinutes, policy.campusMinutes);
  const inMinutes = minutesOfDay(checkInAt, policy.timezone);
  const outMinutes = minutesOfDay(checkOutAt, policy.timezone);

  let breakMinutes = 0;
  if (outMinutes > inMinutes) {
    for (const window of policy.breakWindows) {
      breakMinutes += overlapMinutes(
        inMinutes,
        outMinutes,
        parseTimeToMinutes(window.start),
        parseTimeToMinutes(window.end),
      );
    }
  }

  breakMinutes = Math.min(breakMinutes, campusMinutes);
  return {
    campusMinutes,
    breakMinutes,
    dutyMinutes: Math.max(0, campusMinutes - breakMinutes),
  };
}
