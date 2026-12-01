import {
  SATURDAY_RULES,
  TEACHING_LOAD,
  TIMETABLE_POLICY,
  WORKING_DAYS,
  type SubjectType,
  type TimetableSlotType,
} from "@classpulse/shared";

export const SCHOOL_DAYS = WORKING_DAYS;
export const SCHOOL_PERIODS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export interface SchedulingSection {
  id: string;
  code: string;
  name: string;
  classLevelId: string;
  className: string;
  classOrder: number;
  room: string;
}

export interface SchedulingSubject {
  id: string;
  key: string;
  name: string;
  shortName: string;
  code: string;
  type: SubjectType;
  color: string;
  order: number;
}

export interface SchedulingTeacher {
  id: string;
  fullName: string;
  employeeCode: string | null;
  mainSubjectId: string | null;
  extraSubjectIds: string[];
}

export interface SchedulingAssignment {
  sectionId: string;
  subjectId: string;
  teacherId: string;
  weeklyPeriods: number;
}

export interface SchedulingRule {
  classLevelId: string;
  subjectId: string;
  weeklyPeriods: number;
  maxPerDay: number;
  firstPeriodEligible: boolean;
  fixedDayOfWeek: number | null;
  fixedPeriods: number[];
}

export interface GeneratedSlot {
  sectionId: string;
  classLevelId: string;
  dayOfWeek: number;
  periodNo: number;
  subjectId: string;
  teacherId: string | null;
  room: string;
  slotType: TimetableSlotType;
  label: string;
  isFixed: boolean;
}

export interface GenerateScheduleInput {
  sections: SchedulingSection[];
  subjects: SchedulingSubject[];
  teachers: SchedulingTeacher[];
  assignments: SchedulingAssignment[];
  rules: SchedulingRule[];
  seed: number;
}

export interface GeneratedSchedule {
  slots: GeneratedSlot[];
  seed: number;
  attempts: number;
  durationMs: number;
}

export class TimetableGenerationError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly attempts: number,
  ) {
    super(message);
    this.name = "TimetableGenerationError";
  }
}

interface DayLesson {
  sectionId: string;
  dayOfWeek: number;
  subjectId: string;
  teacherId: string;
}

export interface TeacherDayTargets {
  targets: Map<string, number>;
  weekdaySevenDays: Map<string, Set<number>>;
}

function keyOf(...parts: Array<string | number>): string {
  return parts.join(":");
}

class AttemptFailure extends Error {
  constructor(readonly stage: string) {
    super(stage);
    this.name = "AttemptFailure";
  }
}

function fail(stage: string): never {
  throw new AttemptFailure(stage);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(values: T[], random: () => number): T[] {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = values[index]!;
    values[index] = values[swapIndex]!;
    values[swapIndex] = current;
  }
  return values;
}

function isMain(subject: SchedulingSubject | undefined): boolean {
  return subject?.type === "main";
}

function isExtra(subject: SchedulingSubject | undefined): boolean {
  return subject?.type === "extra";
}

function maxPerDayFor(subject: SchedulingSubject | undefined): number {
  return isMain(subject) ? 2 : 1;
}

/**
 * The 36-period weekly load is fixed. A section with eight periods a day and
 * three fixed Saturday specials needs 45 subject lessons, so the honest daily
 * picture is 6/7 periods on weekdays and four on Saturday - not a flat six
 * every day. The generator therefore balances each teacher to two seven-period
 * weekdays, three six-period weekdays, and a four-period Saturday.
 */
export function teacherDayTargets(
  teachers: SchedulingTeacher[],
  sectionCount: number,
): TeacherDayTargets {
  const targets = new Map<string, number>();
  const weekdaySevenDays = new Map<string, Set<number>>();
  const saturdayTotal = sectionCount * SATURDAY_RULES.regularPeriods.length;
  const saturdayBase = Math.floor(saturdayTotal / teachers.length);
  const saturdayRemainder = saturdayTotal % teachers.length;
  const weekdayTotal = 36 - saturdayBase;

  teachers.forEach((teacher, index) => {
    const saturdayTarget = saturdayBase + (index < saturdayRemainder ? 1 : 0);
    targets.set(keyOf(teacher.id, 6), saturdayTarget);

    const base = Math.floor((weekdayTotal - (saturdayTarget - saturdayBase)) / 5);
    const sevenDays = new Set<number>();
    targets.set(keyOf(teacher.id, 1), base);
    targets.set(keyOf(teacher.id, 2), base);
    targets.set(keyOf(teacher.id, 3), base);
    targets.set(keyOf(teacher.id, 4), base);
    targets.set(keyOf(teacher.id, 5), base);

    // Give each teacher two seven-period weekdays, rotating the pair so every
    // weekday ends up with the same number of seven-period teachers.
    const pairOffset = Math.max(1, Math.floor(teachers.length / 5));
    const first = index % 5;
    const second = (first + pairOffset) % 5;
    sevenDays.add(first + 1);
    if (second !== first) sevenDays.add(second + 1);
    for (const day of sevenDays) {
      targets.set(keyOf(teacher.id, day), base + 1);
    }
    weekdaySevenDays.set(teacher.id, sevenDays);

    // The formula above is exact for 60 teachers. Leave the 36-period contract
    // intact if the catalogue changes: the local search still respects caps.
    const total = [...SCHOOL_DAYS].reduce(
      (sum, day) => sum + (targets.get(keyOf(teacher.id, day)) ?? 0),
      0,
    );
    if (total !== 36) {
      const correction = 36 - total;
      const day = (index % 5) + 1;
      targets.set(keyOf(teacher.id, day), (targets.get(keyOf(teacher.id, day)) ?? 0) + correction);
    }
  });

  return { targets, weekdaySevenDays };
}

function buildSectionDays(
  section: SchedulingSection,
  assignments: SchedulingAssignment[],
  subjectById: Map<string, SchedulingSubject>,
  random: () => number,
): Map<number, string[]> | null {
  const mains = assignments.filter((assignment) => isMain(subjectById.get(assignment.subjectId)));
  const extras = assignments.filter((assignment) => isExtra(subjectById.get(assignment.subjectId)));
  const regularSlotCount = 5 * 8 + SATURDAY_RULES.regularPeriods.length;
  const assignmentTotal = assignments.reduce((sum, item) => sum + item.weeklyPeriods, 0);
  if (assignmentTotal !== regularSlotCount) return fail("section-quota");

  const extrasByDay = new Map<number, string[]>(SCHOOL_DAYS.map((day) => [day, []]));
  for (const extra of extras) {
    const candidates = shuffle([1, 2, 3, 4, 5], random);
    for (const day of candidates.slice(0, 2)) {
      extrasByDay.get(day)?.push(extra.subjectId);
    }
  }

  const dayTargets = new Map<number, number>();
  for (const day of [1, 2, 3, 4, 5]) {
    dayTargets.set(day, 8 - (extrasByDay.get(day)?.length ?? 0));
  }
  dayTargets.set(6, SATURDAY_RULES.regularPeriods.length);

  const counts = new Map<string, number>();
  const dayTotals = new Map<number, number>(SCHOOL_DAYS.map((day) => [day, 0]));

  for (const main of shuffle(mains.slice(), random)) {
    const days = shuffle([...SCHOOL_DAYS], random);
    for (let index = 0; index < main.weeklyPeriods; index += 1) {
      const day = days[index % SCHOOL_DAYS.length]!;
      const dayKey = keyOf(main.subjectId, day);
      counts.set(dayKey, (counts.get(dayKey) ?? 0) + 1);
      dayTotals.set(day, (dayTotals.get(day) ?? 0) + 1);
    }
  }

  for (let pass = 0; pass < 400; pass += 1) {
    let moved = false;
    for (const from of SCHOOL_DAYS) {
      while ((dayTotals.get(from) ?? 0) > (dayTargets.get(from) ?? 0)) {
        let chosen: { subjectId: string; to: number } | null = null;
        for (const main of mains) {
          if ((counts.get(keyOf(main.subjectId, from)) ?? 0) <= 0) continue;
          for (const to of SCHOOL_DAYS) {
            if (to === from) continue;
            if ((dayTotals.get(to) ?? 0) >= (dayTargets.get(to) ?? 0)) continue;
            if ((counts.get(keyOf(main.subjectId, to)) ?? 0) >= 2) continue;
            chosen = { subjectId: main.subjectId, to };
            break;
          }
          if (chosen) break;
        }
        if (!chosen) break;
        counts.set(keyOf(chosen.subjectId, from), (counts.get(keyOf(chosen.subjectId, from)) ?? 0) - 1);
        counts.set(keyOf(chosen.subjectId, chosen.to), (counts.get(keyOf(chosen.subjectId, chosen.to)) ?? 0) + 1);
        dayTotals.set(from, (dayTotals.get(from) ?? 0) - 1);
        dayTotals.set(chosen.to, (dayTotals.get(chosen.to) ?? 0) + 1);
        moved = true;
      }
    }
    if (!moved) break;
  }

  if (!SCHOOL_DAYS.every((day) => dayTotals.get(day) === dayTargets.get(day))) {
    return fail("day-targets");
  }

  const days = new Map<number, string[]>();
  for (const day of SCHOOL_DAYS) {
    const lessons: string[] = [];
    for (const main of mains) {
      const count = counts.get(keyOf(main.subjectId, day)) ?? 0;
      for (let index = 0; index < count; index += 1) lessons.push(main.subjectId);
    }
    for (const extra of extrasByDay.get(day) ?? []) lessons.push(extra);
    const expected = day === 6 ? SATURDAY_RULES.regularPeriods.length : 8;
    if (lessons.length !== expected) return fail("day-lesson-count");
    days.set(day, lessons);
  }

  // Every section has exactly one teacher-section-subject assignment, so a
  // subject maps to one teacher for the whole week.
  for (const assignment of assignments) {
    if (!subjectById.get(assignment.subjectId)) return fail("unknown-subject");
  }
  return days;
}

function balanceTeacherDays(
  sectionDays: Map<string, Map<number, string[]>>,
  sections: SchedulingSection[],
  teachers: SchedulingTeacher[],
  assignmentBySectionSubject: Map<string, SchedulingAssignment>,
  subjectById: Map<string, SchedulingSubject>,
  random: () => number,
): Map<string, number> | null {
  const targets = teacherDayTargets(teachers, sections.length);
  const teacherDay = new Map<string, number>();
  let objective = 0;

  const targetFor = (teacherId: string, day: number): number =>
    targets.targets.get(keyOf(teacherId, day)) ?? (day === 6 ? 4 : 6);
  const capFor = (day: number): number =>
    day === 6
      ? TIMETABLE_POLICY.saturdayTeacherPeriodCap
      : TIMETABLE_POLICY.weekdayTeacherPeriodCap;
  const penalty = (teacherId: string, count: number, day: number): number => {
    const over = count > capFor(day) ? (count - capFor(day)) ** 2 * 10 : 0;
    return over + (count - targetFor(teacherId, day)) ** 2;
  };

  for (const teacher of teachers) {
    for (const day of SCHOOL_DAYS) {
      objective += (0 - targetFor(teacher.id, day)) ** 2;
    }
  }

  const adjust = (teacherId: string, day: number, delta: number): void => {
    const key = keyOf(teacherId, day);
    const previous = teacherDay.get(key) ?? 0;
    const next = previous + delta;
    objective += penalty(teacherId, next, day) - penalty(teacherId, previous, day);
    if (next <= 0) teacherDay.delete(key);
    else teacherDay.set(key, next);
  };

  const teacherFor = (sectionId: string, subjectId: string): string | undefined =>
    assignmentBySectionSubject.get(keyOf(sectionId, subjectId))?.teacherId;

  for (const section of sections) {
    const days = sectionDays.get(section.id);
    if (!days) return fail("missing-section-days");
    for (const day of SCHOOL_DAYS) {
      for (const subjectId of days.get(day) ?? []) {
        const teacherId = teacherFor(section.id, subjectId);
        if (!teacherId) return fail("missing-teacher");
        adjust(teacherId, day, 1);
      }
    }
  }

  const canSwap = (
    sectionId: string,
    subjectA: string,
    dayA: number,
    subjectB: string,
    dayB: number,
  ): boolean => {
    if (subjectA === subjectB || dayA === dayB) return false;
    const days = sectionDays.get(sectionId);
    if (!days) return false;
    const countA = (days.get(dayA) ?? []).filter((subject) => subject === subjectA).length;
    const countB = (days.get(dayB) ?? []).filter((subject) => subject === subjectB).length;
    if (countA <= 0 || countB <= 0) return false;
    const targetA = (days.get(dayB) ?? []).filter((subject) => subject === subjectA).length;
    const targetB = (days.get(dayA) ?? []).filter((subject) => subject === subjectB).length;
    if (targetA + 1 > maxPerDayFor(subjectById.get(subjectA))) return false;
    if (targetB + 1 > maxPerDayFor(subjectById.get(subjectB))) return false;
    return true;
  };

  const move = (
    sectionId: string,
    subjectA: string,
    dayA: number,
    subjectB: string,
    dayB: number,
  ): void => {
    const days = sectionDays.get(sectionId);
    if (!days) return;
    const listA = days.get(dayA);
    const listB = days.get(dayB);
    if (!listA || !listB) return;
    const indexA = listA.indexOf(subjectA);
    const indexB = listB.indexOf(subjectB);
    if (indexA < 0 || indexB < 0) return;
    listA.splice(indexA, 1);
    listB.splice(indexB, 1);
    listB.push(subjectA);
    listA.push(subjectB);
  };

  let temperature = 6;
  for (
    let iteration = 0;
    iteration < TIMETABLE_POLICY.maxDayBalanceIterations && objective > 0;
    iteration += 1
  ) {
    const section = sections[Math.floor(random() * sections.length)];
    if (!section) break;
    const days = sectionDays.get(section.id);
    if (!days) return fail("missing-section-days");
    const dayA = SCHOOL_DAYS[Math.floor(random() * SCHOOL_DAYS.length)]!;
    const dayB = SCHOOL_DAYS[Math.floor(random() * SCHOOL_DAYS.length)]!;
    if (dayA === dayB) continue;
    const listA = days.get(dayA) ?? [];
    const listB = days.get(dayB) ?? [];
    if (listA.length === 0 || listB.length === 0) continue;
    const subjectA = listA[Math.floor(random() * listA.length)]!;
    const subjectB = listB[Math.floor(random() * listB.length)]!;
    if (!canSwap(section.id, subjectA, dayA, subjectB, dayB)) continue;
    const teacherA = teacherFor(section.id, subjectA);
    const teacherB = teacherFor(section.id, subjectB);
    if (!teacherA || !teacherB || teacherA === teacherB) continue;

    const before = objective;
    adjust(teacherA, dayA, -1);
    adjust(teacherA, dayB, 1);
    adjust(teacherB, dayB, -1);
    adjust(teacherB, dayA, 1);
    const delta = objective - before;
    if (delta <= 0 || random() < Math.exp(-delta / Math.max(temperature, 0.01))) {
      move(section.id, subjectA, dayA, subjectB, dayB);
    } else {
      adjust(teacherA, dayB, -1);
      adjust(teacherA, dayA, 1);
      adjust(teacherB, dayA, -1);
      adjust(teacherB, dayB, 1);
    }
    temperature *= 0.99998;
  }

  // The caps are hard even when a catalogue change makes the exact daily
  // targets impossible. Reject only if an actual cap is still exceeded.
  for (const [key, count] of teacherDay) {
    const day = Number(key.split(":")[1]);
    if (count > capFor(day)) return fail("teacher-day-cap");
  }
  return teacherDay;
}

interface Edge {
  sectionId: string;
  subjectId: string;
  teacherId: string;
}

interface FlowEdge {
  to: number;
  cap: number;
  rev: number;
}

class Dinic {
  private readonly graph: FlowEdge[][];
  private level: number[] = [];
  private iterator: number[] = [];

  constructor(private readonly size: number) {
    this.graph = Array.from({ length: size }, () => []);
  }

  addEdge(from: number, to: number, capacity: number): FlowEdge {
    const forward: FlowEdge = { to, cap: capacity, rev: this.graph[to]!.length };
    const backward: FlowEdge = { to: from, cap: 0, rev: this.graph[from]!.length };
    this.graph[from]!.push(forward);
    this.graph[to]!.push(backward);
    return forward;
  }

  private bfs(source: number, sink: number): boolean {
    this.level = new Array(this.size).fill(-1);
    this.level[source] = 0;
    const queue = [source];
    for (let index = 0; index < queue.length; index += 1) {
      const node = queue[index]!;
      for (const edge of this.graph[node] ?? []) {
        if (edge.cap > 0 && this.level[edge.to]! < 0) {
          this.level[edge.to] = this.level[node]! + 1;
          queue.push(edge.to);
        }
      }
    }
    return this.level[sink]! >= 0;
  }

  private dfs(node: number, sink: number, flow: number): number {
    if (node === sink) return flow;
    for (; this.iterator[node]! < (this.graph[node]?.length ?? 0); this.iterator[node]! += 1) {
      const edge = this.graph[node]?.[this.iterator[node]!];
      if (!edge || edge.cap <= 0 || this.level[edge.to]! !== this.level[node]! + 1) continue;
      const pushed = this.dfs(edge.to, sink, Math.min(flow, edge.cap));
      if (pushed > 0) {
        edge.cap -= pushed;
        const reverse = this.graph[edge.to]?.[edge.rev];
        if (reverse) reverse.cap += pushed;
        return pushed;
      }
    }
    return 0;
  }

  maxFlow(source: number, sink: number): number {
    let flow = 0;
    while (this.bfs(source, sink)) {
      this.iterator = new Array(this.size).fill(0);
      let pushed = 0;
      while ((pushed = this.dfs(source, sink, Number.MAX_SAFE_INTEGER)) > 0) {
        flow += pushed;
      }
    }
    return flow;
  }
}

/**
 * König's theorem guarantees a proper edge colouring with as many colours as
 * the maximum degree of the section-teacher bipartite graph. Each matching is
 * found with a lower-bound flow so every maximum-degree vertex is saturated,
 * which is what keeps the colour count at exactly seven (or five on Saturday).
 */
function colorDay(day: number, lessons: Edge[], colorCount: number): Edge[][] | null {
  let remaining = lessons.slice();
  const colors: Edge[][] = [];

  while (remaining.length > 0) {
    if (colors.length >= colorCount) return null;
    const leftDegree = new Map<string, number>();
    const rightDegree = new Map<string, number>();
    for (const lesson of remaining) {
      leftDegree.set(lesson.sectionId, (leftDegree.get(lesson.sectionId) ?? 0) + 1);
      rightDegree.set(lesson.teacherId, (rightDegree.get(lesson.teacherId) ?? 0) + 1);
    }
    const delta = Math.max(...leftDegree.values(), ...rightDegree.values());
    if (delta > colorCount) return null;

    const leftIds = [...leftDegree.keys()];
    const rightIds = [...rightDegree.keys()];
    const leftIndex = new Map(leftIds.map((id, index) => [id, index]));
    const rightIndex = new Map(rightIds.map((id, index) => [id, index]));
    const source = 0;
    const sink = 1 + leftIds.length + rightIds.length;
    const superSource = sink + 1;
    const superSink = sink + 2;
    const flow = new Dinic(superSink + 1);
    const balance = new Map<number, number>();
    const addBalance = (node: number, value: number): void => {
      balance.set(node, (balance.get(node) ?? 0) + value);
    };

    const leftNode = (id: string): number => 1 + (leftIndex.get(id) ?? 0);
    const rightNode = (id: string): number => 1 + leftIds.length + (rightIndex.get(id) ?? 0);

    for (const id of leftIds) {
      const required = leftDegree.get(id) === delta;
      const node = leftNode(id);
      if (required) {
        addBalance(source, -1);
        addBalance(node, 1);
      } else {
        flow.addEdge(source, node, 1);
      }
    }
    for (const id of rightIds) {
      const required = rightDegree.get(id) === delta;
      const node = rightNode(id);
      if (required) {
        addBalance(node, -1);
        addBalance(sink, 1);
      } else {
        flow.addEdge(node, sink, 1);
      }
    }

    const lessonEdges = remaining.map((lesson) => ({
      lesson,
      edge: flow.addEdge(leftNode(lesson.sectionId), rightNode(lesson.teacherId), 1),
    }));

    flow.addEdge(sink, source, remaining.length);
    let requiredFlow = 0;
    for (const [node, value] of balance) {
      if (value > 0) {
        flow.addEdge(superSource, node, value);
        requiredFlow += value;
      } else if (value < 0) {
        flow.addEdge(node, superSink, -value);
      }
    }
    if (flow.maxFlow(superSource, superSink) !== requiredFlow) return null;

    const matched = lessonEdges
      .filter(({ edge }) => edge.cap === 0)
      .map(({ lesson }) => lesson);
    if (matched.length === 0) return null;
    colors.push(matched);
    const matchedSet = new Set(matched);
    remaining = remaining.filter((lesson) => !matchedSet.has(lesson));
  }

  return colors.length === colorCount ? colors : null;
}

function choosePeriodOne(
  day: number,
  sectionIds: string[],
  days: Map<string, Map<number, string[]>>,
  subjectById: Map<string, SchedulingSubject>,
  teacherBySectionSubject: Map<string, string>,
): Map<string, string> | null {
  const options = new Map<string, Array<{ subjectId: string; teacherId: string }>>();
  for (const sectionId of sectionIds) {
    const candidates: Array<{ subjectId: string; teacherId: string }> = [];
    const seenTeachers = new Set<string>();
    for (const subjectId of days.get(sectionId)?.get(day) ?? []) {
      if (!isMain(subjectById.get(subjectId))) continue;
      const teacherId = teacherBySectionSubject.get(keyOf(sectionId, subjectId));
      if (!teacherId || seenTeachers.has(teacherId)) continue;
      seenTeachers.add(teacherId);
      candidates.push({ subjectId, teacherId });
    }
    if (candidates.length === 0) return fail("p1-no-main");
    options.set(sectionId, candidates);
  }

  const sectionForTeacher = new Map<string, string>();
  const chosen = new Map<string, { subjectId: string; teacherId: string }>();
  const tryAssign = (sectionId: string, seen: Set<string>): boolean => {
    for (const option of options.get(sectionId) ?? []) {
      if (seen.has(option.teacherId)) continue;
      seen.add(option.teacherId);
      const current = sectionForTeacher.get(option.teacherId);
      if (!current || tryAssign(current, seen)) {
        sectionForTeacher.set(option.teacherId, sectionId);
        chosen.set(sectionId, option);
        return true;
      }
    }
    return false;
  };

  for (const sectionId of sectionIds) {
    if (!tryAssign(sectionId, new Set())) return fail("p1-match");
  }
  return new Map([...chosen].map(([sectionId, value]) => [sectionId, value.subjectId]));
}

function scheduleAttempt(
  input: GenerateScheduleInput,
  random: () => number,
): GeneratedSlot[] {
  const subjectById = new Map(input.subjects.map((subject) => [subject.id, subject]));
  const subjectByKey = new Map(input.subjects.map((subject) => [subject.key, subject]));
  const assignmentBySectionSubject = new Map(
    input.assignments.map((assignment) => [keyOf(assignment.sectionId, assignment.subjectId), assignment]),
  );
  const teacherBySectionSubject = new Map(
    input.assignments.map((assignment) => [keyOf(assignment.sectionId, assignment.subjectId), assignment.teacherId]),
  );
  const assignmentBySection = new Map<string, SchedulingAssignment[]>();
  for (const assignment of input.assignments) {
    const list = assignmentBySection.get(assignment.sectionId) ?? [];
    list.push(assignment);
    assignmentBySection.set(assignment.sectionId, list);
  }

  const yoga = subjectByKey.get("yoga_pt");
  const activity = subjectByKey.get("extra_activity");
  if (!yoga || !activity) return fail("missing-saturday-specials");

  const sectionIds = input.sections.map((section) => section.id);
  const sectionDays = new Map<string, Map<number, string[]>>();
  for (const section of input.sections) {
    const assignments = assignmentBySection.get(section.id) ?? [];
    if (assignments.length === 0) return fail("section-without-assignments");
    const days = buildSectionDays(section, assignments, subjectById, random);
    if (!days) return fail("section-days");
    sectionDays.set(section.id, days);
  }

  const teacherDay = balanceTeacherDays(
    sectionDays,
    input.sections,
    input.teachers,
    assignmentBySectionSubject,
    subjectById,
    random,
  );
  if (!teacherDay) return fail("teacher-balance");

  const slots: GeneratedSlot[] = [];
  const sectionById = new Map(input.sections.map((section) => [section.id, section]));
  const pushSlot = (
    sectionId: string,
    day: number,
    period: number,
    subjectId: string,
    teacherId: string | null,
    slotType: TimetableSlotType,
    label: string,
    isFixed: boolean,
  ): void => {
    const section = sectionById.get(sectionId);
    if (!section) return;
    slots.push({
      sectionId,
      classLevelId: section.classLevelId,
      dayOfWeek: day,
      periodNo: period,
      subjectId,
      teacherId,
      room: section.room,
      slotType,
      label,
      isFixed,
    });
  };

  // Saturday fixed specials are identical for every section.
  for (const section of input.sections) {
    pushSlot(
      section.id,
      6,
      SATURDAY_RULES.yogaPeriod,
      yoga.id,
      null,
      "special",
      yoga.name,
      true,
    );
    for (const period of SATURDAY_RULES.activityPeriods) {
      pushSlot(section.id, 6, period, activity.id, null, "activity", activity.name, true);
    }
  }

  for (const day of SCHOOL_DAYS) {
    // Weekday P1 is a main subject and each teacher appears there at most once.
    // Match it across sections first, then colour the remaining seven periods.
    if (day <= 5) {
      const p1 = choosePeriodOne(
        day,
        sectionIds,
        sectionDays,
        subjectById,
        teacherBySectionSubject,
      );
      if (!p1) return fail(`period-one-day-${day}`);
      for (const section of input.sections) {
        const subjectId = p1.get(section.id);
        if (!subjectId) return fail(`p1-subject-day-${day}`);
        const teacherId = teacherBySectionSubject.get(keyOf(section.id, subjectId)) ?? null;
        if (!teacherId) return fail(`p1-teacher-day-${day}`);
        pushSlot(section.id, day, 1, subjectId, teacherId, "main", "", false);
        const subjectList = sectionDays.get(section.id)?.get(day);
        if (!subjectList) return fail(`p1-day-${day}`);
        const index = subjectList.indexOf(subjectId);
        if (index < 0) return fail(`p1-quota-day-${day}`);
        subjectList.splice(index, 1);
      }
    }

    const lessons: Edge[] = [];
    for (const section of input.sections) {
      const subjects = sectionDays.get(section.id)?.get(day) ?? [];
      for (const subjectId of subjects) {
        const teacherId = teacherBySectionSubject.get(keyOf(section.id, subjectId));
        if (!teacherId) return fail("lesson-teacher");
        const subject = subjectById.get(subjectId);
        if (!subject) return fail("lesson-subject");
        lessons.push({ sectionId: section.id, subjectId, teacherId });
      }
    }
    const colorCount = day === 6 ? SATURDAY_RULES.regularPeriods.length : 7;
    const colors = colorDay(day, lessons, colorCount);
    if (!colors) return fail(`edge-color-day-${day}`);
    colors.forEach((matched, colorIndex) => {
      const period = day === 6
        ? SATURDAY_RULES.regularPeriods[colorIndex] ?? colorIndex + 2
        : colorIndex + 2;
      for (const lesson of matched) {
        const subject = subjectById.get(lesson.subjectId);
        pushSlot(
          lesson.sectionId,
          day,
          period,
          lesson.subjectId,
          lesson.teacherId,
          subject?.type === "main" ? "main" : "extra",
          "",
          false,
        );
      }
    });
  }

  const expectedSlots = input.sections.length * SCHOOL_DAYS.length * SCHOOL_PERIODS.length;
  if (slots.length !== expectedSlots) return fail("slot-count");

  // Every section must have one slot for every day/period.
  const slotKeys = new Set(
    slots.map((slot) => keyOf(slot.sectionId, slot.dayOfWeek, slot.periodNo)),
  );
  if (slotKeys.size !== expectedSlots) return fail("slot-grid");

  // The per-section subject counts must match the assignments exactly.
  const subjectCounts = new Map<string, number>();
  for (const slot of slots) {
    const key = keyOf(slot.sectionId, slot.subjectId);
    subjectCounts.set(key, (subjectCounts.get(key) ?? 0) + 1);
  }
  for (const assignment of input.assignments) {
    if ((subjectCounts.get(keyOf(assignment.sectionId, assignment.subjectId)) ?? 0) !== assignment.weeklyPeriods) {
      return fail("subject-quota");
    }
  }

  return slots;
}

export function generateSchedule(input: GenerateScheduleInput): GeneratedSchedule {
  if (input.sections.length === 0 || input.teachers.length === 0) {
    throw new TimetableGenerationError(
      "There are no sections or teachers to schedule.",
      "NO_TEACHING_ASSIGNMENTS",
      0,
    );
  }
  const totalPeriods = input.assignments.reduce((sum, item) => sum + item.weeklyPeriods, 0);
  const expectedPeriods = input.teachers.length * TEACHING_LOAD.targetPeriodsPerWeek;
  if (totalPeriods !== expectedPeriods) {
    throw new TimetableGenerationError(
      `Teaching assignments total ${totalPeriods} periods, but ${input.teachers.length} teachers at ${TEACHING_LOAD.targetPeriodsPerWeek} periods require ${expectedPeriods}. Rebalance assignments before generating.`,
      "TEACHER_LOAD_NOT_BALANCED",
      0,
    );
  }

  const startedAt = Date.now();
  const baseSeed = input.seed >>> 0;
  const failures: string[] = [];
  for (let attempt = 1; attempt <= TIMETABLE_POLICY.maxGenerationAttempts; attempt += 1) {
    const seed = (baseSeed + attempt - 1) >>> 0;
    const random = mulberry32(seed);
    try {
      const slots = scheduleAttempt(input, random);
      return {
        slots,
        seed,
        attempts: attempt,
        durationMs: Date.now() - startedAt,
      };
    } catch (error) {
      failures.push(error instanceof AttemptFailure ? error.stage : "unexpected");
    }
  }

  const stages = [...new Set(failures)].join(", ");
  throw new TimetableGenerationError(
    `Could not place every lesson without a teacher clash. Failing stage${failures.length === 1 ? "" : "s"}: ${stages || "unknown"}. Check assignment loads and try a different seed.`,
    "TIMETABLE_GENERATION_FAILED",
    TIMETABLE_POLICY.maxGenerationAttempts,
  );
}

export function defaultGenerationSeed(): number {
  return Math.floor(Math.random() * 2_147_483_647);
}
