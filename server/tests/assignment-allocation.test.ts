import { describe, expect, it } from "vitest";
import { TEACHING_LOAD } from "@classpulse/shared";
import {
  planAssignments,
  type AllocationInput,
  type AllocationSection,
  type AllocationSubject,
  type AllocationTeacher,
} from "../src/modules/assignments/allocation.js";

const MAIN_SUBJECTS: AllocationSubject[] = [
  { id: "math", name: "Mathematics", type: "main", order: 0 },
  { id: "science", name: "Science", type: "main", order: 1 },
  { id: "english", name: "English", type: "main", order: 2 },
  { id: "hindi", name: "Hindi", type: "main", order: 3 },
  { id: "social", name: "Social Science", type: "main", order: 4 },
];

const EXTRA_SUBJECTS: AllocationSubject[] = [
  { id: "game", name: "Game", type: "extra", order: 5 },
  { id: "moral", name: "Moral Classes", type: "extra", order: 6 },
  { id: "computer", name: "Computer", type: "extra", order: 7 },
  { id: "library", name: "Library", type: "extra", order: 8 },
];

function sections(count: number, classLevelId = "level-1"): AllocationSection[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `section-${index + 1}`,
    classLevelId,
    className: "Class 1",
    classOrder: 0,
    stage: "primary" as const,
    name: String.fromCharCode(65 + index),
    code: `C1-${String.fromCharCode(65 + index)}`,
  }));
}

function teachers(count = 10, extraEligible = true): AllocationTeacher[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `teacher-${index + 1}`,
    fullName: `Teacher ${index + 1}`,
    employeeCode: `CP-2026-${String(index + 1).padStart(4, "0")}`,
    mainSubjectId: MAIN_SUBJECTS[index % MAIN_SUBJECTS.length]?.id ?? "math",
    extraSubjectIds: extraEligible ? [EXTRA_SUBJECTS[index % 4]?.id ?? "game"] : [],
    preferredStages: ["primary"],
  }));
}

function rules(): AllocationInput["rules"] {
  return [
    ...MAIN_SUBJECTS.map((subject, index) => ({
      classLevelId: "level-1",
      subjectId: subject.id,
      weeklyPeriods: index < 2 ? 8 : 7,
    })),
    ...EXTRA_SUBJECTS.map((subject) => ({
      classLevelId: "level-1",
      subjectId: subject.id,
      weeklyPeriods: 2,
    })),
  ];
}

function baseInput(overrides: Partial<AllocationInput> = {}): AllocationInput {
  return {
    sections: sections(2),
    subjects: [...MAIN_SUBJECTS, ...EXTRA_SUBJECTS],
    rules: rules(),
    teachers: teachers(),
    existing: [],
    scope: "all",
    strategy: "replace",
    ...overrides,
  };
}

describe("planAssignments", () => {
  it("covers every required pair exactly once without exceeding the cap", () => {
    const result = planAssignments(baseInput());
    expect(result.proposed).toHaveLength(18);
    expect(result.gaps).toHaveLength(0);
    expect(result.retained).toHaveLength(0);

    const keys = result.proposed.map((item) => `${item.sectionId}:${item.subjectId}`);
    expect(new Set(keys).size).toBe(keys.length);
    const teacherSections = result.proposed.map((item) => `${item.sectionId}:${item.teacherId}`);
    expect(new Set(teacherSections).size).toBe(teacherSections.length);
    expect(result.loads.every((load) => load.assignedPeriods <= TEACHING_LOAD.maxPeriodsPerWeek)).toBe(
      true,
    );
  });

  it("only gives a main subject to a teacher who owns that subject", () => {
    const result = planAssignments(baseInput());
    for (const assignment of result.proposed) {
      const subject = [...MAIN_SUBJECTS, ...EXTRA_SUBJECTS].find(
        (item) => item.id === assignment.subjectId,
      );
      const teacher = teachers().find((item) => item.id === assignment.teacherId);
      if (subject?.type === "main") {
        expect(teacher?.mainSubjectId).toBe(subject.id);
      }
    }
  });

  it("falls back to the general pool when no extra eligibility exists", () => {
    const result = planAssignments(baseInput({ teachers: teachers(10, false) }));
    expect(result.gaps).toHaveLength(0);
    expect(result.warnings.some((warning) => warning.code === "EXTRA_FALLBACK")).toBe(true);
  });

  it("leaves a gap rather than exceeding the weekly cap", () => {
    const input = baseInput({
      sections: sections(2),
      subjects: [MAIN_SUBJECTS[0]!],
      rules: [{ classLevelId: "level-1", subjectId: "math", weeklyPeriods: 8 }],
      teachers: [teachers(1)[0]!],
      scope: "main",
      maxWeeklyPeriods: 8,
    });
    const result = planAssignments(input);
    expect(result.proposed).toHaveLength(1);
    expect(result.gaps).toHaveLength(1);
    expect(result.gaps[0]?.subjectId).toBe("math");
    expect(result.loads[0]?.assignedPeriods).toBeLessThanOrEqual(8);
    expect(result.warnings.some((warning) => warning.code === "COVERAGE_GAP")).toBe(true);
  });

  it("keeps manual assignments when filling gaps", () => {
    const input = baseInput({
      strategy: "fill_gaps",
      existing: [
        {
          sectionId: "section-1",
          subjectId: "math",
          teacherId: "teacher-1",
          weeklyPeriods: 8,
        },
      ],
    });
    const result = planAssignments(input);
    expect(result.proposed.some((item) => item.sectionId === "section-1" && item.subjectId === "math")).toBe(
      false,
    );
    expect(result.proposed).toHaveLength(17);
    const keys = result.proposed.map((item) => `${item.sectionId}:${item.subjectId}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("is deterministic and keeps weekly loads within one quota step", () => {
    const input = baseInput({ sections: sections(8), teachers: teachers(20) });
    const first = planAssignments(input);
    const second = planAssignments(input);
    expect(first.proposed).toEqual(second.proposed);

    const loads = first.loads.map((load) => load.assignedPeriods);
    expect(Math.max(...loads) - Math.min(...loads)).toBeLessThanOrEqual(8);
  });
});
