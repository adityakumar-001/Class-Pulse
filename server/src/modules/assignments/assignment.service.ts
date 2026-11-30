import { Types } from "mongoose";
import {
  TEACHING_LOAD,
  getAcademicYear,
  type AssignmentCoverage,
  type AssignmentGap,
  type AssignmentSectionRow,
  type AssignmentSubjectColumn,
  type AssignmentTeacherLoad,
  type AssignmentUpsertInput,
  type AssignmentUpsertResult,
  type AssignmentWarning,
  type AssignmentWorkspaceData,
  type AutoAllocateAssignmentResult,
  type AutoAllocateAssignmentsInput,
  type AutoAllocateProposalItem,
  type Stage,
  type TeacherAssignmentData,
  type TeacherAssignmentSummary,
  type TeacherSubjectBreakdown,
  type TeacherWeeklyLoad,
  type TeachingAssignmentItem,
} from "@classpulse/shared";
import { ClassLevel } from "../../models/ClassLevel.js";
import { CurriculumRule } from "../../models/CurriculumRule.js";
import { Section } from "../../models/Section.js";
import { Subject } from "../../models/Subject.js";
import { TeacherProfile } from "../../models/TeacherProfile.js";
import { TeachingAssignment } from "../../models/TeachingAssignment.js";
import { User } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import {
  planAssignments,
  type AllocationExisting,
  type AllocationSection,
  type AllocationSubject,
  type AllocationTeacher,
} from "./allocation.js";

interface SnapshotTeacher {
  id: string;
  fullName: string;
  email: string;
  employeeCode: string | null;
  avatarUrl: string | null;
  mainSubjectId: string | null;
  extraSubjectIds: string[];
  preferredStages: Stage[];
}

interface SnapshotAssignment {
  id: string;
  sectionId: string;
  subjectId: string;
  teacherId: string;
  weeklyPeriods: number;
  source: "manual" | "auto";
  updatedAt: Date;
}

interface RequiredPair {
  section: AssignmentSectionRow;
  subject: AssignmentSubjectColumn;
  weeklyPeriods: number;
}

interface AssignmentSnapshot {
  academicYear: string;
  sections: AssignmentSectionRow[];
  sectionById: Map<string, AssignmentSectionRow>;
  subjects: AssignmentSubjectColumn[];
  subjectById: Map<string, AssignmentSubjectColumn>;
  rules: Array<{ classLevelId: string; subjectId: string; weeklyPeriods: number }>;
  teachers: SnapshotTeacher[];
  teacherById: Map<string, SnapshotTeacher>;
  assignments: SnapshotAssignment[];
  assignmentByKey: Map<string, SnapshotAssignment>;
  assignmentByTeacher: Map<string, SnapshotAssignment[]>;
  staleAssignments: number;
}

function pairKey(sectionId: string, subjectId: string): string {
  return `${sectionId}:${subjectId}`;
}

function parseObjectId(value: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(value)) {
    throw AppError.badRequest(`Choose a valid ${label}.`, "INVALID_IDENTIFIER");
  }
  return new Types.ObjectId(value);
}

function quotaLabel(rules: Array<{ weeklyPeriods: number }>): string {
  const values = [...new Set(rules.map((rule) => rule.weeklyPeriods))].sort((a, b) => a - b);
  if (values.length === 0) return "—";
  if (values.length === 1) return `${values[0]} / week`;
  return `${values[0]}–${values[values.length - 1]} / week`;
}

function sortAssignments(a: TeachingAssignmentItem, b: TeachingAssignmentItem): number {
  return (
    a.classOrder - b.classOrder ||
    a.sectionName.localeCompare(b.sectionName) ||
    a.sectionCode.localeCompare(b.sectionCode) ||
    a.subjectName.localeCompare(b.subjectName)
  );
}

async function loadSnapshot(academicYear: string): Promise<AssignmentSnapshot> {
  const [levels, sections, subjects, rules, users, assignments] = await Promise.all([
    ClassLevel.find().lean(),
    Section.find({ active: true }).lean(),
    Subject.find({ active: true, type: { $in: ["main", "extra"] } }).lean(),
    CurriculumRule.find({ academicYear, active: true }).lean(),
    User.find({ role: "teacher", status: "active" })
      .select("fullName email avatarUrl")
      .lean(),
    TeachingAssignment.find({ academicYear, active: true }).lean(),
  ]);

  const profiles = await TeacherProfile.find({
    userId: { $in: users.map((user) => user._id) },
  }).lean();

  const levelById = new Map(levels.map((level) => [level._id.toString(), level]));
  const profileByUser = new Map(profiles.map((profile) => [profile.userId.toString(), profile]));

  const sectionRows: AssignmentSectionRow[] = sections
    .map((section) => {
      const level = levelById.get(section.classLevelId.toString());
      return {
        id: section._id.toString(),
        classLevelId: section.classLevelId.toString(),
        className: level?.name ?? "Unknown class",
        classOrder: level?.order ?? 0,
        stage: level?.stage ?? "primary",
        name: section.name,
        code: section.code,
        room: section.room,
        active: section.active,
      };
    })
    .sort(
      (a, b) =>
        a.classOrder - b.classOrder ||
        a.name.localeCompare(b.name) ||
        a.code.localeCompare(b.code),
    );

  const ruleRows = rules
    .filter((rule) => levelById.has(rule.classLevelId.toString()))
    .map((rule) => ({
      classLevelId: rule.classLevelId.toString(),
      subjectId: rule.subjectId.toString(),
      weeklyPeriods: rule.weeklyPeriods,
    }));

  const subjectRows: AssignmentSubjectColumn[] = subjects
    .map((subject) => {
      const subjectRules = ruleRows.filter(
        (rule) => rule.subjectId === subject._id.toString() && rule.weeklyPeriods > 0,
      );
      return {
        id: subject._id.toString(),
        key: subject.key,
        name: subject.name,
        shortName: subject.shortName,
        type: subject.type as "main" | "extra",
        color: subject.color,
        order: subject.order,
        weeklyPeriodsLabel: quotaLabel(subjectRules),
      };
    })
    .sort(
      (a, b) =>
        (a.type === b.type ? 0 : a.type === "main" ? -1 : 1) || a.order - b.order,
    );

  const subjectById = new Map(subjectRows.map((subject) => [subject.id, subject]));
  const sectionById = new Map(sectionRows.map((section) => [section.id, section]));

  const teacherRows: SnapshotTeacher[] = users
    .map((user) => {
      const profile = profileByUser.get(user._id.toString());
      return {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        employeeCode: profile?.employeeCode ?? null,
        avatarUrl: user.avatarUrl ?? null,
        mainSubjectId: profile?.mainSubjectId?.toString() ?? null,
        extraSubjectIds: (profile?.extraSubjectIds ?? []).map((subjectId) => subjectId.toString()),
        preferredStages: profile?.preferredStages ?? [],
      };
    })
    .sort(
      (a, b) =>
        (a.employeeCode ?? "").localeCompare(b.employeeCode ?? "") ||
        a.fullName.localeCompare(b.fullName),
    );

  const teacherById = new Map(teacherRows.map((teacher) => [teacher.id, teacher]));

  let staleAssignments = 0;
  const assignmentRows: SnapshotAssignment[] = [];
  for (const assignment of assignments) {
    const sectionId = assignment.sectionId.toString();
    const subjectId = assignment.subjectId.toString();
    const teacherId = assignment.teacherId.toString();
    if (!sectionById.has(sectionId) || !subjectById.has(subjectId) || !teacherById.has(teacherId)) {
      staleAssignments += 1;
      continue;
    }
    assignmentRows.push({
      id: assignment._id.toString(),
      sectionId,
      subjectId,
      teacherId,
      weeklyPeriods: assignment.weeklyPeriods,
      source: assignment.source,
      updatedAt: assignment.updatedAt,
    });
  }

  const assignmentByKey = new Map(
    assignmentRows.map((assignment) => [
      pairKey(assignment.sectionId, assignment.subjectId),
      assignment,
    ]),
  );
  const assignmentByTeacher = new Map<string, SnapshotAssignment[]>();
  for (const assignment of assignmentRows) {
    const list = assignmentByTeacher.get(assignment.teacherId) ?? [];
    list.push(assignment);
    assignmentByTeacher.set(assignment.teacherId, list);
  }

  return {
    academicYear,
    sections: sectionRows,
    sectionById,
    subjects: subjectRows,
    subjectById,
    rules: ruleRows,
    teachers: teacherRows,
    teacherById,
    assignments: assignmentRows,
    assignmentByKey,
    assignmentByTeacher,
    staleAssignments,
  };
}

function requiredPairs(snapshot: AssignmentSnapshot): RequiredPair[] {
  const ruleByKey = new Map(
    snapshot.rules.map((rule) => [
      `${rule.classLevelId}:${rule.subjectId}`,
      rule.weeklyPeriods,
    ]),
  );
  const pairs: RequiredPair[] = [];
  for (const section of snapshot.sections) {
    for (const subject of snapshot.subjects) {
      const weeklyPeriods = ruleByKey.get(`${section.classLevelId}:${subject.id}`);
      if (!weeklyPeriods || weeklyPeriods <= 0) continue;
      pairs.push({ section, subject, weeklyPeriods });
    }
  }
  return pairs;
}

function toTeachingAssignmentItem(
  assignment: SnapshotAssignment,
  snapshot: AssignmentSnapshot,
): TeachingAssignmentItem {
  const section = snapshot.sectionById.get(assignment.sectionId);
  const subject = snapshot.subjectById.get(assignment.subjectId);
  const teacher = snapshot.teacherById.get(assignment.teacherId);
  return {
    id: assignment.id,
    academicYear: snapshot.academicYear,
    sectionId: assignment.sectionId,
    sectionCode: section?.code ?? "Unknown",
    sectionName: section?.name ?? "?",
    className: section?.className ?? "Unknown class",
    classOrder: section?.classOrder ?? 0,
    stage: section?.stage ?? "primary",
    subjectId: assignment.subjectId,
    subjectName: subject?.name ?? "Unknown subject",
    subjectShortName: subject?.shortName ?? "?",
    subjectType: subject?.type ?? "main",
    subjectColor: subject?.color ?? "#6366f1",
    teacherId: assignment.teacherId,
    teacherName: teacher?.fullName ?? "Inactive teacher",
    employeeCode: teacher?.employeeCode ?? null,
    avatarUrl: teacher?.avatarUrl ?? null,
    weeklyPeriods: assignment.weeklyPeriods,
    source: assignment.source,
    updatedAt: assignment.updatedAt.toISOString(),
  };
}

function buildTeacherLoads(
  snapshot: AssignmentSnapshot,
  assignments: SnapshotAssignment[],
): AssignmentTeacherLoad[] {
  const byTeacher = new Map<string, SnapshotAssignment[]>();
  for (const assignment of assignments) {
    const list = byTeacher.get(assignment.teacherId) ?? [];
    list.push(assignment);
    byTeacher.set(assignment.teacherId, list);
  }

  return snapshot.teachers
    .map((teacher) => {
      const items = byTeacher.get(teacher.id) ?? [];
      let mainPeriods = 0;
      let extraPeriods = 0;
      const sectionIds = new Set<string>();
      const subjectIds = new Set<string>();
      for (const assignment of items) {
        const subject = snapshot.subjectById.get(assignment.subjectId);
        if (subject?.type === "main") mainPeriods += assignment.weeklyPeriods;
        else extraPeriods += assignment.weeklyPeriods;
        sectionIds.add(assignment.sectionId);
        subjectIds.add(assignment.subjectId);
      }
      const assignedPeriods = mainPeriods + extraPeriods;
      return {
        teacherId: teacher.id,
        fullName: teacher.fullName,
        email: teacher.email,
        employeeCode: teacher.employeeCode,
        avatarUrl: teacher.avatarUrl,
        mainSubjectId: teacher.mainSubjectId,
        mainSubjectName: teacher.mainSubjectId
          ? (snapshot.subjectById.get(teacher.mainSubjectId)?.name ?? null)
          : null,
        extraSubjectIds: teacher.extraSubjectIds,
        extraSubjectNames: teacher.extraSubjectIds
          .map((subjectId) => snapshot.subjectById.get(subjectId)?.name)
          .filter((name): name is string => Boolean(name)),
        preferredStages: teacher.preferredStages,
        assignedPeriods,
        mainPeriods,
        extraPeriods,
        freePeriods: Math.max(0, TEACHING_LOAD.weeklySlots - assignedPeriods),
        weeklyCapacity: TEACHING_LOAD.weeklySlots,
        maxPeriodsPerWeek: TEACHING_LOAD.maxPeriodsPerWeek,
        sectionCount: sectionIds.size,
        subjectCount: subjectIds.size,
        overCap: assignedPeriods > TEACHING_LOAD.maxPeriodsPerWeek,
        atCap: assignedPeriods === TEACHING_LOAD.maxPeriodsPerWeek,
      };
    })
    .sort(
      (a, b) =>
        b.assignedPeriods - a.assignedPeriods || a.fullName.localeCompare(b.fullName),
    );
}

function buildCoverage(
  snapshot: AssignmentSnapshot,
  assignments: SnapshotAssignment[],
): { coverage: AssignmentCoverage; gaps: AssignmentGap[]; loads: AssignmentTeacherLoad[] } {
  const pairs = requiredPairs(snapshot);
  const assignmentByKey = new Map(
    assignments.map((assignment) => [
      pairKey(assignment.sectionId, assignment.subjectId),
      assignment,
    ]),
  );

  const gaps: AssignmentGap[] = [];
  let mainRequired = 0;
  let mainCovered = 0;
  let extraRequired = 0;
  let extraCovered = 0;
  let periodsRequired = 0;
  let periodsCovered = 0;

  for (const pair of pairs) {
    periodsRequired += pair.weeklyPeriods;
    if (pair.subject.type === "main") mainRequired += 1;
    else extraRequired += 1;

    const assignment = assignmentByKey.get(pairKey(pair.section.id, pair.subject.id));
    if (assignment) {
      periodsCovered += pair.weeklyPeriods;
      if (pair.subject.type === "main") mainCovered += 1;
      else extraCovered += 1;
      continue;
    }

    gaps.push({
      sectionId: pair.section.id,
      sectionCode: pair.section.code,
      sectionName: pair.section.name,
      className: pair.section.className,
      classOrder: pair.section.classOrder,
      stage: pair.section.stage,
      subjectId: pair.subject.id,
      subjectName: pair.subject.name,
      subjectShortName: pair.subject.shortName,
      subjectType: pair.subject.type,
      subjectColor: pair.subject.color,
      weeklyPeriods: pair.weeklyPeriods,
    });
  }

  gaps.sort(
    (a, b) =>
      a.classOrder - b.classOrder ||
      a.sectionName.localeCompare(b.sectionName) ||
      a.subjectName.localeCompare(b.subjectName),
  );

  const loads = buildTeacherLoads(snapshot, assignments);
  const required = pairs.length;
  const covered = required - gaps.length;
  const teachersOverCap = loads.filter((teacher) => teacher.overCap).length;
  const teachersAtCap = loads.filter((teacher) => teacher.atCap).length;

  return {
    coverage: {
      required,
      covered,
      gaps: gaps.length,
      coverageRate: required === 0 ? 100 : Math.round((covered / required) * 1000) / 10,
      mainRequired,
      mainCovered,
      mainGaps: mainRequired - mainCovered,
      extraRequired,
      extraCovered,
      extraGaps: extraRequired - extraCovered,
      periodsRequired,
      periodsCovered,
      unassignedPeriods: periodsRequired - periodsCovered,
      teachersOverCap,
      teachersAtCap,
    },
    gaps,
    loads,
  };
}

function buildWarnings(
  snapshot: AssignmentSnapshot,
  assignments: SnapshotAssignment[],
  coverage: AssignmentCoverage,
): AssignmentWarning[] {
  const warnings: AssignmentWarning[] = [];

  if (coverage.gaps > 0) {
    warnings.push({
      code: "COVERAGE_GAP",
      severity: "danger",
      message: `${coverage.gaps} of ${coverage.required} section-subject pairs are not covered. ${coverage.unassignedPeriods} weekly periods are unassigned.`,
      count: coverage.gaps,
    });
  }

  const loads = buildTeacherLoads(snapshot, assignments);
  const overCap = loads.filter((teacher) => teacher.overCap);
  if (overCap.length > 0) {
    warnings.push({
      code: "TEACHER_LOAD_OVER_CAP",
      severity: "danger",
      message: `${overCap.length} teacher${overCap.length === 1 ? "" : "s"} exceed the ${TEACHING_LOAD.maxPeriodsPerWeek}-period weekly cap.`,
      count: overCap.length,
    });
  }

  const sectionTeacherCounts = new Map<string, number>();
  for (const assignment of assignments) {
    const key = `${assignment.sectionId}:${assignment.teacherId}`;
    sectionTeacherCounts.set(key, (sectionTeacherCounts.get(key) ?? 0) + 1);
  }
  const conflicts = [...sectionTeacherCounts.values()].filter((count) => count > 1).length;
  if (conflicts > 0) {
    warnings.push({
      code: "SECTION_TEACHER_CONFLICT",
      severity: "warning",
      message: `${conflicts} teacher-section pairing${conflicts === 1 ? "" : "s"} teach more than one subject in the same section.`,
      count: conflicts,
    });
  }

  if (snapshot.staleAssignments > 0) {
    warnings.push({
      code: "STALE_ASSIGNMENTS",
      severity: "warning",
      message: `${snapshot.staleAssignments} assignment${snapshot.staleAssignments === 1 ? "" : "s"} point to an inactive section, subject, or teacher and were ignored.`,
      count: snapshot.staleAssignments,
    });
  }

  return warnings;
}

function toWorkspace(snapshot: AssignmentSnapshot): AssignmentWorkspaceData {
  const items = snapshot.assignments
    .map((assignment) => toTeachingAssignmentItem(assignment, snapshot))
    .sort(sortAssignments);
  const { coverage, gaps, loads } = buildCoverage(snapshot, snapshot.assignments);

  return {
    academicYear: snapshot.academicYear,
    generatedAt: new Date().toISOString(),
    maxWeeklyPeriods: TEACHING_LOAD.maxPeriodsPerWeek,
    weeklySlots: TEACHING_LOAD.weeklySlots,
    sections: snapshot.sections,
    subjects: snapshot.subjects,
    assignments: items,
    teachers: loads,
    coverage,
    gaps,
    warnings: buildWarnings(snapshot, snapshot.assignments, coverage),
  };
}

export async function getAssignmentWorkspace(
  academicYear = getAcademicYear(),
): Promise<AssignmentWorkspaceData> {
  return toWorkspace(await loadSnapshot(academicYear));
}

export async function upsertAssignment(
  actorId: string,
  sectionId: string,
  subjectId: string,
  input: AssignmentUpsertInput,
): Promise<AssignmentUpsertResult> {
  const sectionObjectId = parseObjectId(sectionId, "section");
  const subjectObjectId = parseObjectId(subjectId, "subject");
  const actorObjectId = parseObjectId(actorId, "admin");

  const academicYear = getAcademicYear();
  const snapshot = await loadSnapshot(academicYear);
  const section = snapshot.sectionById.get(sectionId);
  const subject = snapshot.subjectById.get(subjectId);

  if (!section) throw AppError.notFound("Section not found.", "SECTION_NOT_FOUND");
  if (!subject) {
    throw AppError.notFound(
      "Subject not found or not assignable. Saturday specials are fixed by the timetable.",
      "SUBJECT_NOT_FOUND",
    );
  }

  const rule = snapshot.rules.find(
    (item) => item.classLevelId === section.classLevelId && item.subjectId === subjectId,
  );
  if (!rule || rule.weeklyPeriods <= 0) {
    throw AppError.badRequest(
      `${subject.name} has no weekly quota for ${section.className}. Update the curriculum first.`,
      "SUBJECT_NOT_OFFERED",
    );
  }

  const existing = snapshot.assignmentByKey.get(pairKey(sectionId, subjectId));

  if (!input.teacherId) {
    if (existing) await TeachingAssignment.deleteOne({ _id: existing.id });
    const fresh = await loadSnapshot(academicYear);
    const { coverage } = buildCoverage(fresh, fresh.assignments);
    return {
      removed: Boolean(existing),
      assignment: null,
      teacherLoad: null,
      coverage,
      warnings: buildWarnings(fresh, fresh.assignments, coverage),
      message: existing
        ? `Cleared ${subject.name} for ${section.className} ${section.name}.`
        : `No assignment was set for ${subject.name} in ${section.className} ${section.name}.`,
    };
  }

  const teacher = snapshot.teacherById.get(input.teacherId);
  if (!teacher) {
    throw AppError.notFound("Active teacher not found.", "TEACHER_NOT_FOUND");
  }

  const eligible =
    subject.type === "main"
      ? teacher.mainSubjectId === subjectId
      : teacher.extraSubjectIds.includes(subjectId);
  if (!eligible) {
    const requirement =
      subject.type === "main"
        ? `${subject.name} is not this teacher's main subject.`
        : `${teacher.fullName} is not marked eligible for ${subject.name}. Update the teacher profile first.`;
    throw AppError.conflict(requirement, "SUBJECT_NOT_ELIGIBLE");
  }

  const currentLoad = snapshot.assignmentByTeacher
    .get(teacher.id)
    ?.reduce((total, item) => total + item.weeklyPeriods, 0) ?? 0;
  const replacementCredit =
    existing && existing.teacherId === teacher.id ? existing.weeklyPeriods : 0;
  const projectedLoad = currentLoad - replacementCredit + rule.weeklyPeriods;
  if (projectedLoad > TEACHING_LOAD.maxPeriodsPerWeek) {
    throw AppError.conflict(
      `${teacher.fullName} would reach ${projectedLoad} weekly periods, above the ${TEACHING_LOAD.maxPeriodsPerWeek}-period cap. Choose another teacher or rebalance.`,
      "TEACHER_LOAD_CAP",
    );
  }

  await TeachingAssignment.findOneAndUpdate(
    { academicYear, sectionId: sectionObjectId, subjectId: subjectObjectId },
    {
      $set: {
        teacherId: new Types.ObjectId(teacher.id),
        weeklyPeriods: rule.weeklyPeriods,
        source: "manual",
        active: true,
        updatedBy: actorObjectId,
      },
      $setOnInsert: { createdBy: actorObjectId },
    },
    { upsert: true, new: true },
  );

  const fresh = await loadSnapshot(academicYear);
  const { coverage, loads } = buildCoverage(fresh, fresh.assignments);
  const refreshed = fresh.assignmentByKey.get(pairKey(sectionId, subjectId));

  return {
    removed: false,
    assignment: refreshed ? toTeachingAssignmentItem(refreshed, fresh) : null,
    teacherLoad: loads.find((item) => item.teacherId === teacher.id) ?? null,
    coverage,
    warnings: buildWarnings(fresh, fresh.assignments, coverage),
    message: `Assigned ${teacher.fullName} to ${subject.name} for ${section.className} ${section.name} (${rule.weeklyPeriods} periods/week).`,
  };
}

function proposalItems(
  snapshot: AssignmentSnapshot,
  proposed: Array<{
    sectionId: string;
    subjectId: string;
    teacherId: string;
    weeklyPeriods: number;
  }>,
): AutoAllocateProposalItem[] {
  const items: AutoAllocateProposalItem[] = [];
  for (const item of proposed) {
    const section = snapshot.sectionById.get(item.sectionId);
    const subject = snapshot.subjectById.get(item.subjectId);
    const teacher = snapshot.teacherById.get(item.teacherId);
    if (!section || !subject || !teacher) continue;
    const existing = snapshot.assignmentByKey.get(pairKey(item.sectionId, item.subjectId));
    const previous = existing ? snapshot.teacherById.get(existing.teacherId) : null;
    const action: AutoAllocateProposalItem["action"] = !existing
      ? "create"
      : existing.teacherId === item.teacherId
        ? "unchanged"
        : "update";
    items.push({
      sectionId: item.sectionId,
      sectionCode: section.code,
      sectionName: section.name,
      className: section.className,
      classOrder: section.classOrder,
      subjectId: item.subjectId,
      subjectName: subject.name,
      subjectShortName: subject.shortName,
      subjectType: subject.type,
      subjectColor: subject.color,
      teacherId: item.teacherId,
      teacherName: teacher.fullName,
      employeeCode: teacher.employeeCode,
      weeklyPeriods: item.weeklyPeriods,
      previousTeacherId: previous?.id ?? null,
      previousTeacherName: previous?.fullName ?? null,
      action,
    });
  }
  return items.sort(
    (a, b) =>
      a.classOrder - b.classOrder ||
      a.sectionName.localeCompare(b.sectionName) ||
      a.subjectName.localeCompare(b.subjectName),
  );
}

export async function autoAllocateAssignments(
  actorId: string,
  input: AutoAllocateAssignmentsInput,
  academicYear = getAcademicYear(),
): Promise<AutoAllocateAssignmentResult> {
  const snapshot = await loadSnapshot(academicYear);
  const actorObjectId = parseObjectId(actorId, "admin");

  const allocationSections: AllocationSection[] = snapshot.sections.map((section) => ({
    id: section.id,
    classLevelId: section.classLevelId,
    className: section.className,
    classOrder: section.classOrder,
    stage: section.stage,
    name: section.name,
    code: section.code,
  }));
  const allocationSubjects: AllocationSubject[] = snapshot.subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    type: subject.type,
    order: subject.order,
  }));
  const allocationTeachers: AllocationTeacher[] = snapshot.teachers.map((teacher) => ({
    id: teacher.id,
    fullName: teacher.fullName,
    employeeCode: teacher.employeeCode,
    mainSubjectId: teacher.mainSubjectId,
    extraSubjectIds: teacher.extraSubjectIds,
    preferredStages: teacher.preferredStages,
  }));
  const existing: AllocationExisting[] = snapshot.assignments.map((assignment) => ({
    sectionId: assignment.sectionId,
    subjectId: assignment.subjectId,
    teacherId: assignment.teacherId,
    weeklyPeriods: assignment.weeklyPeriods,
  }));

  const plan = planAssignments({
    sections: allocationSections,
    subjects: allocationSubjects,
    rules: snapshot.rules,
    teachers: allocationTeachers,
    existing,
    scope: input.scope,
    strategy: input.strategy,
    maxWeeklyPeriods: TEACHING_LOAD.maxPeriodsPerWeek,
  });

  const merged = new Map(snapshot.assignmentByKey);
  const now = new Date();
  for (const item of plan.proposed) {
    const key = pairKey(item.sectionId, item.subjectId);
    const current = merged.get(key);
    merged.set(key, {
      id: current?.id ?? `proposed:${key}`,
      sectionId: item.sectionId,
      subjectId: item.subjectId,
      teacherId: item.teacherId,
      weeklyPeriods: item.weeklyPeriods,
      source: "auto",
      updatedAt: now,
    });
  }

  if (input.apply && plan.proposed.length > 0) {
    await TeachingAssignment.bulkWrite(
      plan.proposed.map((item) => ({
        updateOne: {
          filter: {
            academicYear,
            sectionId: new Types.ObjectId(item.sectionId),
            subjectId: new Types.ObjectId(item.subjectId),
          },
          update: {
            $set: {
              teacherId: new Types.ObjectId(item.teacherId),
              weeklyPeriods: item.weeklyPeriods,
              source: "auto",
              active: true,
              updatedBy: actorObjectId,
            },
            $setOnInsert: { createdBy: actorObjectId },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }

  const finalSnapshot = input.apply ? await loadSnapshot(academicYear) : snapshot;
  const finalAssignments = input.apply
    ? finalSnapshot.assignments
    : [...merged.values()];
  const { coverage, loads } = buildCoverage(finalSnapshot, finalAssignments);

  const items = proposalItems(snapshot, plan.proposed);
  const counts = {
    proposed: plan.proposed.length,
    created: items.filter((item) => item.action === "create").length,
    updated: items.filter((item) => item.action === "update").length,
    unchanged: items.filter((item) => item.action === "unchanged").length,
    removed: 0,
  };

  const retainedWarnings = plan.warnings.filter(
    (warning) => warning.code === "EXTRA_FALLBACK" || warning.code === "RETAINED_ASSIGNMENT",
  );

  return {
    applied: Boolean(input.apply),
    scope: input.scope,
    strategy: input.strategy,
    academicYear,
    generatedAt: new Date().toISOString(),
    counts,
    assignments: items,
    coverage,
    loads,
    warnings: [...retainedWarnings, ...buildWarnings(finalSnapshot, finalAssignments, coverage)],
  };
}

function teacherSummary(
  assignment: SnapshotAssignment,
  snapshot: AssignmentSnapshot,
): TeacherAssignmentSummary | null {
  const section = snapshot.sectionById.get(assignment.sectionId);
  const subject = snapshot.subjectById.get(assignment.subjectId);
  if (!section || !subject) return null;
  return {
    id: assignment.id,
    sectionId: assignment.sectionId,
    sectionCode: section.code,
    sectionName: section.name,
    className: section.className,
    classOrder: section.classOrder,
    room: section.room,
    subjectId: assignment.subjectId,
    subjectName: subject.name,
    subjectShortName: subject.shortName,
    subjectColor: subject.color,
    subjectType: subject.type,
    weeklyPeriods: assignment.weeklyPeriods,
    source: assignment.source,
    updatedAt: assignment.updatedAt.toISOString(),
  };
}

export async function getTeacherAssignmentData(
  teacherId: string,
  academicYear = getAcademicYear(),
): Promise<TeacherAssignmentData> {
  const snapshot = await loadSnapshot(academicYear);
  const assignments = (snapshot.assignmentByTeacher.get(teacherId) ?? [])
    .map((assignment) => teacherSummary(assignment, snapshot))
    .filter((summary): summary is TeacherAssignmentSummary => Boolean(summary))
    .sort(
      (a, b) =>
        a.classOrder - b.classOrder ||
        a.sectionName.localeCompare(b.sectionName) ||
        a.subjectName.localeCompare(b.subjectName),
    );

  const loads = buildTeacherLoads(snapshot, snapshot.assignmentByTeacher.get(teacherId) ?? []);
  const teacherLoad = loads.find((item) => item.teacherId === teacherId);
  const weeklyLoad: TeacherWeeklyLoad = {
    assignedPeriods: teacherLoad?.assignedPeriods ?? 0,
    mainPeriods: teacherLoad?.mainPeriods ?? 0,
    extraPeriods: teacherLoad?.extraPeriods ?? 0,
    substitutionPeriods: 0,
    freePeriods: teacherLoad?.freePeriods ?? TEACHING_LOAD.weeklySlots,
    weeklyCapacity: TEACHING_LOAD.weeklySlots,
    maxPeriodsPerWeek: TEACHING_LOAD.maxPeriodsPerWeek,
    sectionCount: teacherLoad?.sectionCount ?? 0,
    subjectCount: teacherLoad?.subjectCount ?? 0,
  };

  const breakdown = new Map<string, TeacherSubjectBreakdown>();
  for (const assignment of assignments) {
    const current = breakdown.get(assignment.subjectId);
    if (current) {
      current.periods += assignment.weeklyPeriods;
      current.sectionCount += 1;
      continue;
    }
    breakdown.set(assignment.subjectId, {
      subjectId: assignment.subjectId,
      subjectName: assignment.subjectName,
      subjectShortName: assignment.subjectShortName,
      subjectColor: assignment.subjectColor,
      subjectType: assignment.subjectType,
      periods: assignment.weeklyPeriods,
      sectionCount: 1,
    });
  }

  return {
    academicYear,
    assignments,
    weeklyLoad,
    subjectBreakdown: [...breakdown.values()].sort((a, b) => b.periods - a.periods),
  };
}
