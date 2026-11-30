import { ATTENDANCE_POLICY, calculateCampusDuty, type DutyBreakdown } from "@classpulse/shared";

const TIME_ZONE = ATTENDANCE_POLICY.timezone;

export function todayDateKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function monthKey(dateKey: string = todayDateKey()): string {
  return dateKey.slice(0, 7);
}

export function formatTimeOfDay(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateKeyLabel(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00${ATTENDANCE_POLICY.utcOffset}`);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatMonthLabel(month: string): string {
  const date = new Date(`${month}-01T12:00:00${ATTENDANCE_POLICY.utcOffset}`);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TIME_ZONE,
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatShortDate(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00${ATTENDANCE_POLICY.utcOffset}`);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
  }).format(date);
}

/** Value for an <input type="datetime-local"> in school time. */
export function toDateTimeLocal(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Convert a datetime-local value to an ISO instant in school time. */
export function fromDateTimeLocal(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}:00${ATTENDANCE_POLICY.utcOffset}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function liveDuty(checkInAt: string | null, now: Date = new Date()): DutyBreakdown {
  if (!checkInAt) return { campusMinutes: 0, breakMinutes: 0, dutyMinutes: 0 };
  return calculateCampusDuty(new Date(checkInAt), now);
}

export function previousMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (monthNumber ?? 1) - 2, 1));
  return date.toISOString().slice(0, 7);
}

export function nextMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, monthNumber ?? 1, 1));
  return date.toISOString().slice(0, 7);
}

export function isCurrentMonth(month: string): boolean {
  return month === monthKey();
}

export function isWeekendDateKey(dateKey: string): boolean {
  const [year, monthNumber, day] = dateKey.split("-").map(Number);
  const dow = new Date(Date.UTC(year ?? 1970, (monthNumber ?? 1) - 1, day ?? 1)).getUTCDay();
  return dow === 0;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
