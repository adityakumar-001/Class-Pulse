import {
  SCHOOL_DAY,
  TIMETABLE_POLICY,
  WORKING_DAYS,
  type TimetableConflict,
  type TimetableTeacherLoad,
  type TimetableValidationReport,
} from "@classpulse/shared";
import {
  SCHOOL_PERIODS,
  teacherDayTargets,
  type SchedulingAssignment,
  type SchedulingRule,
  type SchedulingSection,
  type SchedulingSubject,
  type SchedulingTeacher,
} from "./generator.js";

export interface ValidationSlot {
  sectionId: string;
  dayOfWeek: number;
  periodNo: number;
  subjectId: string;
  teacherId: string | null;
  room?: string;
  slotType: string;
  label?: string;
  isFixed?: boolean;
}

export interface ValidationInput {
  sections: SchedulingSection[];
  subjects: SchedulingSubject[];
  teachers: SchedulingTeacher[];
  assignments: SchedulingAssignment[];
  rules: SchedulingRule[];
  slots: ValidationSlot[];
  weeklyCap?: number;
}

function keyOf(...parts: Array<string | number>): string {
  return parts.join(":");
}

export function validateTimetable(input: ValidationInput): TimetableValidationReport {
  const sectionById = new Map(input.sections.map((section) => [section.id, section]));
  const subjectById = new Map(input.subjects.map((subject) => [subject.id, subject]));
  const teacherById = new Map(input.teachers.map((teacher) => [teacher.id, teacher]));
  const assignmentBySectionSubject = new Map(
    input.assignments.map((assignment) => [
      keyOf(assignment.sectionId, assignment.subjectId),
      assignment,
    ]),
  );
  const ruleByClassSubject = new Map(
    input.rules.map((rule) => [keyOf(rule.classLevelId, rule.subjectId), rule]),
  );
  const yoga = input.subjects.find((subject) => subject.key === "yoga_pt");
  const activity = input.subjects.find((subject) => subject.key === "extra_activity");
  const weeklyCap = input.weeklyCap ?? 36;
  const totalPeriods = SCHOOL_DAY.periodCount;

  const hardConflicts: TimetableConflict[] = [];
  const softWarnings: TimetableConflict[] = [];
  let hardCount = 0;
  let softCount = 0;
  const maxHard = 200;
  const maxSoft = 120;

  const pushHard = (conflict: Omit<TimetableConflict, "severity">): void => {
    hardCount += 1;
    if (hardConflicts.length < maxHard) {
      hardConflicts.push({ ...conflict, severity: "danger" });
    }
  };
  const pushSoft = (conflict: Omit<TimetableConflict, "severity">): void => {
    softCount += 1;
    if (softWarnings.length < maxSoft) {
      softWarnings.push({ ...conflict, severity: "warning" });
    }
  };
  const sectionName = (sectionId: string): string => {
    const section = sectionById.get(sectionId);
    return section ? `${section.className} ${section.name}` : sectionId;
  };
  const subjectName = (subjectId: string): string => subjectById.get(subjectId)?.name ?? subjectId;
  const teacherName = (teacherId: string): string => teacherById.get(teacherId)?.fullName ?? teacherId;

  const sectionDayPeriod = new Map<string, ValidationSlot[]>();
  const teacherDayPeriod = new Map<string, ValidationSlot[]>();
  const sectionSubjectCount = new Map<string, number>();
  const sectionSubjectDayCount = new Map<string, number>();
  const teacherTotal = new Map<string, number>();
  const teacherDayTotal = new Map<string, number>();
  const teacherMain = new Map<string, number>();
  const teacherExtra = new Map<string, number>();
  const teacherDays = new Map<string, number[]>();
  const coveredSections = new Set<string>();

  for (const slot of input.slots) {
    coveredSections.add(slot.sectionId);
    const sectionSlotKey = keyOf(slot.sectionId, slot.dayOfWeek, slot.periodNo);
    const sectionSlotList = sectionDayPeriod.get(sectionSlotKey) ?? [];
    sectionSlotList.push(slot);
    sectionDayPeriod.set(sectionSlotKey, sectionSlotList);

    const subject = subjectById.get(slot.subjectId);
    const sectionSubjectKey = keyOf(slot.sectionId, slot.subjectId);
    sectionSubjectCount.set(
      sectionSubjectKey,
      (sectionSubjectCount.get(sectionSubjectKey) ?? 0) + 1,
    );
    const sectionSubjectDayKey = keyOf(slot.sectionId, slot.subjectId, slot.dayOfWeek);
    sectionSubjectDayCount.set(
      sectionSubjectDayKey,
      (sectionSubjectDayCount.get(sectionSubjectDayKey) ?? 0) + 1,
    );

    if (slot.teacherId) {
      const teacherSlotKey = keyOf(slot.teacherId, slot.dayOfWeek, slot.periodNo);
      const teacherSlotList = teacherDayPeriod.get(teacherSlotKey) ?? [];
      teacherSlotList.push(slot);
      teacherDayPeriod.set(teacherSlotKey, teacherSlotList);

      teacherTotal.set(slot.teacherId, (teacherTotal.get(slot.teacherId) ?? 0) + 1);
      const teacherDayKey = keyOf(slot.teacherId, slot.dayOfWeek);
      teacherDayTotal.set(teacherDayKey, (teacherDayTotal.get(teacherDayKey) ?? 0) + 1);
      if (subject?.type === "main") {
        teacherMain.set(slot.teacherId, (teacherMain.get(slot.teacherId) ?? 0) + 1);
      } else if (subject?.type === "extra") {
        teacherExtra.set(slot.teacherId, (teacherExtra.get(slot.teacherId) ?? 0) + 1);
      }
      const days = teacherDays.get(slot.teacherId) ?? [0, 0, 0, 0, 0, 0, 0];
      days[slot.dayOfWeek] = (days[slot.dayOfWeek] ?? 0) + 1;
      teacherDays.set(slot.teacherId, days);
    }
  }

  // Every section needs one lesson in every period of every working day.
  for (const section of input.sections) {
    for (const day of WORKING_DAYS) {
      for (const period of SCHOOL_PERIODS) {
        const list = sectionDayPeriod.get(keyOf(section.id, day, period)) ?? [];
        if (list.length === 0) {
          pushHard({
            code: "MISSING_SLOT",
            message: `${sectionName(section.id)} has no lesson on day ${day}, period ${period}.`,
            sectionId: section.id,
            sectionName: sectionName(section.id),
            dayOfWeek: day,
            periodNo: period,
          });
        } else if (list.length > 1) {
          pushHard({
            code: "DUPLICATE_SLOT",
            message: `${sectionName(section.id)} has ${list.length} lessons on day ${day}, period ${period}.`,
            sectionId: section.id,
            sectionName: sectionName(section.id),
            dayOfWeek: day,
            periodNo: period,
            expected: 1,
            actual: list.length,
          });
        }
      }
    }
  }

  // A teacher can only be in one room/period.
  for (const [teacherSlotKey, list] of teacherDayPeriod) {
    if (list.length <= 1) continue;
    const [teacherId, dayValue, periodValue] = teacherSlotKey.split(":");
    const day = Number(dayValue);
    const period = Number(periodValue);
    pushHard({
      code: "TEACHER_DOUBLE_BOOKED",
      message: `${teacherName(teacherId!)} is booked in ${list.length} sections on day ${day}, period ${period}.`,
      teacherId: teacherId!,
      teacherName: teacherName(teacherId!),
      dayOfWeek: day,
      periodNo: period,
      expected: 1,
      actual: list.length,
    });
  }

  // Regular lessons need a teacher.
  for (const slot of input.slots) {
    const subject = subjectById.get(slot.subjectId);
    const regular = subject?.type === "main" || subject?.type === "extra";
    if (regular && !slot.teacherId) {
      pushHard({
        code: "MISSING_TEACHER",
        message: `${sectionName(slot.sectionId)} ${subjectName(slot.subjectId)} has no teacher on day ${slot.dayOfWeek}, period ${slot.periodNo}.`,
        sectionId: slot.sectionId,
        sectionName: sectionName(slot.sectionId),
        subjectId: slot.subjectId,
        subjectName: subjectName(slot.subjectId),
        dayOfWeek: slot.dayOfWeek,
        periodNo: slot.periodNo,
      });
    }
    if (regular && !slot.room) {
      pushSoft({
        code: "ROOM_MISSING",
        message: `${sectionName(slot.sectionId)} ${subjectName(slot.subjectId)} has no room on day ${slot.dayOfWeek}, period ${slot.periodNo}.`,
        sectionId: slot.sectionId,
        sectionName: sectionName(slot.sectionId),
        subjectId: slot.subjectId,
        subjectName: subjectName(slot.subjectId),
        dayOfWeek: slot.dayOfWeek,
        periodNo: slot.periodNo,
      });
    }

    if (slot.teacherId && regular) {
      const teacher = teacherById.get(slot.teacherId);
      const eligibleMain = teacher?.mainSubjectId === slot.subjectId;
      const eligibleExtra = teacher?.extraSubjectIds.includes(slot.subjectId) ?? false;
      if (subject?.type === "main" && !eligibleMain) {
        pushSoft({
          code: "TEACHER_SUBJECT_MISMATCH",
          message: `${teacherName(slot.teacherId)} is not the main-subject teacher for ${sectionName(slot.sectionId)} ${subjectName(slot.subjectId)}.`,
          sectionId: slot.sectionId,
          sectionName: sectionName(slot.sectionId),
          subjectId: slot.subjectId,
          subjectName: subjectName(slot.subjectId),
          teacherId: slot.teacherId,
          teacherName: teacherName(slot.teacherId),
        });
      } else if (subject?.type === "extra" && !eligibleExtra) {
        pushSoft({
          code: "TEACHER_SUBJECT_MISMATCH",
          message: `${teacherName(slot.teacherId)} is not marked eligible for ${subjectName(slot.subjectId)}.`,
          sectionId: slot.sectionId,
          sectionName: sectionName(slot.sectionId),
          subjectId: slot.subjectId,
          subjectName: subjectName(slot.subjectId),
          teacherId: slot.teacherId,
          teacherName: teacherName(slot.teacherId),
        });
      }

      const assignment = assignmentBySectionSubject.get(
        keyOf(slot.sectionId, slot.subjectId),
      );
      if (assignment && assignment.teacherId !== slot.teacherId) {
        pushSoft({
          code: "ASSIGNMENT_MISMATCH",
          message: `${sectionName(slot.sectionId)} ${subjectName(slot.subjectId)} is assigned to ${teacherName(assignment.teacherId)} but scheduled with ${teacherName(slot.teacherId)}.`,
          sectionId: slot.sectionId,
          sectionName: sectionName(slot.sectionId),
          subjectId: slot.subjectId,
          subjectName: subjectName(slot.subjectId),
          teacherId: slot.teacherId,
          teacherName: teacherName(slot.teacherId),
        });
      }
    }

    // Weekday P1 must be a main subject.
    if (slot.dayOfWeek >= 1 && slot.dayOfWeek <= 5 && slot.periodNo === 1) {
      if (subject?.type !== "main") {
        pushHard({
          code: "P1_NOT_MAIN",
          message: `${sectionName(slot.sectionId)} has ${subjectName(slot.subjectId)} in P1 on day ${slot.dayOfWeek}. P1 must be a main subject.`,
          sectionId: slot.sectionId,
          sectionName: sectionName(slot.sectionId),
          subjectId: slot.subjectId,
          subjectName: subjectName(slot.subjectId),
          dayOfWeek: slot.dayOfWeek,
          periodNo: 1,
        });
      }
    }
  }

  // Saturday fixed specials.
  for (const section of input.sections) {
    const yogaSlot = (sectionDayPeriod.get(keyOf(section.id, 6, 1)) ?? [])[0];
    if (!yoga || !yogaSlot || yogaSlot.subjectId !== yoga.id) {
      pushHard({
        code: "SATURDAY_SPECIAL_MISSING",
        message: `${sectionName(section.id)} is missing the fixed Yoga/PT period on Saturday P1.`,
        sectionId: section.id,
        sectionName: sectionName(section.id),
        dayOfWeek: 6,
        periodNo: 1,
      });
    } else if (yogaSlot.isFixed !== true) {
      pushHard({
        code: "FIXED_SLOT_MODIFIED",
        message: `${sectionName(section.id)} Yoga/PT must stay locked on Saturday P1.`,
        sectionId: section.id,
        sectionName: sectionName(section.id),
        dayOfWeek: 6,
        periodNo: 1,
      });
    }
    for (const period of [7, 8]) {
      const activitySlot = (sectionDayPeriod.get(keyOf(section.id, 6, period)) ?? [])[0];
      if (!activity || !activitySlot || activitySlot.subjectId !== activity.id) {
        pushHard({
          code: "SATURDAY_SPECIAL_MISSING",
          message: `${sectionName(section.id)} is missing the fixed activity period on Saturday P${period}.`,
          sectionId: section.id,
          sectionName: sectionName(section.id),
          dayOfWeek: 6,
          periodNo: period,
        });
      } else if (activitySlot.isFixed !== true) {
        pushHard({
          code: "FIXED_SLOT_MODIFIED",
          message: `${sectionName(section.id)} activity must stay locked on Saturday P${period}.`,
          sectionId: section.id,
          sectionName: sectionName(section.id),
          dayOfWeek: 6,
          periodNo: period,
        });
      }
    }
  }

  // Subject quotas per section, max periods per day, and activity day spread.
  const subjectIds = new Set(input.subjects.map((subject) => subject.id));
  for (const section of input.sections) {
    for (const subjectId of subjectIds) {
      const subject = subjectById.get(subjectId);
      if (!subject) continue;
      const expected =
        subject.type === "special"
          ? subject.key === "extra_activity"
            ? 2
            : 1
          : (assignmentBySectionSubject.get(keyOf(section.id, subjectId))?.weeklyPeriods ?? 0);
      if (expected === 0) {
        const actual = sectionSubjectCount.get(keyOf(section.id, subjectId)) ?? 0;
        if (actual > 0) {
          pushHard({
            code: "EXCESS_SUBJECT_QUOTA",
            message: `${sectionName(section.id)} has ${actual} ${subject.name} periods but no assignment.`,
            sectionId: section.id,
            sectionName: sectionName(section.id),
            subjectId,
            subjectName: subject.name,
            expected: 0,
            actual,
          });
        }
        continue;
      }
      const actual = sectionSubjectCount.get(keyOf(section.id, subjectId)) ?? 0;
      if (actual < expected) {
        pushHard({
          code: "MISSING_SUBJECT_QUOTA",
          message: `${sectionName(section.id)} ${subject.name} has ${actual} of ${expected} weekly periods.`,
          sectionId: section.id,
          sectionName: sectionName(section.id),
          subjectId,
          subjectName: subject.name,
          expected,
          actual,
        });
      } else if (actual > expected) {
        pushHard({
          code: "EXCESS_SUBJECT_QUOTA",
          message: `${sectionName(section.id)} ${subject.name} has ${actual} periods but only ${expected} are planned.`,
          sectionId: section.id,
          sectionName: sectionName(section.id),
          subjectId,
          subjectName: subject.name,
          expected,
          actual,
        });
      }

      if (subject.type === "special") continue;
      const rule = ruleByClassSubject.get(keyOf(section.classLevelId, subjectId));
      const maxPerDay = rule?.maxPerDay ?? (subject.type === "main" ? 2 : 1);
      for (const day of WORKING_DAYS) {
        const count = sectionSubjectDayCount.get(keyOf(section.id, subjectId, day)) ?? 0;
        if (subject.type === "extra" && count > 1) {
          pushHard({
            code: "EXTRA_DUPLICATE_DAY",
            message: `${sectionName(section.id)} has ${subject.name} ${count} times on day ${day}; activity subjects may appear once per day.`,
            sectionId: section.id,
            sectionName: sectionName(section.id),
            subjectId,
            subjectName: subject.name,
            dayOfWeek: day,
            expected: 1,
            actual: count,
          });
        } else if (count > maxPerDay) {
          pushHard({
            code: "SUBJECT_MAX_PER_DAY",
            message: `${sectionName(section.id)} has ${subject.name} ${count} times on day ${day}; the daily maximum is ${maxPerDay}.`,
            sectionId: section.id,
            sectionName: sectionName(section.id),
            subjectId,
            subjectName: subject.name,
            dayOfWeek: day,
            expected: maxPerDay,
            actual: count,
          });
        }
      }
    }
  }

  // Teacher weekly + daily caps and the load summary.
  const targets = teacherDayTargets(input.teachers, input.sections.length);
  const teacherLoads: TimetableTeacherLoad[] = input.teachers
    .map((teacher) => {
      const periods = teacherTotal.get(teacher.id) ?? 0;
      const days = teacherDays.get(teacher.id) ?? [0, 0, 0, 0, 0, 0, 0];
      const targetDays = [0, 1, 2, 3, 4, 5, 6].map((day) =>
        day === 0 ? 0 : (targets.targets.get(keyOf(teacher.id, day)) ?? 0),
      );
      const overTargetDays: number[] = [];
      for (const day of WORKING_DAYS) {
        const cap =
          day === 6
            ? TIMETABLE_POLICY.saturdayTeacherPeriodCap
            : TIMETABLE_POLICY.weekdayTeacherPeriodCap;
        const load = days[day] ?? 0;
        if (load > cap) {
          pushHard({
            code: "TEACHER_OVER_DAY_CAP",
            message: `${teacher.fullName} teaches ${load} periods on day ${day}; the cap is ${cap}.`,
            teacherId: teacher.id,
            teacherName: teacher.fullName,
            dayOfWeek: day,
            expected: cap,
            actual: load,
          });
        } else if (load > (targetDays[day] ?? 0)) {
          overTargetDays.push(day);
          pushSoft({
            code: "TEACHER_DAY_OVER_TARGET",
            message: `${teacher.fullName} teaches ${load} periods on day ${day}; the balanced target is ${targetDays[day]}.`,
            teacherId: teacher.id,
            teacherName: teacher.fullName,
            dayOfWeek: day,
            expected: targetDays[day],
            actual: load,
          });
        }
      }
      if (periods > weeklyCap) {
        pushHard({
          code: "TEACHER_OVER_WEEKLY_CAP",
          message: `${teacher.fullName} has ${periods} weekly periods; the cap is ${weeklyCap}.`,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          expected: weeklyCap,
          actual: periods,
        });
      }
      return {
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        employeeCode: teacher.employeeCode,
        periods,
        weeklyCap,
        mainPeriods: teacherMain.get(teacher.id) ?? 0,
        extraPeriods: teacherExtra.get(teacher.id) ?? 0,
        freePeriods: Math.max(0, 48 - periods),
        maxDayLoad: Math.max(...WORKING_DAYS.map((day) => days[day] ?? 0)),
        days,
        targetDays,
        overTargetDays,
      };
    })
    .sort((a, b) => b.periods - a.periods || a.teacherName.localeCompare(b.teacherName));

  const teacherLoadWarnings = teacherLoads.filter(
    (load) =>
      load.periods > load.weeklyCap ||
      WORKING_DAYS.some((day) => {
        const cap =
          day === 6
            ? TIMETABLE_POLICY.saturdayTeacherPeriodCap
            : TIMETABLE_POLICY.weekdayTeacherPeriodCap;
        return (load.days[day] ?? 0) > cap;
      }),
  ).length;

  return {
    publishable: hardCount === 0,
    hardConflicts,
    softWarnings,
    teacherLoads,
    summary: {
      hardConflicts: hardCount,
      softWarnings: softCount,
      teacherLoadWarnings,
      totalSlots: input.sections.length * totalPeriods * WORKING_DAYS.length,
      placedSlots: input.slots.length,
      coveredSections: coveredSections.size,
      totalSections: input.sections.length,
      teacherCount: input.teachers.length,
    },
  };
}
