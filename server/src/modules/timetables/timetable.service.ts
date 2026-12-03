import { Types } from "mongoose";
import {
  TEACHING_LOAD,
  getAcademicYear,
  toDateKey,
  type TeacherTimetableData,
  type TimetableDetailData,
  type TimetableGenerateInput,
  type TimetableGenerateResult,
  type TimetableListItem,
  type TimetableListData,
  type TimetablePublishInput,
  type TimetablePublishResult,
  type TimetableSectionRef,
  type TimetableSlotItem,
  type TimetableSlotsData,
  type TimetableSlotUpdateInput,
  type TimetableSlotUpdateResult,
  type TimetableSubjectRef,
  type TimetableSummary,
  type TimetableTeacherRef,
  type TimetableTodayData,
  type TimetableValidationReport,
} from "@classpulse/shared";
import { ClassLevel } from "../../models/ClassLevel.js";
import { CurriculumRule } from "../../models/CurriculumRule.js";
import { Section } from "../../models/Section.js";
import { Subject } from "../../models/Subject.js";
import { TeacherProfile } from "../../models/TeacherProfile.js";
import { TeachingAssignment } from "../../models/TeachingAssignment.js";
import { Timetable, type TimetableDocument } from "../../models/Timetable.js";
import {
  TimetableSlot,
  type TimetableSlotShape,
} from "../../models/TimetableSlot.js";
import { User } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { createManyNotifications } from "../notifications/notification.service.js";
import {
  defaultGenerationSeed,
  generateSchedule,
  type SchedulingAssignment,
  type SchedulingRule,
  type SchedulingSection,
  type SchedulingSubject,
  type SchedulingTeacher,
} from "./generator.js";
import { validateTimetable, type ValidationSlot } from "./validation.js";

interface SchedulingSnapshot {
  academicYear: string;
  sections: SchedulingSection[];
  subjects: SchedulingSubject[];
  teachers: SchedulingTeacher[];
  assignments: SchedulingAssignment[];
  rules: SchedulingRule[];
  sectionById: Map<string, SchedulingSection>;
  subjectById: Map<string, SchedulingSubject>;
  teacherById: Map<string, SchedulingTeacher>;
}

interface SlotFilters {
  sectionId?: string;
  teacherId?: string;
  dayOfWeek?: number;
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

function summarize(validation: TimetableValidationReport): {
  hardConflicts: number;
  softWarnings: number;
  teacherLoadWarnings: number;
} {
  return {
    hardConflicts: validation.summary.hardConflicts,
    softWarnings: validation.summary.softWarnings,
    teacherLoadWarnings: validation.summary.teacherLoadWarnings,
  };
}

function conflictDetails(validation: TimetableValidationReport): Array<{
  field?: string;
  message: string;
}> {
  return validation.hardConflicts.slice(0, 12).map((conflict) => ({
    field: conflict.code,
    message: conflict.message,
  }));
}

const SNAPSHOT_TTL_MS = 60_000;
const snapshotCache = new Map<
  string,
  { at: number; promise: Promise<SchedulingSnapshot> }
>();

async function loadSchedulingSnapshot(
  academicYear: string,
  options: { fresh?: boolean } = {},
): Promise<SchedulingSnapshot> {
  const cached = snapshotCache.get(academicYear);
  if (!options.fresh && cached && Date.now() - cached.at < SNAPSHOT_TTL_MS) {
    return cached.promise;
  }

  const promise = buildSchedulingSnapshot(academicYear);
  snapshotCache.set(academicYear, { at: Date.now(), promise });
  try {
    return await promise;
  } catch (error) {
    snapshotCache.delete(academicYear);
    throw error;
  }
}

async function buildSchedulingSnapshot(academicYear: string): Promise<SchedulingSnapshot> {
  const [levels, sections, subjects, rules, users, assignments] = await Promise.all([
    ClassLevel.find().lean(),
    Section.find({ active: true }).lean(),
    Subject.find({ active: true }).lean(),
    CurriculumRule.find({ academicYear, active: true }).lean(),
    User.find({ role: "teacher", status: "active" }).select("fullName").lean(),
    TeachingAssignment.find({ academicYear, active: true }).lean(),
  ]);

  const profiles = await TeacherProfile.find({
    userId: { $in: users.map((user) => user._id) },
  }).lean();

  const levelById = new Map(levels.map((level) => [level._id.toString(), level]));
  const profileByUser = new Map(profiles.map((profile) => [profile.userId.toString(), profile]));

  const sectionRows: SchedulingSection[] = sections
    .map((section) => {
      const level = levelById.get(section.classLevelId.toString());
      return {
        id: section._id.toString(),
        classLevelId: section.classLevelId.toString(),
        className: level?.name ?? "Unknown class",
        classOrder: level?.order ?? 0,
        name: section.name,
        code: section.code,
        room: section.room,
      };
    })
    .sort(
      (a, b) =>
        a.classOrder - b.classOrder ||
        a.name.localeCompare(b.name) ||
        a.code.localeCompare(b.code),
    );

  const subjectRows: SchedulingSubject[] = subjects
    .map((subject) => ({
      id: subject._id.toString(),
      key: subject.key,
      name: subject.name,
      shortName: subject.shortName,
      code: subject.code,
      type: subject.type,
      color: subject.color,
      order: subject.order,
    }))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

  const teacherRows: SchedulingTeacher[] = users
    .map((user) => {
      const profile = profileByUser.get(user._id.toString());
      return {
        id: user._id.toString(),
        fullName: user.fullName,
        employeeCode: profile?.employeeCode ?? null,
        mainSubjectId: profile?.mainSubjectId?.toString() ?? null,
        extraSubjectIds: (profile?.extraSubjectIds ?? []).map((subjectId) =>
          subjectId.toString(),
        ),
      };
    })
    .sort(
      (a, b) =>
        (a.employeeCode ?? "").localeCompare(b.employeeCode ?? "") ||
        a.fullName.localeCompare(b.fullName),
    );

  const sectionById = new Map(sectionRows.map((section) => [section.id, section]));
  const subjectById = new Map(subjectRows.map((subject) => [subject.id, subject]));
  const teacherById = new Map(teacherRows.map((teacher) => [teacher.id, teacher]));

  const assignmentRows: SchedulingAssignment[] = assignments
    .map((assignment) => {
      const sectionId = assignment.sectionId.toString();
      const subjectId = assignment.subjectId.toString();
      const teacherId = assignment.teacherId.toString();
      if (
        !sectionById.has(sectionId) ||
        !subjectById.has(subjectId) ||
        !teacherById.has(teacherId)
      ) {
        return null;
      }
      return {
        sectionId,
        subjectId,
        teacherId,
        weeklyPeriods: assignment.weeklyPeriods,
      } satisfies SchedulingAssignment;
    })
    .filter((assignment): assignment is SchedulingAssignment => Boolean(assignment));

  const ruleRows: SchedulingRule[] = rules
    .filter((rule) => subjectById.has(rule.subjectId.toString()))
    .map((rule) => ({
      classLevelId: rule.classLevelId.toString(),
      subjectId: rule.subjectId.toString(),
      weeklyPeriods: rule.weeklyPeriods,
      maxPerDay: rule.maxPerDay,
      firstPeriodEligible: rule.firstPeriodEligible,
      fixedDayOfWeek: rule.fixedDayOfWeek,
      fixedPeriods: rule.fixedPeriods,
    }));

  return {
    academicYear,
    sections: sectionRows,
    subjects: subjectRows,
    teachers: teacherRows,
    assignments: assignmentRows,
    rules: ruleRows,
    sectionById,
    subjectById,
    teacherById,
  };
}

function assertReadyToGenerate(snapshot: SchedulingSnapshot): void {
  if (snapshot.sections.length === 0) {
    throw AppError.conflict(
      "No active sections are available to schedule.",
      "NO_TEACHING_ASSIGNMENTS",
    );
  }
  if (snapshot.teachers.length === 0) {
    throw AppError.conflict(
      "No active teachers are available to schedule.",
      "NO_TEACHING_ASSIGNMENTS",
    );
  }

  const assignmentByKey = new Map(
    snapshot.assignments.map((assignment) => [
      pairKey(assignment.sectionId, assignment.subjectId),
      assignment,
    ]),
  );
  const missing: string[] = [];
  let requiredPairs = 0;
  for (const section of snapshot.sections) {
    for (const subject of snapshot.subjects) {
      if (subject.type === "special") continue;
      const rule = snapshot.rules.find(
        (item) => item.classLevelId === section.classLevelId && item.subjectId === subject.id,
      );
      if (!rule || rule.weeklyPeriods <= 0) continue;
      requiredPairs += 1;
      if (!assignmentByKey.has(pairKey(section.id, subject.id))) {
        missing.push(`${section.className} ${section.name} - ${subject.name}`);
      }
    }
  }
  if (requiredPairs === 0) {
    throw AppError.conflict(
      "No curriculum rules are configured for this academic year.",
      "NO_TEACHING_ASSIGNMENTS",
    );
  }
  if (missing.length > 0) {
    throw new AppError(
      409,
      "ASSIGNMENTS_INCOMPLETE",
      `${missing.length} section-subject pair${missing.length === 1 ? " is" : "s are"} missing a teacher. Complete the assignment coverage before generating a timetable.`,
      missing.slice(0, 12).map((message) => ({ message })),
    );
  }

  const periodsBySection = new Map<string, number>();
  const periodsByTeacher = new Map<string, number>();
  for (const assignment of snapshot.assignments) {
    periodsBySection.set(
      assignment.sectionId,
      (periodsBySection.get(assignment.sectionId) ?? 0) + assignment.weeklyPeriods,
    );
    periodsByTeacher.set(
      assignment.teacherId,
      (periodsByTeacher.get(assignment.teacherId) ?? 0) + assignment.weeklyPeriods,
    );
  }

  const expectedSectionPeriods = 5 * 8 + 5;
  const badSections = snapshot.sections.filter(
    (section) => (periodsBySection.get(section.id) ?? 0) !== expectedSectionPeriods,
  );
  if (badSections.length > 0) {
    throw new AppError(
      409,
      "SECTION_QUOTA_NOT_BALANCED",
      `${badSections.length} section${badSections.length === 1 ? " does" : "s do"} not total ${expectedSectionPeriods} weekly teaching periods. Check curriculum rules and assignments.`,
      badSections.slice(0, 12).map((section) => ({
        field: section.code,
        message: `${section.className} ${section.name} has ${periodsBySection.get(section.id) ?? 0} periods.`,
      })),
    );
  }

  const unbalanced = snapshot.teachers
    .map((teacher) => ({
      teacher,
      periods: periodsByTeacher.get(teacher.id) ?? 0,
    }))
    .filter((item) => item.periods !== TEACHING_LOAD.targetPeriodsPerWeek);
  if (unbalanced.length > 0) {
    throw new AppError(
      409,
      "TEACHER_LOAD_NOT_BALANCED",
      `${unbalanced.length} teacher${unbalanced.length === 1 ? " is" : "s are"} not at exactly ${TEACHING_LOAD.targetPeriodsPerWeek} periods/week. Rebalance assignments before generating.`,
      unbalanced.slice(0, 12).map((item) => ({
        field: item.teacher.employeeCode ?? item.teacher.fullName,
        message: `${item.teacher.fullName} has ${item.periods} periods.`,
      })),
    );
  }
}

function toSectionRefs(snapshot: SchedulingSnapshot): TimetableSectionRef[] {
  return snapshot.sections.map((section) => ({
    id: section.id,
    classLevelId: section.classLevelId,
    className: section.className,
    classOrder: section.classOrder,
    name: section.name,
    code: section.code,
    room: section.room,
  }));
}

function toSubjectRefs(snapshot: SchedulingSnapshot): TimetableSubjectRef[] {
  return snapshot.subjects.map((subject) => ({
    id: subject.id,
    key: subject.key,
    name: subject.name,
    shortName: subject.shortName,
    code: subject.code,
    type: subject.type,
    color: subject.color,
    order: subject.order,
  }));
}

function toTeacherRefs(snapshot: SchedulingSnapshot): TimetableTeacherRef[] {
  return snapshot.teachers.map((teacher) => ({
    id: teacher.id,
    fullName: teacher.fullName,
    employeeCode: teacher.employeeCode,
    mainSubjectId: teacher.mainSubjectId,
    extraSubjectIds: teacher.extraSubjectIds,
  }));
}

function toSlotItem(
  slot: TimetableSlotShape & { _id: Types.ObjectId },
  snapshot: SchedulingSnapshot,
): TimetableSlotItem {
  const section = snapshot.sectionById.get(slot.sectionId.toString());
  const subject = snapshot.subjectById.get(slot.subjectId.toString());
  const teacher = slot.teacherId ? snapshot.teacherById.get(slot.teacherId.toString()) : null;

  return {
    id: slot._id.toString(),
    timetableId: slot.timetableId.toString(),
    sectionId: slot.sectionId.toString(),
    sectionCode: section?.code ?? "Unknown",
    sectionName: section?.name ?? "?",
    className: section?.className ?? "Unknown class",
    classOrder: section?.classOrder ?? 0,
    dayOfWeek: slot.dayOfWeek,
    periodNo: slot.periodNo,
    subjectId: slot.subjectId.toString(),
    subjectName: subject?.name ?? "Unknown subject",
    subjectShortName: subject?.shortName ?? "?",
    subjectColor: subject?.color ?? "#6366f1",
    subjectType: subject?.type ?? "main",
    teacherId: slot.teacherId?.toString() ?? null,
    teacherName: teacher?.fullName ?? null,
    teacherEmployeeCode: teacher?.employeeCode ?? null,
    room: slot.room,
    slotType: slot.slotType,
    label: slot.label,
    isFixed: slot.isFixed,
    updatedAt: slot.updatedAt.toISOString(),
  };
}

function sortSlotItems(a: TimetableSlotItem, b: TimetableSlotItem): number {
  return (
    a.dayOfWeek - b.dayOfWeek ||
    a.periodNo - b.periodNo ||
    a.classOrder - b.classOrder ||
    a.sectionName.localeCompare(b.sectionName) ||
    a.subjectName.localeCompare(b.subjectName)
  );
}

async function userNames(ids: Array<string | null>): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map();
  const users = await User.find({ _id: { $in: unique } })
    .select("fullName")
    .lean();
  return new Map(users.map((user) => [user._id.toString(), user.fullName]));
}

function toSummary(
  timetable: TimetableDocument,
  names: Map<string, string>,
): TimetableSummary {
  const createdById = timetable.createdBy?.toString() ?? null;
  const publishedById = timetable.publishedBy?.toString() ?? null;
  return {
    id: timetable._id.toString(),
    academicYear: timetable.academicYear,
    version: timetable.version,
    status: timetable.status,
    effectiveFrom: timetable.effectiveFrom,
    name: timetable.name,
    notes: timetable.notes,
    createdBy: createdById,
    createdByName: createdById ? (names.get(createdById) ?? null) : null,
    publishedBy: publishedById,
    publishedByName: publishedById ? (names.get(publishedById) ?? null) : null,
    publishedAt: timetable.publishedAt?.toISOString() ?? null,
    validationSummary: timetable.validationSummary
      ? {
          hardConflicts: timetable.validationSummary.hardConflicts,
          softWarnings: timetable.validationSummary.softWarnings,
          teacherLoadWarnings: timetable.validationSummary.teacherLoadWarnings,
        }
      : null,
    generationMeta: timetable.generationMeta
      ? {
          seed: timetable.generationMeta.seed,
          durationMs: timetable.generationMeta.durationMs,
          attempts: timetable.generationMeta.attempts,
        }
      : null,
    createdAt: timetable.createdAt.toISOString(),
    updatedAt: timetable.updatedAt.toISOString(),
  };
}

async function validateSlots(
  snapshot: SchedulingSnapshot,
  slots: ValidationSlot[],
): Promise<TimetableValidationReport> {
  return validateTimetable({
    sections: snapshot.sections,
    subjects: snapshot.subjects,
    teachers: snapshot.teachers,
    assignments: snapshot.assignments,
    rules: snapshot.rules,
    slots,
    weeklyCap: TEACHING_LOAD.maxPeriodsPerWeek,
  });
}

const validationCache = new Map<string, Promise<TimetableValidationReport>>();
const VALIDATION_CACHE_LIMIT = 12;

function invalidateValidationCache(timetableId: string): void {
  validationCache.delete(timetableId);
}

async function validateStoredTimetableWithSlots(
  timetable: TimetableDocument,
  snapshot: SchedulingSnapshot,
): Promise<TimetableValidationReport> {
  const slots = await TimetableSlot.find({ timetableId: timetable._id }).lean();
  return validateSlots(
    snapshot,
    slots.map((slot) => ({
      sectionId: slot.sectionId.toString(),
      dayOfWeek: slot.dayOfWeek,
      periodNo: slot.periodNo,
      subjectId: slot.subjectId.toString(),
      teacherId: slot.teacherId?.toString() ?? null,
      room: slot.room,
      slotType: slot.slotType,
      label: slot.label,
      isFixed: slot.isFixed,
    })),
  );
}

async function validateStoredTimetable(
  timetable: TimetableDocument,
  snapshot: SchedulingSnapshot,
): Promise<TimetableValidationReport> {
  const cacheKey = timetable._id.toString();
  const cached = validationCache.get(cacheKey);
  if (cached) return cached;

  const pending = validateStoredTimetableWithSlots(timetable, snapshot);
  validationCache.set(cacheKey, pending);
  while (validationCache.size > VALIDATION_CACHE_LIMIT) {
    const oldest = validationCache.keys().next().value;
    if (oldest === undefined) break;
    validationCache.delete(oldest);
  }

  try {
    return await pending;
  } catch (error) {
    validationCache.delete(cacheKey);
    throw error;
  }
}

async function saveValidationSummary(
  timetableId: Types.ObjectId,
  validation: TimetableValidationReport,
): Promise<void> {
  await Timetable.updateOne(
    { _id: timetableId },
    { $set: { validationSummary: summarize(validation) } },
  );
}

export async function listTimetables(
  academicYear = getAcademicYear(),
): Promise<TimetableListData> {
  const timetables = await Timetable.find({ academicYear }).sort({ version: -1 });
  const ids = timetables.map((timetable) => timetable._id);
  const counts = await TimetableSlot.aggregate<{
    _id: Types.ObjectId;
    slotCount: number;
    sectionIds: Types.ObjectId[];
  }>([
    { $match: { timetableId: { $in: ids } } },
    {
      $group: {
        _id: "$timetableId",
        slotCount: { $sum: 1 },
        sectionIds: { $addToSet: "$sectionId" },
      },
    },
  ]);
  const countById = new Map(
    counts.map((count) => [
      count._id.toString(),
      { slotCount: count.slotCount, sectionCount: count.sectionIds.length },
    ]),
  );
  const names = await userNames(
    timetables.flatMap((timetable) => [
      timetable.createdBy?.toString() ?? null,
      timetable.publishedBy?.toString() ?? null,
    ]),
  );

  const items: TimetableListItem[] = timetables.map((timetable) => {
    const count = countById.get(timetable._id.toString());
    return {
      ...toSummary(timetable, names),
      slotCount: count?.slotCount ?? 0,
      sectionCount: count?.sectionCount ?? 0,
    };
  });

  return {
    academicYear,
    publishedId: items.find((item) => item.status === "published")?.id ?? null,
    draftId: items.find((item) => item.status === "draft")?.id ?? null,
    items,
  };
}

export async function generateTimetableDraft(
  actorId: string,
  input: TimetableGenerateInput,
): Promise<TimetableGenerateResult> {
  const academicYear = input.academicYear ?? getAcademicYear();
  const actorObjectId = parseObjectId(actorId, "admin");
  const snapshot = await loadSchedulingSnapshot(academicYear, { fresh: true });
  assertReadyToGenerate(snapshot);

  let replaceDraft: TimetableDocument | null = null;
  if (input.replaceDraftId) {
    replaceDraft = await Timetable.findOne({
      _id: parseObjectId(input.replaceDraftId, "draft"),
      academicYear,
    });
    if (!replaceDraft) {
      throw AppError.notFound("Draft timetable not found.", "TIMETABLE_NOT_FOUND");
    }
    if (replaceDraft.status !== "draft") {
      throw AppError.conflict(
        "Only a draft timetable can be replaced. Published timetables are immutable.",
        "ALREADY_PUBLISHED",
      );
    }
  } else {
    replaceDraft = await Timetable.findOne({ academicYear, status: "draft" }).sort({
      version: -1,
    });
  }

  const seed = input.seed ?? defaultGenerationSeed();
  const generated = generateSchedule({
    sections: snapshot.sections,
    subjects: snapshot.subjects,
    teachers: snapshot.teachers,
    assignments: snapshot.assignments,
    rules: snapshot.rules,
    seed,
  });

  const validation = await validateSlots(snapshot, generated.slots);
  if (!validation.publishable) {
    throw new AppError(
      409,
      "TIMETABLE_GENERATION_FAILED",
      `Generation finished with ${validation.summary.hardConflicts} hard conflicts. Nothing was saved. Try another seed.`,
      conflictDetails(validation),
    );
  }

  const latest = await Timetable.findOne({ academicYear })
    .sort({ version: -1 })
    .select("version")
    .lean();
  const version = (latest?.version ?? 0) + 1;
  const name = input.name?.trim() || `Timetable v${version}`;

  const timetable = await Timetable.create({
    academicYear,
    version,
    status: "draft",
    effectiveFrom: input.effectiveFrom,
    name,
    notes: "",
    createdBy: actorObjectId,
    publishedBy: null,
    publishedAt: null,
    validationSummary: summarize(validation),
    generationMeta: {
      seed: generated.seed,
      durationMs: generated.durationMs,
      attempts: generated.attempts,
    },
  });

  try {
    await TimetableSlot.insertMany(
      generated.slots.map((slot) => ({
        timetableId: timetable._id,
        academicYear,
        sectionId: new Types.ObjectId(slot.sectionId),
        classLevelId: new Types.ObjectId(slot.classLevelId),
        dayOfWeek: slot.dayOfWeek,
        periodNo: slot.periodNo,
        subjectId: new Types.ObjectId(slot.subjectId),
        teacherId: slot.teacherId ? new Types.ObjectId(slot.teacherId) : null,
        room: slot.room,
        slotType: slot.slotType,
        label: slot.label,
        isFixed: slot.isFixed,
      })),
      { ordered: false },
    );
  } catch (error) {
    await TimetableSlot.deleteMany({ timetableId: timetable._id });
    await Timetable.deleteOne({ _id: timetable._id });
    throw error;
  }

  if (replaceDraft && !replaceDraft._id.equals(timetable._id)) {
    await TimetableSlot.deleteMany({ timetableId: replaceDraft._id });
    await Timetable.deleteOne({ _id: replaceDraft._id });
    invalidateValidationCache(replaceDraft._id.toString());
  }

  const names = await userNames([actorObjectId.toString()]);
  return {
    timetable: toSummary(timetable, names),
    validation,
    counts: {
      slots: generated.slots.length,
      sections: snapshot.sections.length,
      teachers: snapshot.teachers.length,
      durationMs: generated.durationMs,
      attempts: generated.attempts,
      seed: generated.seed,
    },
  };
}

export async function getTimetableDetailById(id: string): Promise<TimetableDetailData> {
  const timetable = await Timetable.findById(parseObjectId(id, "timetable"));
  if (!timetable) throw AppError.notFound("Timetable not found.", "TIMETABLE_NOT_FOUND");

  const [snapshot, names] = await Promise.all([
    loadSchedulingSnapshot(timetable.academicYear),
    userNames([
      timetable.createdBy?.toString() ?? null,
      timetable.publishedBy?.toString() ?? null,
    ]),
  ]);
  const validation = await validateStoredTimetable(timetable, snapshot);

  return {
    timetable: toSummary(timetable, names),
    validation,
    sections: toSectionRefs(snapshot),
    subjects: toSubjectRefs(snapshot),
    teachers: toTeacherRefs(snapshot),
  };
}

export async function getTimetableValidationById(
  id: string,
): Promise<TimetableValidationReport> {
  const timetable = await Timetable.findById(parseObjectId(id, "timetable"));
  if (!timetable) throw AppError.notFound("Timetable not found.", "TIMETABLE_NOT_FOUND");
  const snapshot = await loadSchedulingSnapshot(timetable.academicYear);
  return validateStoredTimetable(timetable, snapshot);
}

export async function getTimetableSlots(
  id: string,
  filters: SlotFilters = {},
): Promise<TimetableSlotsData> {
  const timetable = await Timetable.findById(parseObjectId(id, "timetable"));
  if (!timetable) throw AppError.notFound("Timetable not found.", "TIMETABLE_NOT_FOUND");

  const query: Record<string, unknown> = { timetableId: timetable._id };
  if (filters.sectionId) {
    query.sectionId = parseObjectId(filters.sectionId, "section");
  }
  if (filters.teacherId) {
    query.teacherId = parseObjectId(filters.teacherId, "teacher");
  }
  if (filters.dayOfWeek) {
    query.dayOfWeek = filters.dayOfWeek;
  }

  const snapshot = await loadSchedulingSnapshot(timetable.academicYear);
  const slots = await TimetableSlot.find(query).lean();
  const names = await userNames([
    timetable.createdBy?.toString() ?? null,
    timetable.publishedBy?.toString() ?? null,
  ]);

  return {
    timetable: toSummary(timetable, names),
    slots: slots.map((slot) => toSlotItem(slot, snapshot)).sort(sortSlotItems),
    sections: toSectionRefs(snapshot),
    subjects: toSubjectRefs(snapshot),
  };
}

export async function publishTimetable(
  actorId: string,
  id: string,
  input: TimetablePublishInput,
): Promise<TimetablePublishResult> {
  const timetable = await Timetable.findById(parseObjectId(id, "timetable"));
  if (!timetable) throw AppError.notFound("Timetable not found.", "TIMETABLE_NOT_FOUND");
  if (timetable.status === "published") {
    throw AppError.conflict(
      "This timetable is already published.",
      "ALREADY_PUBLISHED",
    );
  }
  if (timetable.status === "archived") {
    throw AppError.conflict(
      "Archived timetables cannot be published again. Generate a new draft.",
      "PUBLISH_CONFLICT",
    );
  }

  const snapshot = await loadSchedulingSnapshot(timetable.academicYear, { fresh: true });
  const validation = await validateStoredTimetable(timetable, snapshot);
  if (!validation.publishable) {
    throw new AppError(
      409,
      "TIMETABLE_NOT_PUBLISHABLE",
      `This draft still has ${validation.summary.hardConflicts} hard conflict${validation.summary.hardConflicts === 1 ? "" : "s"}. Fix them before publishing.`,
      conflictDetails(validation),
    );
  }
  if (validation.summary.softWarnings > 0 && !input.confirmSoftWarnings) {
    throw new AppError(
      409,
      "PUBLISH_CONFIRM_REQUIRED",
      `This draft has ${validation.summary.softWarnings} soft warning${validation.summary.softWarnings === 1 ? "" : "s"}. Confirm to publish anyway.`,
    );
  }

  const actorObjectId = parseObjectId(actorId, "admin");
  const previous = await Timetable.findOneAndUpdate(
    {
      academicYear: timetable.academicYear,
      status: "published",
      _id: { $ne: timetable._id },
    },
    { $set: { status: "archived" } },
    { returnDocument: "after" },
  );

  timetable.set({
    status: "published",
    publishedBy: actorObjectId,
    publishedAt: new Date(),
    effectiveFrom: input.effectiveFrom ?? timetable.effectiveFrom,
    validationSummary: summarize(validation),
  });
  await timetable.save();

  const names = await userNames([
    timetable.createdBy?.toString() ?? null,
    timetable.publishedBy?.toString() ?? null,
  ]);

  const teachers = await User.find({ role: "teacher", status: "active" }).select("_id").lean();
  await createManyNotifications(
    teachers.map((teacher) => teacher._id),
    {
      type: "timetable_published",
      title: `Timetable v${timetable.version} published`,
      body: `The timetable effective ${timetable.effectiveFrom} is now live. Check your weekly schedule.`,
      data: { link: "/teacher/timetable", version: timetable.version },
    },
  );

  return {
    timetable: toSummary(timetable, names),
    archivedTimetableId: previous?._id.toString() ?? null,
    validation,
  };
}

interface TeacherSlotCheck {
  teacherId: Types.ObjectId | null;
  dayOfWeek: number;
  periodNo: number;
}

async function assertTeachersFree(
  timetableId: Types.ObjectId,
  checks: TeacherSlotCheck[],
  excludeIds: Types.ObjectId[],
): Promise<void> {
  for (const check of checks) {
    if (!check.teacherId) continue;
    const conflict = await TimetableSlot.findOne({
      timetableId,
      teacherId: check.teacherId,
      dayOfWeek: check.dayOfWeek,
      periodNo: check.periodNo,
      _id: { $nin: excludeIds },
    }).lean();
    if (!conflict) continue;
    const teacher = await User.findById(check.teacherId).select("fullName").lean();
    throw AppError.conflict(
      `${teacher?.fullName ?? "This teacher"} already teaches another section on day ${check.dayOfWeek}, period ${check.periodNo}.`,
      "TEACHER_DOUBLE_BOOKED",
    );
  }
}

export async function updateTimetableSlot(
  id: string,
  slotId: string,
  input: TimetableSlotUpdateInput,
): Promise<TimetableSlotUpdateResult> {
  const timetable = await Timetable.findById(parseObjectId(id, "timetable"));
  if (!timetable) throw AppError.notFound("Timetable not found.", "TIMETABLE_NOT_FOUND");
  if (timetable.status !== "draft") {
    throw AppError.conflict(
      "Published and archived timetables are immutable. Generate a new draft to make changes.",
      "PUBLISHED_IMMUTABLE",
    );
  }

  const slot = await TimetableSlot.findOne({
    _id: parseObjectId(slotId, "slot"),
    timetableId: timetable._id,
  });
  if (!slot) throw AppError.notFound("Timetable slot not found.", "SLOT_NOT_FOUND");
  if (slot.isFixed) {
    throw AppError.conflict(
      "Fixed Saturday slots cannot be edited.",
      "FIXED_SLOT_MODIFIED",
    );
  }

  if (input.swapWithSlotId) {
    const other = await TimetableSlot.findOne({
      _id: parseObjectId(input.swapWithSlotId, "swap slot"),
      timetableId: timetable._id,
    });
    if (!other) throw AppError.notFound("The other slot was not found.", "SLOT_NOT_FOUND");
    if (other._id.equals(slot._id)) {
      throw AppError.badRequest("Choose a different slot to swap with.", "INVALID_SWAP");
    }
    if (!other.sectionId.equals(slot.sectionId)) {
      throw AppError.badRequest(
        "Slots can only be swapped within the same section.",
        "INVALID_SWAP",
      );
    }
    if (other.isFixed) {
      throw AppError.conflict("The other slot is fixed and cannot be swapped.", "FIXED_SLOT_MODIFIED");
    }

    const first = {
      subjectId: slot.subjectId,
      teacherId: slot.teacherId,
      slotType: slot.slotType,
      label: slot.label,
    };
    const second = {
      subjectId: other.subjectId,
      teacherId: other.teacherId,
      slotType: other.slotType,
      label: other.label,
    };

    // A swap moves both teachers at once. Check the target cells first, then
    // clear both teacher fields so the unique teacher/period index never sees
    // an intermediate state where the same teacher occupies two slots.
    await assertTeachersFree(
      timetable._id,
      [
        {
          teacherId: slot.teacherId,
          dayOfWeek: other.dayOfWeek,
          periodNo: other.periodNo,
        },
        {
          teacherId: other.teacherId,
          dayOfWeek: slot.dayOfWeek,
          periodNo: slot.periodNo,
        },
      ],
      [slot._id, other._id],
    );
    await TimetableSlot.updateMany(
      { _id: { $in: [slot._id, other._id] } },
      { $set: { teacherId: null } },
    );
    await TimetableSlot.updateOne({ _id: slot._id }, { $set: second });
    await TimetableSlot.updateOne({ _id: other._id }, { $set: first });
  } else {
    const update: Record<string, unknown> = {};
    let subjectType = slot.slotType;
    if (input.subjectId) {
      const subject = await Subject.findOne({
        _id: parseObjectId(input.subjectId, "subject"),
        active: true,
      }).lean();
      if (!subject) throw AppError.notFound("Subject not found.", "SUBJECT_NOT_FOUND");
      update.subjectId = subject._id;
      subjectType = subject.type;
      update.slotType = subject.type;
      update.label = subject.type === "special" ? subject.name : "";
    }
    if (input.teacherId !== undefined) {
      if (input.teacherId === null) {
        update.teacherId = null;
      } else {
        const teacher = await User.findOne({
          _id: parseObjectId(input.teacherId, "teacher"),
          role: "teacher",
          status: "active",
        }).lean();
        if (!teacher) throw AppError.notFound("Active teacher not found.", "TEACHER_NOT_FOUND");
        update.teacherId = teacher._id;
      }
    }
    if (input.room !== undefined) update.room = input.room;
    if (input.label !== undefined) update.label = input.label;
    if (input.subjectId && input.label === undefined && subjectType !== "special") {
      update.label = "";
    }
    if (Object.keys(update).length === 0) {
      throw AppError.badRequest("Change at least one slot field.", "EMPTY_UPDATE");
    }
    if (update.teacherId instanceof Types.ObjectId) {
      await assertTeachersFree(
        timetable._id,
        [
          {
            teacherId: update.teacherId,
            dayOfWeek: slot.dayOfWeek,
            periodNo: slot.periodNo,
          },
        ],
        [slot._id],
      );
    }
    await TimetableSlot.updateOne({ _id: slot._id }, { $set: update });
  }

  const refreshed = await TimetableSlot.findById(slot._id);
  if (!refreshed) throw AppError.notFound("Timetable slot not found.", "SLOT_NOT_FOUND");

  invalidateValidationCache(timetable._id.toString());
  const snapshot = await loadSchedulingSnapshot(timetable.academicYear, { fresh: true });
  const validation = await validateStoredTimetable(timetable, snapshot);
  await saveValidationSummary(timetable._id, validation);

  return {
    slot: toSlotItem(refreshed, snapshot),
    validation,
  };
}

export async function deleteDraftTimetable(id: string): Promise<{ id: string; deleted: boolean }> {
  const timetable = await Timetable.findById(parseObjectId(id, "timetable"));
  if (!timetable) throw AppError.notFound("Timetable not found.", "TIMETABLE_NOT_FOUND");
  if (timetable.status !== "draft") {
    throw AppError.conflict(
      "Only draft timetables can be deleted. Published versions are kept for history.",
      "PUBLISH_CONFLICT",
    );
  }
  await TimetableSlot.deleteMany({ timetableId: timetable._id });
  await Timetable.deleteOne({ _id: timetable._id });
  invalidateValidationCache(timetable._id.toString());
  return { id: timetable._id.toString(), deleted: true };
}

async function findPublishedTimetable(academicYear: string): Promise<TimetableDocument> {
  const timetable = await Timetable.findOne({ academicYear, status: "published" });
  if (!timetable) {
    throw AppError.notFound(
      "No timetable has been published for this academic year yet.",
      "TIMETABLE_NOT_PUBLISHED",
    );
  }
  return timetable;
}

async function publishedSlotsData(
  timetable: TimetableDocument,
  filters: SlotFilters = {},
): Promise<TimetableSlotsData> {
  const snapshot = await loadSchedulingSnapshot(timetable.academicYear);
  const query: Record<string, unknown> = { timetableId: timetable._id };
  if (filters.sectionId) query.sectionId = parseObjectId(filters.sectionId, "section");
  if (filters.teacherId) query.teacherId = parseObjectId(filters.teacherId, "teacher");
  if (filters.dayOfWeek) query.dayOfWeek = filters.dayOfWeek;

  const slots = await TimetableSlot.find(query).lean();
  const names = await userNames([
    timetable.createdBy?.toString() ?? null,
    timetable.publishedBy?.toString() ?? null,
  ]);

  return {
    timetable: toSummary(timetable, names),
    slots: slots.map((slot) => toSlotItem(slot, snapshot)).sort(sortSlotItems),
    sections: toSectionRefs(snapshot),
    subjects: toSubjectRefs(snapshot),
  };
}

export async function getTeacherTimetableData(
  teacherId: string,
  academicYear = getAcademicYear(),
): Promise<TeacherTimetableData> {
  const timetable = await findPublishedTimetable(academicYear);
  const data = await publishedSlotsData(timetable, { teacherId });
  const sectionIds = new Set(data.slots.map((slot) => slot.sectionId));
  const subjectIds = new Set(data.slots.map((slot) => slot.subjectId));
  return {
    timetable: data.timetable,
    slots: data.slots,
    sections: data.sections.filter((section) => sectionIds.has(section.id)),
    subjects: data.subjects.filter((subject) => subjectIds.has(subject.id)),
  };
}

function schoolDayOfWeek(date = new Date()): number | null {
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
  }).format(date);
  const map: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[label] ?? null;
}

export async function getTeacherTodayData(
  teacherId: string,
  academicYear = getAcademicYear(),
): Promise<TimetableTodayData> {
  const timetable = await Timetable.findOne({ academicYear, status: "published" });
  const dayOfWeek = schoolDayOfWeek();
  if (!timetable) {
    return { timetable: null, dateKey: toDateKey(), dayOfWeek, slots: [] };
  }

  const names = await userNames([
    timetable.createdBy?.toString() ?? null,
    timetable.publishedBy?.toString() ?? null,
  ]);
  const summary = toSummary(timetable, names);
  if (!dayOfWeek) {
    return { timetable: summary, dateKey: toDateKey(), dayOfWeek, slots: [] };
  }

  const data = await publishedSlotsData(timetable, { teacherId, dayOfWeek });
  return {
    timetable: data.timetable,
    dateKey: toDateKey(),
    dayOfWeek,
    slots: data.slots,
  };
}

export async function getTodayTimetable(actor: {
  id: string;
  role: string;
}): Promise<TimetableTodayData> {
  if (actor.role === "teacher") {
    return getTeacherTodayData(actor.id);
  }

  const timetable = await Timetable.findOne({
    academicYear: getAcademicYear(),
    status: "published",
  });
  const dayOfWeek = schoolDayOfWeek();
  if (!timetable) {
    return { timetable: null, dateKey: toDateKey(), dayOfWeek, slots: [] };
  }

  const names = await userNames([
    timetable.createdBy?.toString() ?? null,
    timetable.publishedBy?.toString() ?? null,
  ]);
  const summary = toSummary(timetable, names);
  if (!dayOfWeek) {
    return { timetable: summary, dateKey: toDateKey(), dayOfWeek, slots: [] };
  }

  const data = await publishedSlotsData(timetable, { dayOfWeek });
  return {
    timetable: data.timetable,
    dateKey: toDateKey(),
    dayOfWeek,
    slots: data.slots,
  };
}

export async function getScopedTimetable(
  actor: { id: string; role: string },
  filters: SlotFilters = {},
): Promise<TimetableSlotsData> {
  const timetable = await findPublishedTimetable(getAcademicYear());

  if (actor.role === "teacher") {
    if (filters.sectionId) {
      const access = await TimetableSlot.exists({
        timetableId: timetable._id,
        sectionId: parseObjectId(filters.sectionId, "section"),
        teacherId: new Types.ObjectId(actor.id),
      });
      if (!access) {
        throw AppError.forbidden(
          "You can only view timetables for sections you teach.",
          "FORBIDDEN",
        );
      }
      return publishedSlotsData(timetable, {
        sectionId: filters.sectionId,
        dayOfWeek: filters.dayOfWeek,
      });
    }
    return publishedSlotsData(timetable, {
      teacherId: actor.id,
      dayOfWeek: filters.dayOfWeek,
    });
  }

  return publishedSlotsData(timetable, filters);
}

export async function getSectionTimetableForUser(
  actor: { id: string; role: string },
  sectionId: string,
  dayOfWeek?: number,
): Promise<TimetableSlotsData> {
  const timetable = await findPublishedTimetable(getAcademicYear());
  if (actor.role === "teacher") {
    const access = await TimetableSlot.exists({
      timetableId: timetable._id,
      sectionId: parseObjectId(sectionId, "section"),
      teacherId: new Types.ObjectId(actor.id),
    });
    if (!access) {
      throw AppError.forbidden(
        "You can only view timetables for sections you teach.",
        "FORBIDDEN",
      );
    }
  }
  return publishedSlotsData(timetable, { sectionId, dayOfWeek });
}



