import { describe, expect, it } from "vitest";
import { SATURDAY_RULES, TIMETABLE_POLICY, WORKING_DAYS } from "@classpulse/shared";
import {
  generateSchedule,
  type GenerateScheduleInput,
  type SchedulingAssignment,
  type SchedulingRule,
  type SchedulingSection,
  type SchedulingSubject,
  type SchedulingTeacher,
} from "../src/modules/timetables/generator.js";
import { validateTimetable } from "../src/modules/timetables/validation.js";

const SECTION_COUNT = 48;
const TEACHER_COUNT = 60;
const MAIN_SUBJECTS = 5;
const EXTRA_SUBJECTS = 4;
const TEACHERS_PER_MAIN = 12;
const MAIN_PERIODS = [8, 8, 7, 7, 7] as const;

function subjects(): SchedulingSubject[] {
  const main = Array.from({ length: MAIN_SUBJECTS }, (_, index) => ({
    id: `main-${index}`,
    key: `main_${index}`,
    name: `Main ${index + 1}`,
    shortName: `M${index + 1}`,
    code: `M${index + 1}`,
    type: "main" as const,
    color: "#6366f1",
    order: index,
  }));
  const extra = Array.from({ length: EXTRA_SUBJECTS }, (_, index) => ({
    id: `extra-${index}`,
    key: `extra_${index}`,
    name: `Extra ${index + 1}`,
    shortName: `E${index + 1}`,
    code: `E${index + 1}`,
    type: "extra" as const,
    color: "#14b8a6",
    order: MAIN_SUBJECTS + index,
  }));
  const special = [
    {
      id: "yoga",
      key: "yoga_pt",
      name: "Yoga/PT",
      shortName: "Yoga",
      code: "YOGA",
      type: "special" as const,
      color: "#f59e0b",
      order: 9,
    },
    {
      id: "activity",
      key: "extra_activity",
      name: "Extra Curriculum Activity",
      shortName: "Activity",
      code: "ACT",
      type: "special" as const,
      color: "#f97316",
      order: 10,
    },
  ];
  return [...main, ...extra, ...special];
}

function sections(): SchedulingSection[] {
  return Array.from({ length: SECTION_COUNT }, (_, index) => ({
    id: `section-${index}`,
    code: `C1-${index + 1}`,
    name: String.fromCharCode(65 + (index % 5)),
    classLevelId: "level-1",
    className: "Class 1",
    classOrder: 0,
    room: `C1-${index + 1}`,
  }));
}

function teachers(): SchedulingTeacher[] {
  return Array.from({ length: TEACHER_COUNT }, (_, index) => ({
    id: `teacher-${index}`,
    fullName: `Teacher ${index + 1}`,
    employeeCode: `CP-2026-${String(index + 1).padStart(4, "0")}`,
    mainSubjectId: `main-${Math.floor(index / TEACHERS_PER_MAIN)}`,
    extraSubjectIds: Array.from({ length: EXTRA_SUBJECTS }, (_, extra) => `extra-${extra}`),
  }));
}

function assignments(): SchedulingAssignment[] {
  const result: SchedulingAssignment[] = [];

  // Each main subject has 12 dedicated teachers. Rotating sections through that
  // group gives every teacher four sections of the same quota.
  for (let subject = 0; subject < MAIN_SUBJECTS; subject += 1) {
    const quota = MAIN_PERIODS[subject]!;
    for (let section = 0; section < SECTION_COUNT; section += 1) {
      const teacherIndex = subject * TEACHERS_PER_MAIN + (section % TEACHERS_PER_MAIN);
      result.push({
        sectionId: `section-${section}`,
        subjectId: `main-${subject}`,
        teacherId: `teacher-${teacherIndex}`,
        weeklyPeriods: quota,
      });
    }
  }

  // 24 teachers need four extra periods and 36 need eight to reach exactly 36.
  const extraCapacity: string[] = [];
  for (let teacher = 0; teacher < TEACHER_COUNT; teacher += 1) {
    const repeats = teacher < 24 ? 2 : 4;
    for (let index = 0; index < repeats; index += 1) {
      extraCapacity.push(`teacher-${teacher}`);
    }
  }
  for (let extra = 0; extra < EXTRA_SUBJECTS; extra += 1) {
    for (let section = 0; section < SECTION_COUNT; section += 1) {
      result.push({
        sectionId: `section-${section}`,
        subjectId: `extra-${extra}`,
        teacherId: extraCapacity[extra * SECTION_COUNT + section]!,
        weeklyPeriods: 2,
      });
    }
  }

  return result;
}

function rules(): SchedulingRule[] {
  return subjects()
    .filter((subject) => subject.type !== "special")
    .map((subject) => ({
      classLevelId: "level-1",
      subjectId: subject.id,
      weeklyPeriods: subject.type === "main" ? MAIN_PERIODS[Number(subject.id.split("-")[1])]! : 2,
      maxPerDay: 2,
      firstPeriodEligible: subject.type === "main",
      fixedDayOfWeek: null,
      fixedPeriods: [],
    }));
}

function input(seed = 20261201): GenerateScheduleInput {
  return {
    sections: sections(),
    subjects: subjects(),
    teachers: teachers(),
    assignments: assignments(),
    rules: rules(),
    seed,
  };
}

describe("generateSchedule", () => {
  it("builds a complete, clash-free grid that honours every hard rule", () => {
    const result = generateSchedule(input());
    expect(result.slots).toHaveLength(SECTION_COUNT * 6 * 8);

    const byTeacherCell = new Set<string>();
    const bySectionCell = new Set<string>();
    const teacherSlots = new Map<string, number>();
    const teacherDay = new Map<string, number>();
    const sectionSubject = new Map<string, number>();
    const sectionDay = new Map<string, number>();

    for (const slot of result.slots) {
      bySectionCell.add(`${slot.sectionId}:${slot.dayOfWeek}:${slot.periodNo}`);
      sectionDay.set(
        `${slot.sectionId}:${slot.dayOfWeek}`,
        (sectionDay.get(`${slot.sectionId}:${slot.dayOfWeek}`) ?? 0) + 1,
      );
      sectionSubject.set(
        `${slot.sectionId}:${slot.subjectId}`,
        (sectionSubject.get(`${slot.sectionId}:${slot.subjectId}`) ?? 0) + 1,
      );

      if (!slot.teacherId) continue;
      byTeacherCell.add(`${slot.teacherId}:${slot.dayOfWeek}:${slot.periodNo}`);
      teacherSlots.set(slot.teacherId, (teacherSlots.get(slot.teacherId) ?? 0) + 1);
      teacherDay.set(
        `${slot.teacherId}:${slot.dayOfWeek}`,
        (teacherDay.get(`${slot.teacherId}:${slot.dayOfWeek}`) ?? 0) + 1,
      );
    }

    expect(bySectionCell.size).toBe(SECTION_COUNT * 6 * 8);
    expect(byTeacherCell.size).toBe(
      [...result.slots].filter((slot) => Boolean(slot.teacherId)).length,
    );

    for (let section = 0; section < SECTION_COUNT; section += 1) {
      for (const day of WORKING_DAYS) {
        expect(sectionDay.get(`section-${section}:${day}`)).toBe(8);
      }
    }

    for (const assignment of assignments()) {
      expect(
        sectionSubject.get(`${assignment.sectionId}:${assignment.subjectId}`),
      ).toBe(assignment.weeklyPeriods);
    }

    expect(teacherSlots.size).toBe(TEACHER_COUNT);
    for (let teacher = 0; teacher < TEACHER_COUNT; teacher += 1) {
      expect(teacherSlots.get(`teacher-${teacher}`)).toBe(36);
    }

    for (const [key, load] of teacherDay) {
      const day = Number(key.split(":")[1]);
      expect(load).toBeLessThanOrEqual(
        day === 6
          ? TIMETABLE_POLICY.saturdayTeacherPeriodCap
          : TIMETABLE_POLICY.weekdayTeacherPeriodCap,
      );
    }

    for (const slot of result.slots) {
      if (slot.dayOfWeek <= 5 && slot.periodNo === 1) {
        expect(slot.subjectId.startsWith("main-")).toBe(true);
      }
      if (slot.dayOfWeek === 6) {
        if (slot.periodNo === SATURDAY_RULES.yogaPeriod) {
          expect(slot.subjectId).toBe("yoga");
          expect(slot.isFixed).toBe(true);
        }
        if ((SATURDAY_RULES.activityPeriods as readonly number[]).includes(slot.periodNo)) {
          expect(slot.subjectId).toBe("activity");
          expect(slot.isFixed).toBe(true);
        }
      }
    }
  }, 30_000);

  it("is deterministic for the same seed", () => {
    const first = generateSchedule(input(777));
    const second = generateSchedule(input(777));
    expect(first.seed).toBe(777);
    expect(first.slots).toEqual(second.slots);
  }, 30_000);
});

describe("validateTimetable", () => {
  const fixture = input();
  const generated = generateSchedule(fixture);
  const validate = (slots: typeof generated.slots) =>
    validateTimetable({
      sections: fixture.sections,
      subjects: fixture.subjects,
      teachers: fixture.teachers,
      assignments: fixture.assignments,
      rules: fixture.rules,
      slots,
      weeklyCap: 36,
    });

  it("accepts a freshly generated grid as publishable", () => {
    const report = validate(generated.slots);
    expect(report.publishable).toBe(true);
    expect(report.summary.hardConflicts).toBe(0);
    expect(report.summary.softWarnings).toBe(0);
    expect(report.summary.coveredSections).toBe(SECTION_COUNT);
    expect(report.summary.teacherCount).toBe(TEACHER_COUNT);

    for (const load of report.teacherLoads) {
      expect(load.periods).toBe(36);
      expect(load.weeklyCap).toBe(36);
      expect(load.maxDayLoad).toBeLessThanOrEqual(
        TIMETABLE_POLICY.weekdayTeacherPeriodCap,
      );
      expect(load.overTargetDays).toEqual([]);
    }
  }, 60_000);

  it("blocks a grid where one teacher is booked twice at the same time", () => {
    const slots = generated.slots.map((slot) => ({ ...slot }));
    const first = slots.find((slot) => Boolean(slot.teacherId));
    const second = slots.find(
      (slot) =>
        Boolean(slot.teacherId) &&
        first &&
        slot.dayOfWeek === first.dayOfWeek &&
        slot.periodNo === first.periodNo &&
        slot.sectionId !== first.sectionId &&
        slot.teacherId !== first.teacherId,
    );
    if (!first || !second) throw new Error("Could not find two teacher slots in one period");
    second.teacherId = first.teacherId;

    const report = validate(slots);
    expect(report.publishable).toBe(false);
    expect(report.hardConflicts.some((conflict) => conflict.code === "TEACHER_DOUBLE_BOOKED")).toBe(
      true,
    );
  }, 30_000);

  it("blocks a non-main subject in weekday period 1", () => {
    const slots = generated.slots.map((slot) => ({ ...slot }));
    const slot = slots.find((item) => item.dayOfWeek <= 5 && item.periodNo === 1);
    if (!slot) throw new Error("No weekday period 1 slot found");
    slot.subjectId = "extra-0";

    const report = validate(slots);
    expect(report.publishable).toBe(false);
    expect(report.hardConflicts.some((conflict) => conflict.code === "P1_NOT_MAIN")).toBe(true);
  }, 30_000);

  it("blocks a missing teacher and a missing slot", () => {
    const slots = generated.slots
      .filter((slot, index) => index !== 0)
      .map((slot) => ({ ...slot }));
    const teaching = slots.find((slot) => !slot.isFixed && Boolean(slot.teacherId));
    if (!teaching) throw new Error("No teaching slot found");
    teaching.teacherId = null;

    const report = validate(slots);
    expect(report.publishable).toBe(false);
    expect(report.hardConflicts.some((conflict) => conflict.code === "MISSING_TEACHER")).toBe(true);
    expect(report.hardConflicts.some((conflict) => conflict.code === "MISSING_SLOT")).toBe(true);
  }, 30_000);
});
