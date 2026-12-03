import {
  TEACHING_LOAD,
  type AssignmentScope,
  type AssignmentStrategy,
  type Stage,
} from "@classpulse/shared";

/**
 * Pure, deterministic assignment planner. It has no database imports so the
 * fairness rules can be unit-tested and reused by the seed script.
 */

export interface AllocationSection {
  id: string;
  classLevelId: string;
  className: string;
  classOrder: number;
  stage: Stage;
  name: string;
  code: string;
}

export interface AllocationSubject {
  id: string;
  name: string;
  type: "main" | "extra";
  order: number;
}

export interface AllocationRule {
  classLevelId: string;
  subjectId: string;
  weeklyPeriods: number;
}

export interface AllocationTeacher {
  id: string;
  fullName: string;
  employeeCode: string | null;
  mainSubjectId: string | null;
  extraSubjectIds: string[];
  preferredStages: Stage[];
}

export interface AllocationExisting {
  sectionId: string;
  subjectId: string;
  teacherId: string;
  weeklyPeriods: number;
}

export interface AllocationInput {
  sections: AllocationSection[];
  subjects: AllocationSubject[];
  rules: AllocationRule[];
  teachers: AllocationTeacher[];
  existing: AllocationExisting[];
  scope: AssignmentScope;
  strategy: AssignmentStrategy;
  maxWeeklyPeriods?: number;
}

export interface ProposedAssignment {
  sectionId: string;
  subjectId: string;
  teacherId: string;
  weeklyPeriods: number;
  source: "auto";
}

export interface RetainedAssignment {
  sectionId: string;
  subjectId: string;
  teacherId: string;
  weeklyPeriods: number;
  reason: "no_candidate";
}

export interface AllocationGap {
  sectionId: string;
  subjectId: string;
  weeklyPeriods: number;
}

export interface AllocationTeacherLoad {
  teacherId: string;
  assignedPeriods: number;
  mainPeriods: number;
  extraPeriods: number;
  sectionCount: number;
  subjectCount: number;
}

export interface AllocationWarning {
  code: string;
  severity: "info" | "warning" | "danger";
  message: string;
  count?: number;
  sectionId?: string;
  subjectId?: string;
  teacherId?: string;
}

export interface AllocationResult {
  proposed: ProposedAssignment[];
  retained: RetainedAssignment[];
  gaps: AllocationGap[];
  loads: AllocationTeacherLoad[];
  warnings: AllocationWarning[];
}

interface RequiredPair {
  section: AllocationSection;
  subject: AllocationSubject;
  weeklyPeriods: number;
}

interface AssignmentState {
  sectionId: string;
  subjectId: string;
  teacherId: string;
  weeklyPeriods: number;
}

function pairKey(sectionId: string, subjectId: string): string {
  return `${sectionId}:${subjectId}`;
}

function subjectInScope(type: "main" | "extra", scope: AssignmentScope): boolean {
  return scope === "all" || scope === type;
}

function sortSections(a: AllocationSection, b: AllocationSection): number {
  return (
    a.classOrder - b.classOrder ||
    a.name.localeCompare(b.name) ||
    a.code.localeCompare(b.code) ||
    a.id.localeCompare(b.id)
  );
}

function sortPairCandidates(a: RequiredPair, b: RequiredPair): number {
  if (a.subject.type !== b.subject.type) return a.subject.type === "main" ? -1 : 1;
  if (a.subject.order !== b.subject.order) return a.subject.order - b.subject.order;
  if (a.weeklyPeriods !== b.weeklyPeriods) return b.weeklyPeriods - a.weeklyPeriods;
  return sortSections(a.section, b.section);
}

function compareTeacher(
  a: AllocationTeacher,
  b: AllocationTeacher,
  load: Map<string, number>,
  sectionConflict: Set<string>,
  sectionId: string,
  stage: Stage,
): number {
  const aConflict = sectionConflict.has(`${sectionId}:${a.id}`) ? 1 : 0;
  const bConflict = sectionConflict.has(`${sectionId}:${b.id}`) ? 1 : 0;
  if (aConflict !== bConflict) return aConflict - bConflict;

  const loadDiff = (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0);
  if (loadDiff !== 0) return loadDiff;

  const aStage = a.preferredStages.includes(stage) ? 0 : 1;
  const bStage = b.preferredStages.includes(stage) ? 0 : 1;
  if (aStage !== bStage) return aStage - bStage;

  const codeDiff = (a.employeeCode ?? "").localeCompare(b.employeeCode ?? "");
  if (codeDiff !== 0) return codeDiff;
  const nameDiff = a.fullName.localeCompare(b.fullName);
  if (nameDiff !== 0) return nameDiff;
  return a.id.localeCompare(b.id);
}

/**
 * Group main-subject sections into balanced bundles for the 6-period day.
 *
 * A full rebuild must leave 6–8 periods free per teacher for activities. If the
 * greedy pass hands out one 8-period section to everyone, main loads land on 29
 * and the odd leftover cannot absorb 2-period activities. Pairing 8-period
 * sections gives clean 28/30 loads, which leaves exactly the 6- or 8-period
 * capacity each teacher needs for activities.
 */
function planGroupedMain(
  pairs: RequiredPair[],
  teachers: AllocationTeacher[],
  mainCap: number,
): ProposedAssignment[] | null {
  const bySubject = new Map<string, RequiredPair[]>();
  for (const pair of pairs) {
    if (pair.subject.type !== "main") continue;
    const group = bySubject.get(pair.subject.id) ?? [];
    group.push(pair);
    bySubject.set(pair.subject.id, group);
  }

  const proposed: ProposedAssignment[] = [];
  for (const [subjectId, subjectPairs] of bySubject) {
    const eligible = teachers
      .filter((teacher) => teacher.mainSubjectId === subjectId)
      .sort(
        (a, b) =>
          (a.employeeCode ?? "").localeCompare(b.employeeCode ?? "") ||
          a.fullName.localeCompare(b.fullName) ||
          a.id.localeCompare(b.id),
      );
    if (eligible.length === 0) return null;

    const groupSize = subjectPairs.length / eligible.length;
    if (!Number.isInteger(groupSize) || groupSize < 2) return null;

    const eightPairs = subjectPairs
      .filter((pair) => pair.weeklyPeriods === 8)
      .sort((a, b) => sortSections(a.section, b.section));
    const sevenPairs = subjectPairs
      .filter((pair) => pair.weeklyPeriods === 7)
      .sort((a, b) => sortSections(a.section, b.section));
    if (eightPairs.length + sevenPairs.length !== subjectPairs.length) return null;
    if (eightPairs.length % 2 !== 0) return null;

    const teachersWithTwoEights = eightPairs.length / 2;
    if (teachersWithTwoEights > eligible.length) return null;

    const twoEightLoad = 8 * 2 + 7 * (groupSize - 2);
    const regularLoad = 7 * groupSize;
    if (twoEightLoad > mainCap && teachersWithTwoEights > 0) return null;
    if (regularLoad > mainCap) return null;

    let eightIndex = 0;
    let sevenIndex = 0;
    for (const [index, teacher] of eligible.entries()) {
      const eights = index < teachersWithTwoEights ? 2 : 0;
      for (let count = 0; count < eights; count += 1) {
        const pair = eightPairs[eightIndex];
        if (!pair) return null;
        eightIndex += 1;
        proposed.push({
          sectionId: pair.section.id,
          subjectId,
          teacherId: teacher.id,
          weeklyPeriods: pair.weeklyPeriods,
          source: "auto",
        });
      }
      for (let count = eights; count < groupSize; count += 1) {
        const pair = sevenPairs[sevenIndex];
        if (!pair) return null;
        sevenIndex += 1;
        proposed.push({
          sectionId: pair.section.id,
          subjectId,
          teacherId: teacher.id,
          weeklyPeriods: pair.weeklyPeriods,
          source: "auto",
        });
      }
    }
    if (eightIndex !== eightPairs.length || sevenIndex !== sevenPairs.length) return null;
  }
  return proposed;
}

/**
 * Swap equal-length activity assignments between eligible teachers until no
 * teacher appears twice in the same section. The grouped main pass is load-first,
 * so a teacher can otherwise pick up an activity in a section where they already
 * teach their main subject. Because both sides of a swap carry the same weekly
 * periods, every teacher stays on the same load while the section conflict clears.
 */
function repairSectionConflicts(
  assignmentByKey: Map<string, AssignmentState>,
  proposed: ProposedAssignment[],
  subjectById: Map<string, AllocationSubject>,
  teachers: AllocationTeacher[],
  load: Map<string, number>,
  maxWeeklyPeriods: number,
): void {
  const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]));
  const proposedByKey = new Map(
    proposed.map((item) => [pairKey(item.sectionId, item.subjectId), item]),
  );

  for (let pass = 0; pass < 20; pass += 1) {
    const bySectionTeacher = new Map<string, AssignmentState[]>();
    for (const assignment of assignmentByKey.values()) {
      const key = `${assignment.sectionId}:${assignment.teacherId}`;
      const rows = bySectionTeacher.get(key) ?? [];
      rows.push(assignment);
      bySectionTeacher.set(key, rows);
    }
    const occupied = new Set(bySectionTeacher.keys());
    const conflicts = [...bySectionTeacher.values()].filter((rows) => rows.length > 1);
    if (conflicts.length === 0) return;

    let repaired = false;
    for (const rows of conflicts) {
      const extra = rows.find(
        (assignment) => subjectById.get(assignment.subjectId)?.type === "extra",
      );
      if (!extra) continue;

      const mover = teacherById.get(extra.teacherId);
      if (!mover?.extraSubjectIds.includes(extra.subjectId)) continue;

      const candidate = [...assignmentByKey.values()].find((item) => {
        if (item.teacherId === extra.teacherId) return false;
        if (item.sectionId === extra.sectionId) return false;
        if (item.subjectId !== extra.subjectId) return false;
        if (item.weeklyPeriods !== extra.weeklyPeriods) return false;
        const partner = teacherById.get(item.teacherId);
        if (!partner?.extraSubjectIds.includes(extra.subjectId)) return false;
        if (occupied.has(`${extra.sectionId}:${item.teacherId}`)) return false;
        if (occupied.has(`${item.sectionId}:${extra.teacherId}`)) return false;
        return true;
      });
      if (!candidate) continue;

      const partnerId = candidate.teacherId;
      const partnerLoad =
        (load.get(partnerId) ?? 0) - candidate.weeklyPeriods + extra.weeklyPeriods;
      const moverLoad =
        (load.get(extra.teacherId) ?? 0) - extra.weeklyPeriods + candidate.weeklyPeriods;
      if (moverLoad > maxWeeklyPeriods || partnerLoad > maxWeeklyPeriods) continue;

      const moverId = extra.teacherId;
      extra.teacherId = partnerId;
      candidate.teacherId = moverId;
      const extraProposal = proposedByKey.get(pairKey(extra.sectionId, extra.subjectId));
      if (extraProposal) extraProposal.teacherId = partnerId;
      const candidateProposal = proposedByKey.get(
        pairKey(candidate.sectionId, candidate.subjectId),
      );
      if (candidateProposal) candidateProposal.teacherId = moverId;
      repaired = true;
      break;
    }
    if (!repaired) return;
  }
}

export function planAssignments(input: AllocationInput): AllocationResult {
  const maxWeeklyPeriods = input.maxWeeklyPeriods ?? TEACHING_LOAD.maxPeriodsPerWeek;
  const sections = [...input.sections].sort(sortSections);
  const subjects = [...input.subjects].sort((a, b) =>
    a.type === b.type ? a.order - b.order : a.type === "main" ? -1 : 1,
  );
  const teachers = [...input.teachers].sort(
    (a, b) =>
      (a.employeeCode ?? "").localeCompare(b.employeeCode ?? "") || a.id.localeCompare(b.id),
  );

  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const ruleByKey = new Map(
    input.rules.map((rule) => [`${rule.classLevelId}:${rule.subjectId}`, rule]),
  );

  const existingByKey = new Map<string, AllocationExisting>();
  for (const assignment of input.existing) {
    existingByKey.set(pairKey(assignment.sectionId, assignment.subjectId), assignment);
  }

  let requiredPairs: RequiredPair[] = [];
  for (const section of sections) {
    for (const subject of subjects) {
      if (!subjectInScope(subject.type, input.scope)) continue;
      const rule = ruleByKey.get(`${section.classLevelId}:${subject.id}`);
      if (!rule || rule.weeklyPeriods <= 0) continue;
      requiredPairs.push({ section, subject, weeklyPeriods: rule.weeklyPeriods });
    }
  }
  if (input.strategy === "fill_gaps") {
    requiredPairs = requiredPairs.filter(
      (pair) => !existingByKey.has(pairKey(pair.section.id, pair.subject.id)),
    );
  }
  requiredPairs.sort(sortPairCandidates);

  const targetKeys = new Set(
    requiredPairs.map((pair) => pairKey(pair.section.id, pair.subject.id)),
  );

  // When rebuilding the whole plan, keep main-subject load below the final cap so
  // every teacher still has room for their 6–8 activity periods. Without this
  // reserve the greedy pass fills teachers with main subjects and strands activities.
  const extraPeriods = requiredPairs
    .filter((pair) => pair.subject.type === "extra")
    .reduce((total, pair) => total + pair.weeklyPeriods, 0);
  const reserveForExtras =
    input.scope === "all" && input.strategy === "replace" && teachers.length > 0
      ? Math.floor(extraPeriods / teachers.length)
      : 0;
  const mainCap = Math.max(0, maxWeeklyPeriods - reserveForExtras);

  const assignmentByKey = new Map<string, AssignmentState>();
  for (const assignment of input.existing) {
    const key = pairKey(assignment.sectionId, assignment.subjectId);
    if (input.strategy === "replace" && targetKeys.has(key)) continue;
    assignmentByKey.set(key, assignment);
  }

  const load = new Map<string, number>();
  const mainLoad = new Map<string, number>();
  const extraLoad = new Map<string, number>();
  const sectionSets = new Map<string, Set<string>>();
  const subjectSets = new Map<string, Set<string>>();
  const teacherSectionKeys = new Set<string>();
  const warnings: AllocationWarning[] = [];

  const addLoad = (assignment: AssignmentState, subjectType: "main" | "extra") => {
    load.set(
      assignment.teacherId,
      (load.get(assignment.teacherId) ?? 0) + assignment.weeklyPeriods,
    );
    const target = subjectType === "main" ? mainLoad : extraLoad;
    target.set(
      assignment.teacherId,
      (target.get(assignment.teacherId) ?? 0) + assignment.weeklyPeriods,
    );
    const sectionSet = sectionSets.get(assignment.teacherId) ?? new Set<string>();
    sectionSet.add(assignment.sectionId);
    sectionSets.set(assignment.teacherId, sectionSet);
    const subjectSet = subjectSets.get(assignment.teacherId) ?? new Set<string>();
    subjectSet.add(assignment.subjectId);
    subjectSets.set(assignment.teacherId, subjectSet);
    teacherSectionKeys.add(`${assignment.sectionId}:${assignment.teacherId}`);
  };

  for (const assignment of assignmentByKey.values()) {
    const subject = subjectById.get(assignment.subjectId);
    if (!subject) continue;
    addLoad(assignment, subject.type);
  }

  const fallbackSubjects = new Set<string>();
  const noCandidateSubjects = new Set<string>();
  const proposed: ProposedAssignment[] = [];
  const retained: RetainedAssignment[] = [];
  const gaps: AllocationGap[] = [];

  const groupedMain =
    input.scope === "all" && input.strategy === "replace"
      ? planGroupedMain(requiredPairs, teachers, mainCap)
      : null;
  if (groupedMain) {
    for (const assignment of groupedMain) {
      assignmentByKey.set(pairKey(assignment.sectionId, assignment.subjectId), assignment);
      addLoad(assignment, "main");
      proposed.push(assignment);
    }
  }
  const pendingPairs = groupedMain
    ? requiredPairs.filter((pair) => pair.subject.type !== "main")
    : requiredPairs;

  for (const pair of pendingPairs) {
    const key = pairKey(pair.section.id, pair.subject.id);
    const subjectId = pair.subject.id;
    const eligible =
      pair.subject.type === "main"
        ? teachers.filter((teacher) => teacher.mainSubjectId === subjectId)
        : teachers.filter((teacher) => teacher.extraSubjectIds.includes(subjectId));

    let pool = eligible;
    let fallback = false;
    const pairCap = pair.subject.type === "main" ? mainCap : maxWeeklyPeriods;

    const underCap = (candidate: AllocationTeacher) =>
      (load.get(candidate.id) ?? 0) + pair.weeklyPeriods <= pairCap;

    if (pool.length === 0 || !pool.some(underCap)) {
      if (pair.subject.type === "extra") {
        pool = teachers;
        fallback = true;
      }
    }

    const candidates = pool.filter(underCap);
    if (candidates.length > 0) {
      candidates.sort((a, b) =>
        compareTeacher(a, b, load, teacherSectionKeys, pair.section.id, pair.section.stage),
      );
      const teacher = candidates[0];
      if (!teacher) continue;

      if (fallback) fallbackSubjects.add(subjectId);

      const assignment: AssignmentState = {
        sectionId: pair.section.id,
        subjectId,
        teacherId: teacher.id,
        weeklyPeriods: pair.weeklyPeriods,
      };

      assignmentByKey.set(key, assignment);
      addLoad(assignment, pair.subject.type);
      proposed.push({
        sectionId: pair.section.id,
        subjectId,
        teacherId: teacher.id,
        weeklyPeriods: pair.weeklyPeriods,
        source: "auto",
      });
      continue;
    }

    const existing = existingByKey.get(key);
    if (existing && input.strategy === "fill_gaps") {
      retained.push({
        sectionId: existing.sectionId,
        subjectId: existing.subjectId,
        teacherId: existing.teacherId,
        weeklyPeriods: existing.weeklyPeriods,
        reason: "no_candidate",
      });
      const subject = subjectById.get(existing.subjectId);
      if (subject) addLoad(existing, subject.type);
      continue;
    }

    noCandidateSubjects.add(subjectId);
    gaps.push({
      sectionId: pair.section.id,
      subjectId,
      weeklyPeriods: pair.weeklyPeriods,
    });
  }

  if (groupedMain) {
    repairSectionConflicts(
      assignmentByKey,
      proposed,
      subjectById,
      teachers,
      load,
      maxWeeklyPeriods,
    );
    sectionSets.clear();
    subjectSets.clear();
    for (const assignment of assignmentByKey.values()) {
      const sectionSet = sectionSets.get(assignment.teacherId) ?? new Set<string>();
      sectionSet.add(assignment.sectionId);
      sectionSets.set(assignment.teacherId, sectionSet);
      const subjectSet = subjectSets.get(assignment.teacherId) ?? new Set<string>();
      subjectSet.add(assignment.subjectId);
      subjectSets.set(assignment.teacherId, subjectSet);
    }
  }

  const loads: AllocationTeacherLoad[] = teachers
    .map((teacher) => ({
      teacherId: teacher.id,
      assignedPeriods: load.get(teacher.id) ?? 0,
      mainPeriods: mainLoad.get(teacher.id) ?? 0,
      extraPeriods: extraLoad.get(teacher.id) ?? 0,
      sectionCount: sectionSets.get(teacher.id)?.size ?? 0,
      subjectCount: subjectSets.get(teacher.id)?.size ?? 0,
    }))
    .sort(
      (a, b) => b.assignedPeriods - a.assignedPeriods || a.teacherId.localeCompare(b.teacherId),
    );

  const overCap = loads.filter((item) => item.assignedPeriods > maxWeeklyPeriods);
  if (overCap.length > 0) {
    warnings.push({
      code: "TEACHER_LOAD_OVER_CAP",
      severity: "danger",
      message: `${overCap.length} teacher${overCap.length === 1 ? "" : "s"} exceed the ${maxWeeklyPeriods}-period weekly cap.`,
      count: overCap.length,
    });
  }

  for (const subjectId of fallbackSubjects) {
    const subject = subjectById.get(subjectId);
    warnings.push({
      code: "EXTRA_FALLBACK",
      severity: "warning",
      message: `No eligible activity teacher was available for ${subject?.name ?? "an activity subject"}; the general pool was used for at least one section.`,
      subjectId,
    });
  }

  if (noCandidateSubjects.size > 0) {
    warnings.push({
      code: "COVERAGE_GAP",
      severity: "danger",
      message: `${gaps.length} required section-subject pair${gaps.length === 1 ? "" : "s"} could not be placed under the load cap.`,
      count: gaps.length,
    });
  }

  const sectionTeacherCounts = new Map<string, number>();
  for (const assignment of assignmentByKey.values()) {
    const key = `${assignment.sectionId}:${assignment.teacherId}`;
    sectionTeacherCounts.set(key, (sectionTeacherCounts.get(key) ?? 0) + 1);
  }
  const sectionConflicts = [...sectionTeacherCounts.values()].filter((count) => count > 1).length;
  if (sectionConflicts > 0) {
    warnings.push({
      code: "SECTION_TEACHER_CONFLICT",
      severity: "warning",
      message: `${sectionConflicts} teacher-section pairing${sectionConflicts === 1 ? "" : "s"} teach more than one subject in the same section.`,
      count: sectionConflicts,
    });
  }

  if (retained.length > 0) {
    warnings.push({
      code: "RETAINED_ASSIGNMENT",
      severity: "info",
      message: `${retained.length} existing assignment${retained.length === 1 ? "" : "s"} were kept because no better candidate was under the cap.`,
      count: retained.length,
    });
  }

  return { proposed, retained, gaps, loads, warnings };
}
