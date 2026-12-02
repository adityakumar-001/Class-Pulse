import { describe, expect, it } from "vitest";
import { FAIRNESS_POLICY } from "@classpulse/shared";
import {
  isPeriodRemaining,
  rankCandidates,
  scoreCandidate,
  weekEndOf,
  weekStartOf,
  type FairnessCandidate,
} from "../src/modules/substitutions/fairness.js";

function candidate(overrides: Partial<FairnessCandidate> = {}): FairnessCandidate {
  return {
    teacherId: "teacher-1",
    fullName: "Teacher One",
    employeeCode: "CP-2026-0001",
    mainSubjectId: "math",
    extraSubjectIds: [],
    assignedPeriods: 36,
    substitutionsTaken: 0,
    completedSubstitutions: 0,
    effectiveLoad: 36,
    remainingFreePeriods: 12,
    dayLoad: 6,
    dayCap: 7,
    freeInPeriod: true,
    unavailable: false,
    lastSubstitutedOn: null,
    ...overrides,
  };
}

const mathSlot = { subjectId: "math", subjectName: "Mathematics", dayOfWeek: 1 };

describe("fairness scoring", () => {
  it("prefers a main-subject match and explains why", () => {
    const main = scoreCandidate(candidate(), mathSlot, "2026-12-01");
    const other = scoreCandidate(
      candidate({
        teacherId: "teacher-2",
        fullName: "Teacher Two",
        employeeCode: "CP-2026-0002",
        mainSubjectId: "english",
      }),
      mathSlot,
      "2026-12-01",
    );

    expect(main.eligible).toBe(true);
    expect(main.breakdown.subjectMatch).toBe(FAIRNESS_POLICY.weights.subjectMatch);
    expect(main.score).toBeGreaterThan(other.score);
    expect(main.reasons).toContain("teaches_this_subject");
  });

  it("blocks unavailable and double-booked teachers", () => {
    const unavailable = scoreCandidate(
      candidate({ unavailable: true }),
      mathSlot,
      "2026-12-01",
    );
    const busy = scoreCandidate(candidate({ freeInPeriod: false }), mathSlot, "2026-12-01");

    expect(unavailable.eligible).toBe(false);
    expect(unavailable.blockedBy).toContain("absent_or_on_leave");
    expect(busy.eligible).toBe(false);
    expect(busy.blockedBy).toContain("not_free_in_period");
  });

  it("skips teachers at the daily or weekly substitution cap", () => {
    const daily = scoreCandidate(candidate({ dayLoad: 7 }), mathSlot, "2026-12-01");
    const weekly = scoreCandidate(
      candidate({
        substitutionsTaken: FAIRNESS_POLICY.maxWeeklySubstitutions,
        remainingFreePeriods: 6,
      }),
      mathSlot,
      "2026-12-01",
    );

    expect(daily.eligible).toBe(false);
    expect(daily.blockedBy).toContain("daily_cap_reached");
    expect(weekly.eligible).toBe(false);
    expect(weekly.blockedBy).toContain("weekly_substitution_cap");
  });

  it("lets an admin override caps but not absence or a busy period", () => {
    const capped = candidate({ dayLoad: 7, substitutionsTaken: 6, remainingFreePeriods: 0 });
    const overloaded = scoreCandidate(capped, mathSlot, "2026-12-01", true);
    const absent = scoreCandidate(
      candidate({ unavailable: true, dayLoad: 7 }),
      mathSlot,
      "2026-12-01",
      true,
    );

    expect(overloaded.eligible).toBe(true);
    expect(absent.eligible).toBe(false);
  });

  it("returns no rankable candidate when every teacher is blocked", () => {
    const ranked = rankCandidates(
      [
        candidate({ unavailable: true }),
        candidate({ teacherId: "teacher-2", freeInPeriod: false }),
      ],
      mathSlot,
      { dateKey: "2026-12-01" },
    );
    expect(ranked).toHaveLength(0);

    const drawer = rankCandidates(
      [
        candidate({ unavailable: true }),
        candidate({ teacherId: "teacher-2", freeInPeriod: false }),
      ],
      mathSlot,
      { dateKey: "2026-12-01", includeIneligible: true },
    );
    expect(drawer).toHaveLength(2);
    expect(drawer.every((entry) => entry.eligible === false)).toBe(true);
  });

  it("penalises a teacher used earlier the same day and ranks deterministically", () => {
    const recent = candidate({ lastSubstitutedOn: "2026-12-01" });
    const fresh = candidate({
      teacherId: "teacher-2",
      fullName: "Teacher Two",
      employeeCode: "CP-2026-0002",
      lastSubstitutedOn: null,
    });
    const ranked = rankCandidates([recent, fresh], mathSlot, { dateKey: "2026-12-01" });

    expect(ranked[0]?.candidate.teacherId).toBe("teacher-2");
    expect(ranked[1]?.breakdown.recencyPenalty).toBe(FAIRNESS_POLICY.weights.recency);

    const tiedA = candidate({ teacherId: "b", employeeCode: "CP-2026-0002" });
    const tiedB = candidate({ teacherId: "a", employeeCode: "CP-2026-0001" });
    const tieBreak = rankCandidates([tiedA, tiedB], mathSlot, { dateKey: "2026-12-01" });
    expect(tieBreak.map((entry) => entry.candidate.teacherId)).toEqual(["a", "b"]);
  });
});

describe("cover timing", () => {
  it("only covers periods that have not started today", () => {
    const now = new Date("2026-12-01T09:15:00+05:30");
    expect(isPeriodRemaining("2026-12-01", 1, now)).toBe(false);
    expect(isPeriodRemaining("2026-12-01", 2, now)).toBe(false);
    expect(isPeriodRemaining("2026-12-01", 3, now)).toBe(true);
    expect(isPeriodRemaining("2026-12-02", 1, now)).toBe(true);
    expect(isPeriodRemaining("2026-11-30", 8, now)).toBe(false);
    expect(isPeriodRemaining("2026-12-01", 1, now, true)).toBe(true);
  });

  it("uses a Monday-to-Sunday week", () => {
    expect(weekStartOf("2026-12-01")).toBe("2026-11-30");
    expect(weekEndOf("2026-12-01")).toBe("2026-12-06");
    expect(weekStartOf("2026-12-06")).toBe("2026-11-30");
  });
});
