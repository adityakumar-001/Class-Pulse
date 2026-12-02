import { describe, expect, it } from "vitest";
import {
  calendarDaysInclusive,
  countWorkingDays,
  dateRangesOverlap,
} from "../src/modules/leaves/leave.rules.js";

describe("leave rules", () => {
  it("counts Monday to Saturday working days and skips Sunday", () => {
    // 2026-11-30 is a Monday; 2026-12-06 is a Sunday.
    expect(countWorkingDays("2026-11-30", "2026-12-06")).toBe(6);
    expect(countWorkingDays("2026-12-06", "2026-12-06")).toBe(0);
    expect(countWorkingDays("2026-12-01", "2026-12-01")).toBe(1);
    expect(countWorkingDays("2026-12-05", "2026-12-01")).toBe(0);
  });

  it("counts inclusive calendar days", () => {
    expect(calendarDaysInclusive("2026-12-01", "2026-12-01")).toBe(1);
    expect(calendarDaysInclusive("2026-12-01", "2026-12-10")).toBe(10);
  });

  it("detects overlapping leave ranges symmetrically", () => {
    const first = { fromDateKey: "2026-12-01", toDateKey: "2026-12-05" };
    const overlapping = { fromDateKey: "2026-12-05", toDateKey: "2026-12-08" };
    const later = { fromDateKey: "2026-12-06", toDateKey: "2026-12-08" };
    const earlier = { fromDateKey: "2026-11-25", toDateKey: "2026-11-30" };

    expect(dateRangesOverlap(first, overlapping)).toBe(true);
    expect(dateRangesOverlap(overlapping, first)).toBe(true);
    expect(dateRangesOverlap(first, later)).toBe(false);
    expect(dateRangesOverlap(first, earlier)).toBe(false);
  });
});
