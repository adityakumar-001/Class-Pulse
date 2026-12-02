import { addDaysToDateKey, dateKeyDayOfWeek } from "@classpulse/shared";

/** Working days are Monday to Saturday. Holidays are applied by the service. */
export function countWorkingDays(fromDateKey: string, toDateKey: string): number {
  if (fromDateKey > toDateKey) return 0;
  let count = 0;
  let cursor = fromDateKey;
  let guard = 0;
  while (cursor <= toDateKey && guard < 400) {
    const dayOfWeek = dateKeyDayOfWeek(cursor);
    if (dayOfWeek >= 1 && dayOfWeek <= 6) count += 1;
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }
  return count;
}

/** Inclusive overlap check used before a leave request is written. */
export function dateRangesOverlap(
  first: { fromDateKey: string; toDateKey: string },
  second: { fromDateKey: string; toDateKey: string },
): boolean {
  return first.fromDateKey <= second.toDateKey && first.toDateKey >= second.fromDateKey;
}

export function calendarDaysInclusive(fromDateKey: string, toDateKey: string): number {
  const days =
    (Date.parse(`${toDateKey}T00:00:00Z`) - Date.parse(`${fromDateKey}T00:00:00Z`)) /
    86_400_000;
  return Number.isFinite(days) ? Math.round(days) + 1 : 0;
}
