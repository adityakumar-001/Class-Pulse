import { Types } from "mongoose";
import {
  ACTIVE_SUBSTITUTION_STATUSES,
  FAIRNESS_POLICY,
  addDaysToDateKey,
  dateKeyDayOfWeek,
  dateKeyToDate,
  getAcademicYear,
  toDateKey,
  type FairnessData,
  type SubstitutionCandidate,
  type SubstitutionCandidatesData,
  type SubstitutionDeclineInput,
  type SubstitutionGenerateInput,
  type SubstitutionGenerateResult,
  type SubstitutionItem,
  type SubstitutionListData,
  type SubstitutionListQuery,
  type SubstitutionPersonRef,
  type SubstitutionRealtimeEvent,
  type SubstitutionScoreBreakdown,
  type SubstitutionStatus,
  type SubstitutionSummary,
  type SubstitutionUpdateInput,
  type SubstitutionUpdateResult,
  type TeacherSubstitutionsData,
  type TeacherWeeklyStatItem,
  type TeacherSubstitutionListQuery,
} from "@classpulse/shared";
import { emitSubstitutionEvent } from "../../realtime/socket.js";
import { createNotification, notifyAdmins } from "../notifications/notification.service.js";
import { ClassLevel } from "../../models/ClassLevel.js";
import { Holiday } from "../../models/Holiday.js";
import { Section } from "../../models/Section.js";
import { Subject } from "../../models/Subject.js";
import { Substitution, type SubstitutionShape } from "../../models/Substitution.js";
import { TeacherAttendance } from "../../models/TeacherAttendance.js";
import { TeacherProfile } from "../../models/TeacherProfile.js";
import { TeacherWeeklyStat } from "../../models/TeacherWeeklyStat.js";
import { Timetable } from "../../models/Timetable.js";
import { TimetableSlot } from "../../models/TimetableSlot.js";
import { User } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import {
  dayCapFor,
  isPeriodRemaining,
  isWorkingDay,
  periodDurationMinutes,
  rankCandidates,
  weekEndOf,
  weekStartOf,
  type FairnessCandidate,
  type ScoredCandidate,
} from "./fairness.js";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

interface TimetableLike {
  _id: Types.ObjectId;
  academicYear: string;
  version: number;
}

interface SlotLike {
  _id: Types.ObjectId;
  sectionId: Types.ObjectId;
  classLevelId: Types.ObjectId;
  dayOfWeek: number;
  periodNo: number;
  subjectId: Types.ObjectId;
  teacherId: Types.ObjectId | null;
  room: string;
}

interface SectionLike {
  _id: Types.ObjectId;
  classLevelId: Types.ObjectId;
  name: string;
  code: string;
}

interface SubjectLike {
  _id: Types.ObjectId;
  name: string;
  shortName: string;
  color: string;
}

interface LevelLike {
  _id: Types.ObjectId;
  name: string;
  order: number;
}

interface UserLike {
  _id: Types.ObjectId;
  fullName: string;
}

interface ProfileLike {
  userId: Types.ObjectId;
  employeeCode: string | null;
  mainSubjectId: Types.ObjectId | null;
  extraSubjectIds: Types.ObjectId[];
}

interface AttendanceLike {
  teacherId: Types.ObjectId;
  dateKey: string;
  status: string;
  dutyMinutes: number;
}

interface SubLike {
  _id: Types.ObjectId;
  dateKey: string;
  academicYear: string;
  timetableId: Types.ObjectId;
  timetableSlotId: Types.ObjectId;
  sectionId: Types.ObjectId;
  dayOfWeek: number;
  periodNo: number;
  subjectId: Types.ObjectId;
  absentTeacherId: Types.ObjectId;
  substituteTeacherId: Types.ObjectId | null;
  status: SubstitutionStatus;
  reason: "teacher_absent" | "leave" | "manual" | "reassignment";
  assignedBy: "auto" | "admin";
  assignedByUserId: Types.ObjectId | null;
  score: number | null;
  scoreBreakdown: SubstitutionScoreBreakdown | null;
  candidateCount: number | null;
  notes: string;
  acceptedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  snapshot: {
    sectionCode: string;
    subjectName: string;
    absentTeacherName: string;
    substituteTeacherName: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

interface MutableCandidate extends FairnessCandidate {
  periodsBusy: Set<number>;
}

interface CoverContext {
  dateKey: string;
  academicYear: string;
  dayOfWeek: number;
  timetable: TimetableLike;
  slots: SlotLike[];
  sections: Map<string, SectionLike>;
  subjects: Map<string, SubjectLike>;
  levels: Map<string, LevelLike>;
  users: Map<string, UserLike>;
  profiles: Map<string, ProfileLike>;
  attendance: Map<string, string>;
  candidates: Map<string, MutableCandidate>;
  existing: Map<string, SubLike>;
  remainingPeriods: Set<number>;
}

const ACTIVE_STATUS_SET = new Set<string>(ACTIVE_SUBSTITUTION_STATUSES);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function assertRealDateKey(dateKey: string): void {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== (month ?? 1) - 1 ||
    date.getUTCDate() !== day
  ) {
    throw AppError.badRequest("Use a real calendar date.", "INVALID_DATE");
  }
}

function academicYearFor(dateKey: string): string {
  return getAcademicYear(dateKeyToDate(dateKey, "12:00"));
}

function objectId(value: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(value)) {
    throw AppError.badRequest(`Invalid ${label}.`, "INVALID_ID");
  }
  return new Types.ObjectId(value);
}

function personRef(
  id: Types.ObjectId | null,
  users: Map<string, UserLike>,
  profiles: Map<string, ProfileLike>,
): SubstitutionPersonRef | null {
  if (!id) return null;
  const user = users.get(id.toString());
  if (!user) return null;
  return {
    id: id.toString(),
    fullName: user.fullName,
    employeeCode: profiles.get(id.toString())?.employeeCode ?? null,
  };
}

function toSubstitutionItem(
  document: SubLike,
  context: {
    sections: Map<string, SectionLike>;
    levels: Map<string, LevelLike>;
    subjects: Map<string, SubjectLike>;
    users: Map<string, UserLike>;
    profiles: Map<string, ProfileLike>;
  },
): SubstitutionItem {
  const section = context.sections.get(document.sectionId.toString());
  const level = section ? context.levels.get(section.classLevelId.toString()) : null;
  const subject = context.subjects.get(document.subjectId.toString());
  const substitute = personRef(document.substituteTeacherId, context.users, context.profiles);
  const absent = personRef(document.absentTeacherId, context.users, context.profiles);

  return {
    id: document._id.toString(),
    dateKey: document.dateKey,
    timetableId: document.timetableId.toString(),
    timetableSlotId: document.timetableSlotId.toString(),
    sectionId: document.sectionId.toString(),
    sectionCode: document.snapshot.sectionCode || section?.code || "",
    sectionName: section?.name ?? "",
    className: level?.name ?? "",
    dayOfWeek: document.dayOfWeek,
    periodNo: document.periodNo,
    subjectId: document.subjectId.toString(),
    subjectName: document.snapshot.subjectName || subject?.name || "Subject",
    subjectShortName: subject?.shortName ?? document.snapshot.subjectName,
    subjectColor: subject?.color ?? "#6366f1",
    absentTeacher: absent ?? {
      id: document.absentTeacherId.toString(),
      fullName: document.snapshot.absentTeacherName,
      employeeCode: null,
    },
    substituteTeacher:
      substitute ??
      (document.substituteTeacherId
        ? {
            id: document.substituteTeacherId.toString(),
            fullName: document.snapshot.substituteTeacherName,
            employeeCode: null,
          }
        : null),
    status: document.status,
    reason: document.reason,
    assignedBy: document.assignedBy,
    score: document.score,
    scoreBreakdown: document.scoreBreakdown,
    candidateCount: document.candidateCount,
    notes: document.notes,
    acceptedAt: document.acceptedAt ? document.acceptedAt.toISOString() : null,
    completedAt: document.completedAt ? document.completedAt.toISOString() : null,
    cancelledAt: document.cancelledAt ? document.cancelledAt.toISOString() : null,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  };
}

function summaryOf(items: SubstitutionItem[]): SubstitutionSummary {
  const absent = new Set(items.map((item) => item.absentTeacher.id));
  const summary: SubstitutionSummary = {
    total: items.length,
    absentTeachers: absent.size,
    covered: 0,
    pending: 0,
    accepted: 0,
    completed: 0,
    uncovered: 0,
    selfStudy: 0,
    combined: 0,
    cancelled: 0,
  };
  for (const item of items) {
    if (item.status === "pending") {
      summary.pending += 1;
      summary.covered += 1;
    } else if (item.status === "accepted") {
      summary.accepted += 1;
      summary.covered += 1;
    } else if (item.status === "completed") {
      summary.completed += 1;
      summary.covered += 1;
    } else if (item.status === "uncovered") {
      summary.uncovered += 1;
    } else if (item.status === "self_study") {
      summary.selfStudy += 1;
    } else if (item.status === "combined") {
      summary.combined += 1;
    } else if (item.status === "cancelled") {
      summary.cancelled += 1;
    }
  }
  return summary;
}

function reasonForStatus(status: string): "teacher_absent" | "leave" {
  return status === "leave" ? "leave" : "teacher_absent";
}

function eventFor(document: SubLike): SubstitutionRealtimeEvent {
  return {
    substitutionId: document._id.toString(),
    dateKey: document.dateKey,
    status: document.status,
    substituteTeacherId: document.substituteTeacherId?.toString() ?? null,
    substituteTeacherName: document.snapshot.substituteTeacherName || null,
    absentTeacherId: document.absentTeacherId.toString(),
    sectionCode: document.snapshot.sectionCode,
    subjectName: document.snapshot.subjectName,
    periodNo: document.periodNo,
  };
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

async function loadCoverContext(
  dateKey: string,
  options: { force?: boolean; now?: Date } = {},
): Promise<CoverContext | null> {
  const academicYear = academicYearFor(dateKey);
  const timetable = (await Timetable.findOne({
    academicYear,
    status: "published",
  }).lean()) as TimetableLike | null;
  if (!timetable) return null;

  const [slots, sections, subjects, levels, users, profiles, attendance, existing, weekSubs] =
    await Promise.all([
      TimetableSlot.find({ timetableId: timetable._id })
        .select("sectionId classLevelId dayOfWeek periodNo subjectId teacherId room")
        .lean() as Promise<SlotLike[]>,
      Section.find({ active: true }).select("classLevelId name code").lean() as Promise<
        SectionLike[]
      >,
      Subject.find({ active: true }).select("name shortName color").lean() as Promise<
        SubjectLike[]
      >,
      ClassLevel.find({ active: true }).select("name order").lean() as Promise<LevelLike[]>,
      User.find({ role: "teacher", status: "active" }).select("fullName").lean() as Promise<
        UserLike[]
      >,
      TeacherProfile.find()
        .select("userId employeeCode mainSubjectId extraSubjectIds")
        .lean() as Promise<ProfileLike[]>,
      TeacherAttendance.find({ dateKey }).select("teacherId status dutyMinutes").lean() as Promise<
        AttendanceLike[]
      >,
      Substitution.find({ dateKey }).lean() as Promise<SubLike[]>,
      Substitution.find({
        academicYear,
        dateKey: { $gte: weekStartOf(dateKey), $lte: weekEndOf(dateKey) },
        status: { $in: ["pending", "accepted", "completed"] },
        substituteTeacherId: { $ne: null },
      })
        .select("substituteTeacherId status dateKey periodNo")
        .lean() as Promise<SubLike[]>,
    ]);

  const teacherIds = users.map((user) => user._id);
  const lastRows = (await Substitution.aggregate([
    {
      $match: {
        substituteTeacherId: { $in: teacherIds },
        dateKey: { $lte: dateKey },
        status: { $in: ["pending", "accepted", "completed"] },
      },
    },
    { $group: { _id: "$substituteTeacherId", last: { $max: "$dateKey" } } },
  ])) as Array<{ _id: Types.ObjectId; last: string }>;

  const sectionById = new Map(sections.map((section) => [section._id.toString(), section]));
  const subjectById = new Map(subjects.map((subject) => [subject._id.toString(), subject]));
  const levelById = new Map(levels.map((level) => [level._id.toString(), level]));
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  const profileByUser = new Map(profiles.map((profile) => [profile.userId.toString(), profile]));
  const attendanceByTeacher = new Map(
    attendance.map((record) => [record.teacherId.toString(), record.status]),
  );
  const dayOfWeek = dateKeyDayOfWeek(dateKey);
  const lastSub = new Map(lastRows.map((row) => [row._id.toString(), row.last]));

  const assignedWeek = new Map<string, number>();
  const assignedDay = new Map<string, number>();
  const busyByTeacher = new Map<string, Set<number>>();
  for (const slot of slots) {
    if (!slot.teacherId) continue;
    const id = slot.teacherId.toString();
    assignedWeek.set(id, (assignedWeek.get(id) ?? 0) + 1);
    if (slot.dayOfWeek === dayOfWeek) {
      assignedDay.set(id, (assignedDay.get(id) ?? 0) + 1);
      const busy = busyByTeacher.get(id) ?? new Set<number>();
      busy.add(slot.periodNo);
      busyByTeacher.set(id, busy);
    }
  }

  const subsWeek = new Map<string, number>();
  const completedWeek = new Map<string, number>();
  for (const substitution of weekSubs) {
    if (!substitution.substituteTeacherId) continue;
    const id = substitution.substituteTeacherId.toString();
    subsWeek.set(id, (subsWeek.get(id) ?? 0) + 1);
    if (substitution.status === "completed") {
      completedWeek.set(id, (completedWeek.get(id) ?? 0) + 1);
    }
  }

  const dateSubs = new Map<string, number>();
  for (const substitution of existing) {
    if (substitution.substituteTeacherId && ACTIVE_STATUS_SET.has(substitution.status)) {
      const id = substitution.substituteTeacherId.toString();
      dateSubs.set(id, (dateSubs.get(id) ?? 0) + 1);
      const busy = busyByTeacher.get(id) ?? new Set<number>();
      busy.add(substitution.periodNo);
      busyByTeacher.set(id, busy);
    }
  }

  const candidates = new Map<string, MutableCandidate>();
  for (const user of users) {
    const id = user._id.toString();
    const profile = profileByUser.get(id);
    const assignedPeriods = assignedWeek.get(id) ?? 0;
    const substitutionsTaken = subsWeek.get(id) ?? 0;
    const dayLoad = (assignedDay.get(id) ?? 0) + (dateSubs.get(id) ?? 0);
    const periodsBusy = new Set(busyByTeacher.get(id) ?? []);
    const status = attendanceByTeacher.get(id);
    candidates.set(id, {
      teacherId: id,
      fullName: user.fullName,
      employeeCode: profile?.employeeCode ?? null,
      mainSubjectId: profile?.mainSubjectId?.toString() ?? null,
      extraSubjectIds: (profile?.extraSubjectIds ?? []).map((subjectId) => subjectId.toString()),
      assignedPeriods,
      substitutionsTaken,
      completedSubstitutions: completedWeek.get(id) ?? 0,
      effectiveLoad: assignedPeriods + substitutionsTaken,
      remainingFreePeriods: Math.max(
        0,
        FAIRNESS_POLICY.totalWeeklyPeriods - assignedPeriods - substitutionsTaken,
      ),
      dayLoad,
      dayCap: dayCapFor(dayOfWeek),
      freeInPeriod: false,
      unavailable: status === "absent" || status === "leave",
      lastSubstitutedOn: lastSub.get(id) ?? null,
      periodsBusy,
    });
  }

  const remainingPeriods = new Set<number>();
  for (const periodNo of [1, 2, 3, 4, 5, 6, 7, 8]) {
    if (isPeriodRemaining(dateKey, periodNo, options.now ?? new Date(), options.force ?? false)) {
      remainingPeriods.add(periodNo);
    }
  }

  const existingBySlot = new Map(
    existing.map((substitution) => [substitution.timetableSlotId.toString(), substitution]),
  );

  return {
    dateKey,
    academicYear,
    dayOfWeek,
    timetable,
    slots,
    sections: sectionById,
    subjects: subjectById,
    levels: levelById,
    users: userById,
    profiles: profileByUser,
    attendance: attendanceByTeacher,
    candidates,
    existing: existingBySlot,
    remainingPeriods,
  };
}

function candidateForSlot(state: MutableCandidate, periodNo: number): FairnessCandidate {
  return {
    ...state,
    freeInPeriod: !state.periodsBusy.has(periodNo),
  };
}

async function notifyCoverAssigned(substitution: SubLike): Promise<void> {
  if (!substitution.substituteTeacherId) return;
  await createNotification({
    userId: substitution.substituteTeacherId.toString(),
    type: "substitution_assigned",
    title: "Cover assignment",
    body: `${substitution.snapshot.sectionCode} · ${substitution.snapshot.subjectName} · ${substitution.dateKey} P${substitution.periodNo}`,
    data: {
      link: "/teacher/substitutions",
      substitutionId: substitution._id.toString(),
      dateKey: substitution.dateKey,
    },
  });
}

function candidatesForSlot(
  context: CoverContext,
  subjectId: string,
  periodNo: number,
  options: { includeIneligible?: boolean; allowOverload?: boolean } = {},
): ScoredCandidate[] {
  const states = [...context.candidates.values()].map((state) => candidateForSlot(state, periodNo));
  return rankCandidates(
    states,
    {
      subjectId,
      subjectName: context.subjects.get(subjectId)?.name ?? "Subject",
      dayOfWeek: context.dayOfWeek,
    },
    {
      dateKey: context.dateKey,
      includeIneligible: options.includeIneligible,
      allowOverload: options.allowOverload,
    },
  );
}

function applyTentativeAssignment(
  context: CoverContext,
  teacherId: string,
  periodNo: number,
): void {
  const state = context.candidates.get(teacherId);
  if (!state) return;
  state.substitutionsTaken += 1;
  state.effectiveLoad += 1;
  state.remainingFreePeriods = Math.max(0, state.remainingFreePeriods - 1);
  state.dayLoad += 1;
  state.periodsBusy.add(periodNo);
}

function releaseTentativeAssignment(
  context: CoverContext,
  teacherId: string,
  periodNo: number,
): void {
  const state = context.candidates.get(teacherId);
  if (!state) return;
  state.substitutionsTaken = Math.max(0, state.substitutionsTaken - 1);
  state.effectiveLoad = Math.max(0, state.effectiveLoad - 1);
  state.remainingFreePeriods += 1;
  state.dayLoad = Math.max(0, state.dayLoad - 1);
  state.periodsBusy.delete(periodNo);
}

/* ------------------------------------------------------------------ */
/* Generation                                                          */
/* ------------------------------------------------------------------ */

export async function generateCoverForDate(
  input: SubstitutionGenerateInput,
): Promise<SubstitutionGenerateResult> {
  assertRealDateKey(input.dateKey);
  if (!isWorkingDay(input.dateKey)) {
    return emptyGeneration(input.dateKey, "Sunday has no timetable periods.");
  }
  const holiday = await Holiday.findOne({ dateKey: input.dateKey }).lean();
  if (holiday) {
    return emptyGeneration(input.dateKey, `${holiday.name} is a holiday; no cover is needed.`);
  }

  const context = await loadCoverContext(input.dateKey, { force: input.force });
  if (!context) {
    return emptyGeneration(input.dateKey, "No published timetable is available for this date.");
  }

  const requestedTeacherIds = input.teacherId ? [input.teacherId] : null;
  const absentTeacherIds = new Set(
    [...context.candidates.values()]
      .filter((candidate) => candidate.unavailable)
      .map((candidate) => candidate.teacherId),
  );
  const targetTeacherIds = requestedTeacherIds
    ? new Set(requestedTeacherIds.filter((id) => absentTeacherIds.has(id)))
    : absentTeacherIds;

  let cancelled = 0;
  let created = 0;
  let reassigned = 0;
  let candidatesConsidered = 0;
  const changed: SubLike[] = [];
  const uncoveredEvents: SubLike[] = [];

  // Free any substitute who became unavailable, and cancel cover that is no
  // longer needed because the absent teacher is back.
  for (const substitution of [...context.existing.values()]) {
    const periodCanStillChange = context.remainingPeriods.has(substitution.periodNo);
    const substituteId = substitution.substituteTeacherId?.toString() ?? null;
    const substituteUnavailable = substituteId
      ? (context.candidates.get(substituteId)?.unavailable ?? false)
      : false;

    if (
      periodCanStillChange &&
      substituteId &&
      substituteUnavailable &&
      (substitution.status === "pending" || substitution.status === "accepted")
    ) {
      releaseTentativeAssignment(context, substituteId, substitution.periodNo);
      const updated = await Substitution.findByIdAndUpdate(
        substitution._id,
        {
          $set: {
            substituteTeacherId: null,
            status: "uncovered",
            score: null,
            scoreBreakdown: null,
            candidateCount: null,
            acceptedAt: null,
            notes: "The substitute became unavailable; reassigning cover.",
          },
        },
        { returnDocument: "after" },
      ).lean();
      if (updated) {
        context.existing.set(substitution.timetableSlotId.toString(), updated as SubLike);
        reassigned += 1;
        changed.push(updated as SubLike);
      }
    }

    if (
      periodCanStillChange &&
      (substitution.status === "pending" || substitution.status === "uncovered") &&
      !absentTeacherIds.has(substitution.absentTeacherId.toString())
    ) {
      const updated = await Substitution.findByIdAndUpdate(
        substitution._id,
        {
          $set: {
            status: "cancelled",
            cancelledAt: new Date(),
            notes: "Cancelled because the teacher is available again.",
          },
        },
        { returnDocument: "after" },
      ).lean();
      if (updated) {
        context.existing.set(substitution.timetableSlotId.toString(), updated as SubLike);
        cancelled += 1;
        changed.push(updated as SubLike);
      }
    }
  }

  const sectionCode = (sectionId: Types.ObjectId): string =>
    context.sections.get(sectionId.toString())?.code ?? "";

  interface Target {
    slot: SlotLike;
    existing: SubLike | null;
    reason: "teacher_absent" | "leave";
  }
  const targets: Target[] = [];
  for (const slot of context.slots) {
    if (slot.dayOfWeek !== context.dayOfWeek || !slot.teacherId) continue;
    const teacherId = slot.teacherId.toString();
    if (!targetTeacherIds.has(teacherId)) continue;
    if (!context.remainingPeriods.has(slot.periodNo)) continue;

    const existing = context.existing.get(slot._id.toString()) ?? null;
    if (existing) {
      // A cancelled row still occupies the unique (dateKey, slot) key; treat it
      // as empty so re-marking the teacher absent revives cover via upsert.
      if (existing.status === "cancelled") {
        targets.push({
          slot,
          existing: null,
          reason: reasonForStatus(context.attendance.get(teacherId) ?? "absent"),
        });
        continue;
      }
      if (existing.status !== "uncovered") continue;
    }
    targets.push({
      slot,
      existing,
      reason: reasonForStatus(context.attendance.get(teacherId) ?? "absent"),
    });
  }

  // Scarcity ordering: periods with the fewest eligible teachers are filled
  // first, so a tight P1 or Saturday slot is not starved by easier periods.
  const preliminary = new Map<string, number>();
  for (const target of targets) {
    const ranked = candidatesForSlot(
      context,
      target.slot.subjectId.toString(),
      target.slot.periodNo,
    );
    preliminary.set(target.slot._id.toString(), ranked.length);
    candidatesConsidered += ranked.length;
  }
  targets.sort((first, second) => {
    const countDiff =
      (preliminary.get(first.slot._id.toString()) ?? 0) -
      (preliminary.get(second.slot._id.toString()) ?? 0);
    if (countDiff !== 0) return countDiff;
    if (first.slot.periodNo !== second.slot.periodNo) {
      return first.slot.periodNo - second.slot.periodNo;
    }
    return sectionCode(first.slot.sectionId).localeCompare(sectionCode(second.slot.sectionId));
  });

  for (const target of targets) {
    const ranked = candidatesForSlot(
      context,
      target.slot.subjectId.toString(),
      target.slot.periodNo,
    );
    const best = ranked[0] ?? null;
    const absent = context.users.get(target.slot.teacherId!.toString());
    const section = context.sections.get(target.slot.sectionId.toString());
    const subject = context.subjects.get(target.slot.subjectId.toString());
    const baseSnapshot = {
      sectionCode: section?.code ?? "",
      subjectName: subject?.name ?? "",
      absentTeacherName: absent?.fullName ?? "",
    };

    if (best) {
      const update = {
        $set: {
          substituteTeacherId: objectId(best.candidate.teacherId, "substitute teacher"),
          status: "pending" as const,
          reason: target.reason,
          assignedBy: "auto" as const,
          assignedByUserId: null,
          score: best.score,
          scoreBreakdown: best.breakdown,
          candidateCount: ranked.length,
          notes: "",
          acceptedAt: null,
          completedAt: null,
          cancelledAt: null,
          snapshot: {
            ...baseSnapshot,
            substituteTeacherName: best.candidate.fullName,
          },
        },
        $setOnInsert: {
          dateKey: context.dateKey,
          academicYear: context.academicYear,
          timetableId: context.timetable._id,
          timetableSlotId: target.slot._id,
          sectionId: target.slot.sectionId,
          dayOfWeek: target.slot.dayOfWeek,
          periodNo: target.slot.periodNo,
          subjectId: target.slot.subjectId,
          absentTeacherId: target.slot.teacherId,
        },
      };
      const result = await Substitution.updateOne(
        { dateKey: context.dateKey, timetableSlotId: target.slot._id },
        update,
        { upsert: true },
      );
      const saved = await Substitution.findOne({
        dateKey: context.dateKey,
        timetableSlotId: target.slot._id,
      }).lean();
      if (saved) {
        context.existing.set(target.slot._id.toString(), saved as SubLike);
        changed.push(saved as SubLike);
      }
      if (result.upsertedCount > 0 || target.existing) created += 1;
      applyTentativeAssignment(context, best.candidate.teacherId, target.slot.periodNo);
    } else {
      const uncoveredSnapshot = {
        ...baseSnapshot,
        substituteTeacherName: "",
      };
      if (target.existing) {
        const saved = await Substitution.findByIdAndUpdate(
          target.existing._id,
          {
            $set: {
              substituteTeacherId: null,
              status: "uncovered",
              score: null,
              scoreBreakdown: null,
              candidateCount: 0,
              notes: "No eligible free teacher was available.",
              snapshot: uncoveredSnapshot,
            },
          },
          { returnDocument: "after" },
        ).lean();
        if (saved) {
          context.existing.set(target.slot._id.toString(), saved as SubLike);
          uncoveredEvents.push(saved as SubLike);
        }
      } else {
        const saved = await Substitution.findOneAndUpdate(
          { dateKey: context.dateKey, timetableSlotId: target.slot._id },
          {
            $setOnInsert: {
              dateKey: context.dateKey,
              academicYear: context.academicYear,
              timetableId: context.timetable._id,
              timetableSlotId: target.slot._id,
              sectionId: target.slot.sectionId,
              dayOfWeek: target.slot.dayOfWeek,
              periodNo: target.slot.periodNo,
              subjectId: target.slot.subjectId,
              absentTeacherId: target.slot.teacherId,
              substituteTeacherId: null,
              status: "uncovered",
              reason: target.reason,
              assignedBy: "auto",
              assignedByUserId: null,
              score: null,
              scoreBreakdown: null,
              candidateCount: 0,
              notes: "No eligible free teacher was available.",
              snapshot: uncoveredSnapshot,
            },
          },
          { upsert: true, returnDocument: "after" },
        ).lean();
        if (saved) {
          context.existing.set(target.slot._id.toString(), saved as SubLike);
          uncoveredEvents.push(saved as SubLike);
        }
      }
    }
  }

  for (const substitution of changed) {
    if (
      substitution.substituteTeacherId &&
      (substitution.status === "pending" || substitution.status === "accepted")
    ) {
      emitSubstitutionEvent(eventFor(substitution), "assigned");
      await notifyCoverAssigned(substitution);
    }
  }
  for (const substitution of uncoveredEvents) {
    emitSubstitutionEvent(eventFor(substitution), "uncovered");
  }
  if (uncoveredEvents.length > 0) {
    await notifyAdmins({
      type: "substitution_uncovered",
      title: "Cover needed",
      body: `${uncoveredEvents.length} period${uncoveredEvents.length === 1 ? "" : "s"} on ${input.dateKey} still need cover.`,
      data: { link: "/admin/substitutions", dateKey: input.dateKey },
    });
  }

  await refreshWeekStats(weekStartOf(input.dateKey));

  const list = await loadSubstitutionItems(input.dateKey);
  return {
    dateKey: input.dateKey,
    created,
    reassigned,
    cancelled,
    uncovered: list.summary.uncovered,
    candidatesConsidered,
    substitutions: list.items,
    summary: list.summary,
    message:
      list.items.length === 0
        ? "No cover was needed for this date."
        : `${created} cover assignment${created === 1 ? "" : "s"} created, ${reassigned} reassigned, ${list.summary.uncovered} uncovered.`,
  };
}

function emptyGeneration(dateKey: string, message: string): SubstitutionGenerateResult {
  const summary = summaryOf([]);
  return {
    dateKey,
    created: 0,
    reassigned: 0,
    cancelled: 0,
    uncovered: 0,
    candidatesConsidered: 0,
    substitutions: [],
    summary,
    message,
  };
}

/**
 * Attendance hooks must never fail because cover generation failed. The error
 * is logged by the caller; this wrapper keeps the response shape stable.
 */
export async function syncCoverAfterAttendance(input: {
  dateKey: string;
  teacherIds?: string[];
  force?: boolean;
}): Promise<{
  created: number;
  reassigned: number;
  cancelled: number;
  uncovered: number;
}> {
  const totals = { created: 0, reassigned: 0, cancelled: 0, uncovered: 0 };
  const teacherIds = input.teacherIds ?? [];
  if (teacherIds.length === 0) return totals;

  for (const teacherId of teacherIds) {
    const result = await generateCoverForDate({
      dateKey: input.dateKey,
      teacherId,
      force: input.force,
    });
    totals.created += result.created;
    totals.reassigned += result.reassigned;
    totals.cancelled += result.cancelled;
    totals.uncovered += result.uncovered;
  }
  return totals;
}

/** Cancel cover when a teacher is marked available again. */
export async function releaseTeacherCover(teacherId: string, dateKey: string): Promise<number> {
  const documents = (await Substitution.find({
    dateKey,
    absentTeacherId: teacherId,
    status: { $in: ["pending", "accepted", "uncovered"] },
  }).lean()) as SubLike[];
  let cancelled = 0;
  const now = new Date();
  for (const document of documents) {
    if (!isPeriodRemaining(dateKey, document.periodNo)) continue;
    const saved = (await Substitution.findByIdAndUpdate(
      document._id,
      {
        $set: {
          status: "cancelled",
          cancelledAt: now,
          notes: "Cancelled because the teacher is available again.",
        },
      },
      { returnDocument: "after" },
    ).lean()) as SubLike | null;
    if (saved) {
      emitSubstitutionEvent(eventFor(saved), "updated");
      cancelled += 1;
    }
  }
  if (cancelled > 0) {
    await refreshWeekStats(weekStartOf(dateKey));
  }
  return cancelled;
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

async function loadMaps(): Promise<{
  sections: Map<string, SectionLike>;
  subjects: Map<string, SubjectLike>;
  levels: Map<string, LevelLike>;
  users: Map<string, UserLike>;
  profiles: Map<string, ProfileLike>;
}> {
  const [sections, subjects, levels, users, profiles] = await Promise.all([
    Section.find().select("classLevelId name code").lean() as Promise<SectionLike[]>,
    Subject.find().select("name shortName color").lean() as Promise<SubjectLike[]>,
    ClassLevel.find().select("name order").lean() as Promise<LevelLike[]>,
    User.find({ role: "teacher" }).select("fullName").lean() as Promise<UserLike[]>,
    TeacherProfile.find()
      .select("userId employeeCode mainSubjectId extraSubjectIds")
      .lean() as Promise<ProfileLike[]>,
  ]);
  return {
    sections: new Map(sections.map((section) => [section._id.toString(), section])),
    subjects: new Map(subjects.map((subject) => [subject._id.toString(), subject])),
    levels: new Map(levels.map((level) => [level._id.toString(), level])),
    users: new Map(users.map((user) => [user._id.toString(), user])),
    profiles: new Map(profiles.map((profile) => [profile.userId.toString(), profile])),
  };
}

async function loadSubstitutionItems(dateKey: string): Promise<SubstitutionListData> {
  const [documents, maps] = await Promise.all([
    Substitution.find({ dateKey }).sort({ periodNo: 1, sectionId: 1 }).lean() as Promise<SubLike[]>,
    loadMaps(),
  ]);
  const items = documents.map((document) => toSubstitutionItem(document, maps));
  return {
    dateKey,
    generatedAt:
      documents.length > 0
        ? new Date(
            Math.max(...documents.map((document) => document.updatedAt.getTime())),
          ).toISOString()
        : null,
    items,
    summary: summaryOf(items),
  };
}

export async function listSubstitutions(
  query: SubstitutionListQuery,
): Promise<SubstitutionListData> {
  const dateKey = query.dateKey ?? toDateKey();
  const list = await loadSubstitutionItems(dateKey);
  let items = list.items;
  if (query.status) items = items.filter((item) => item.status === query.status);
  if (query.teacherId) {
    items = items.filter(
      (item) =>
        item.absentTeacher.id === query.teacherId || item.substituteTeacher?.id === query.teacherId,
    );
  }
  if (query.sectionId) items = items.filter((item) => item.sectionId === query.sectionId);
  return { ...list, items, summary: summaryOf(items) };
}

export async function getSubstitutionSummary(dateKey?: string): Promise<SubstitutionSummary> {
  return (await loadSubstitutionItems(dateKey ?? toDateKey())).summary;
}

export async function listSubstitutionCandidates(
  substitutionId: string,
  options: { allowOverload?: boolean } = {},
): Promise<SubstitutionCandidatesData> {
  const substitution = await Substitution.findById(substitutionId).lean();
  if (!substitution) {
    throw AppError.notFound("Substitution not found.", "SUBSTITUTION_NOT_FOUND");
  }
  const context = await loadCoverContext(substitution.dateKey, { force: true });
  if (!context) {
    throw AppError.conflict(
      "No published timetable is available for this date.",
      "TIMETABLE_NOT_FOUND",
    );
  }
  const allowOverload = options.allowOverload ?? false;
  const currentSubstituteId = substitution.substituteTeacherId?.toString() ?? null;
  if (currentSubstituteId) {
    releaseTentativeAssignment(context, currentSubstituteId, substitution.periodNo);
  }
  const ranked = candidatesForSlot(
    context,
    substitution.subjectId.toString(),
    substitution.periodNo,
    { allowOverload, includeIneligible: true },
  );
  const items: SubstitutionCandidate[] = ranked.map((entry) => ({
    teacher: {
      id: entry.candidate.teacherId,
      fullName: entry.candidate.fullName,
      employeeCode: entry.candidate.employeeCode,
    },
    score: entry.score,
    breakdown: entry.breakdown,
    reasons: entry.reasons,
    assignedPeriods: entry.candidate.assignedPeriods,
    substitutionsTaken: entry.candidate.substitutionsTaken,
    effectiveLoad: entry.candidate.effectiveLoad,
    remainingFreePeriods: entry.candidate.remainingFreePeriods,
    dayLoad: entry.candidate.dayLoad,
    dayCap: entry.candidate.dayCap,
    eligible: entry.eligible,
    blockedBy: entry.blockedBy,
    lastSubstitutedOn: entry.candidate.lastSubstitutedOn,
  }));
  return {
    substitutionId,
    dateKey: substitution.dateKey,
    periodNo: substitution.periodNo,
    allowOverload,
    items,
  };
}

/* ------------------------------------------------------------------ */
/* Admin mutations                                                     */
/* ------------------------------------------------------------------ */

export async function updateSubstitution(
  substitutionId: string,
  input: SubstitutionUpdateInput,
  admin: { id: string; fullName: string },
): Promise<SubstitutionUpdateResult> {
  const substitution = await Substitution.findById(substitutionId);
  if (!substitution) {
    throw AppError.notFound("Substitution not found.", "SUBSTITUTION_NOT_FOUND");
  }
  if (substitution.status === "completed") {
    throw AppError.conflict("Completed cover cannot be changed.", "SUBSTITUTION_COMPLETED");
  }

  const notes = input.notes?.trim() ?? "";
  const releasedSubstituteId = input.status
    ? (substitution.substituteTeacherId?.toString() ?? null)
    : null;
  if (input.status) {
    if (notes.length < 3) {
      throw AppError.badRequest("Add a short reason for the override.", "NOTE_REQUIRED");
    }
    const now = new Date();
    substitution.set({
      substituteTeacherId: null,
      status: input.status,
      score: null,
      scoreBreakdown: null,
      candidateCount: null,
      notes,
      acceptedAt: null,
      completedAt: null,
      cancelledAt: input.status === "cancelled" ? now : null,
    });
    await substitution.save();
    const maps = await loadMaps();
    emitSubstitutionEvent(eventFor(substitution.toObject() as SubLike), "updated");
    if (releasedSubstituteId) {
      await createNotification({
        userId: releasedSubstituteId,
        type: "substitution_uncovered",
        title: "Cover cancelled",
        body: `${substitution.snapshot.sectionCode} · ${substitution.snapshot.subjectName} on ${substitution.dateKey} P${substitution.periodNo} no longer needs cover.`,
        data: { link: "/teacher/substitutions", substitutionId: substitution._id.toString() },
      });
    }
    await refreshWeekStats(weekStartOf(substitution.dateKey));
    const list = await loadSubstitutionItems(substitution.dateKey);
    return {
      substitution: toSubstitutionItem(substitution.toObject() as SubLike, maps),
      summary: list.summary,
      message:
        input.status === "cancelled"
          ? "Cover cancelled."
          : input.status === "self_study"
            ? "Period marked as self study."
            : "Period marked as a combined class.",
    };
  }

  const substituteTeacherId = input.substituteTeacherId;
  if (!substituteTeacherId) {
    throw AppError.badRequest("Choose a substitute teacher.", "INVALID_INPUT");
  }
  if (substituteTeacherId === substitution.absentTeacherId.toString()) {
    throw AppError.badRequest(
      "The absent teacher cannot cover their own class.",
      "INVALID_SUBSTITUTE",
    );
  }

  const context = await loadCoverContext(substitution.dateKey, { force: true });
  if (!context) {
    throw AppError.conflict(
      "No published timetable is available for this date.",
      "TIMETABLE_NOT_FOUND",
    );
  }
  // The current substitute is not busy with this period from the ranking's
  // point of view; otherwise confirming them would report "not free".
  const previousSubstituteId = substitution.substituteTeacherId?.toString() ?? null;
  if (previousSubstituteId) {
    releaseTentativeAssignment(context, previousSubstituteId, substitution.periodNo);
  }
  const candidateState = context.candidates.get(substituteTeacherId);
  if (!candidateState) {
    throw AppError.notFound("Teacher not found.", "TEACHER_NOT_FOUND");
  }
  const rankedCandidates = candidatesForSlot(
    context,
    substitution.subjectId.toString(),
    substitution.periodNo,
    { allowOverload: input.allowOverload, includeIneligible: true },
  );
  const scored = rankedCandidates.find(
    (entry) => entry.candidate.teacherId === substituteTeacherId,
  );
  if (!scored) {
    throw AppError.notFound("Teacher not found.", "TEACHER_NOT_FOUND");
  }
  if (!scored.eligible) {
    throw new AppError(
      409,
      "TEACHER_UNAVAILABLE",
      `This teacher cannot take the period: ${scored.blockedBy.join(", ").replaceAll("_", " ")}.`,
      scored.blockedBy.map((reason) => ({ field: "substituteTeacherId", message: reason })),
    );
  }

  substitution.set({
    substituteTeacherId: objectId(substituteTeacherId, "substitute teacher"),
    status: "pending",
    reason: substitution.substituteTeacherId ? "reassignment" : "manual",
    assignedBy: "admin",
    assignedByUserId: objectId(admin.id, "admin"),
    score: scored.score,
    scoreBreakdown: scored.breakdown,
    candidateCount: rankedCandidates.filter((entry) => entry.eligible).length,
    notes,
    acceptedAt: null,
    completedAt: null,
    cancelledAt: null,
    "snapshot.substituteTeacherName": candidateState.fullName,
  });
  await substitution.save();

  const maps = await loadMaps();
  emitSubstitutionEvent(eventFor(substitution.toObject() as SubLike), "assigned");
  await notifyCoverAssigned(substitution.toObject() as SubLike);
  if (previousSubstituteId && previousSubstituteId !== substituteTeacherId) {
    const previous = context.candidates.get(previousSubstituteId);
    emitSubstitutionEvent(
      {
        ...eventFor(substitution.toObject() as SubLike),
        substituteTeacherId: previousSubstituteId,
        substituteTeacherName: previous?.fullName ?? null,
        status: "cancelled",
      },
      "updated",
    );
  }
  await refreshWeekStats(weekStartOf(substitution.dateKey));
  const list = await loadSubstitutionItems(substitution.dateKey);
  return {
    substitution: toSubstitutionItem(substitution.toObject() as SubLike, maps),
    summary: list.summary,
    message: `${candidateState.fullName} assigned to this period.`,
  };
}

/* ------------------------------------------------------------------ */
/* Teacher reads and actions                                           */
/* ------------------------------------------------------------------ */

export async function listTeacherSubstitutions(
  teacherId: string,
  query: TeacherSubstitutionListQuery,
): Promise<TeacherSubstitutionsData> {
  const today = toDateKey();
  const fromDateKey = query.from ?? weekStartOf(today);
  const toDateKeyValue = query.to ?? addDaysToDateKey(weekStartOf(today), 13);
  if (fromDateKey > toDateKeyValue) {
    throw AppError.badRequest("The start date must be before the end date.", "INVALID_DATE_RANGE");
  }

  const documents = (await Substitution.find({
    substituteTeacherId: teacherId,
    dateKey: { $gte: fromDateKey, $lte: toDateKeyValue },
    ...(query.status ? { status: query.status } : {}),
  })
    .sort({ dateKey: 1, periodNo: 1 })
    .lean()) as SubLike[];
  const maps = await loadMaps();
  const items = documents.map((document) => toSubstitutionItem(document, maps));
  return {
    fromDateKey,
    toDateKey: toDateKeyValue,
    items,
    summary: summaryOf(items),
    pendingAcceptance: items.filter((item) => item.status === "pending").length,
  };
}

async function findTeacherSubstitution(
  substitutionId: string,
  teacherId: string,
): Promise<SubLike> {
  const substitution = (await Substitution.findById(substitutionId).lean()) as SubLike | null;
  if (!substitution) {
    throw AppError.notFound("Substitution not found.", "SUBSTITUTION_NOT_FOUND");
  }
  if (substitution.substituteTeacherId?.toString() !== teacherId) {
    throw AppError.forbidden("This cover is not assigned to you.", "NOT_ASSIGNED_TO_YOU");
  }
  return substitution;
}

async function teacherAction(
  substitutionId: string,
  teacherId: string,
  action: "accept" | "decline" | "complete",
  decline?: SubstitutionDeclineInput,
): Promise<SubstitutionUpdateResult> {
  const substitution = await findTeacherSubstitution(substitutionId, teacherId);
  if (substitution.status === "cancelled") {
    throw AppError.conflict("This cover was cancelled.", "SUBSTITUTION_CANCELLED");
  }
  if (substitution.status === "completed") {
    throw AppError.conflict("This cover is already completed.", "ALREADY_COMPLETED");
  }
  const now = new Date();
  if (action === "accept") {
    if (substitution.status !== "pending") {
      throw AppError.conflict("This cover is not awaiting acceptance.", "ALREADY_ACCEPTED");
    }
    await Substitution.updateOne(
      { _id: substitution._id },
      { $set: { status: "accepted", acceptedAt: now } },
    );
  } else if (action === "decline") {
    if (substitution.status !== "pending") {
      throw AppError.conflict("Only pending cover can be declined.", "ALREADY_ACCEPTED");
    }
    await Substitution.updateOne(
      { _id: substitution._id },
      {
        $set: {
          status: "uncovered",
          substituteTeacherId: null,
          score: null,
          scoreBreakdown: null,
          acceptedAt: null,
          notes: `Declined by teacher: ${decline?.reason ?? "No reason given."}`,
        },
      },
    );
  } else {
    await Substitution.updateOne(
      { _id: substitution._id },
      {
        $set: {
          status: "completed",
          completedAt: now,
          acceptedAt: substitution.acceptedAt ?? now,
        },
      },
    );
  }

  const saved = (await Substitution.findById(substitution._id).lean()) as SubLike | null;
  if (!saved) {
    throw AppError.notFound("Substitution not found.", "SUBSTITUTION_NOT_FOUND");
  }
  const maps = await loadMaps();
  emitSubstitutionEvent(eventFor(saved), action === "decline" ? "uncovered" : "updated");
  if (action === "accept" || action === "decline") {
    const teacherName = maps.users.get(teacherId) ?? "A teacher";
    await notifyAdmins({
      type: action === "accept" ? "substitution_accepted" : "substitution_declined",
      title: action === "accept" ? "Cover accepted" : "Cover declined",
      body: `${teacherName} ${action === "accept" ? "accepted" : "declined"} ${saved.snapshot.sectionCode} · ${saved.snapshot.subjectName} on ${saved.dateKey} P${saved.periodNo}.`,
      data: { link: "/admin/substitutions", substitutionId: saved._id.toString() },
    });
  }
  await refreshWeekStats(weekStartOf(saved.dateKey));
  const list = await loadSubstitutionItems(saved.dateKey);
  return {
    substitution: toSubstitutionItem(saved, maps),
    summary: list.summary,
    message:
      action === "accept"
        ? "Cover accepted."
        : action === "decline"
          ? "Cover declined and returned to the admin."
          : "Cover marked complete.",
  };
}

export function acceptSubstitution(
  substitutionId: string,
  teacherId: string,
): Promise<SubstitutionUpdateResult> {
  return teacherAction(substitutionId, teacherId, "accept");
}

export function declineSubstitution(
  substitutionId: string,
  teacherId: string,
  input: SubstitutionDeclineInput,
): Promise<SubstitutionUpdateResult> {
  return teacherAction(substitutionId, teacherId, "decline", input);
}

export function completeSubstitution(
  substitutionId: string,
  teacherId: string,
): Promise<SubstitutionUpdateResult> {
  return teacherAction(substitutionId, teacherId, "complete");
}

/* ------------------------------------------------------------------ */
/* Weekly stats and fairness                                           */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Fairness read cache                                                 */
/* ------------------------------------------------------------------ */

interface FairnessCacheEntry {
  promise: Promise<FairnessData>;
  expiresAt: number;
}

const FAIRNESS_CACHE_TTL_MS = 5 * 60_000;
const fairnessCache = new Map<string, FairnessCacheEntry>();

export function invalidateFairnessCache(weekStartKeyInput?: string): void {
  if (!weekStartKeyInput) {
    fairnessCache.clear();
    return;
  }
  fairnessCache.delete(weekStartOf(weekStartKeyInput));
}

async function refreshWeekStats(weekStartKey: string): Promise<void> {
  await rebuildWeekStats(weekStartKey);
  invalidateFairnessCache(weekStartKey);
}

interface PublishedSlotCache {
  timetableId: string;
  slots: SlotLike[];
}

let publishedSlotCache: PublishedSlotCache | null = null;

/**
 * Published timetables are immutable, so their teacher/day/period map can be
 * reused across weekly-stat rebuilds instead of pulling ~20k slots each time.
 */
async function loadPublishedSlots(timetable: TimetableLike): Promise<SlotLike[]> {
  const timetableId = timetable._id.toString();
  if (publishedSlotCache?.timetableId === timetableId) return publishedSlotCache.slots;
  const slots = (await TimetableSlot.find({ timetableId: timetable._id })
    .select("teacherId dayOfWeek periodNo")
    .lean()) as SlotLike[];
  publishedSlotCache = { timetableId, slots };
  return slots;
}

export async function rebuildWeekStats(weekStartKeyInput: string): Promise<void> {
  assertRealDateKey(weekStartKeyInput);
  const weekStartKey = weekStartOf(weekStartKeyInput);
  const weekEndKey = weekEndOf(weekStartKey);
  const academicYear = academicYearFor(weekStartKey);

  const [timetable, users, attendance, substitutions] = await Promise.all([
    Timetable.findOne({
      academicYear,
      status: "published",
    }).lean() as Promise<TimetableLike | null>,
    User.find({ role: "teacher", status: "active" }).select("fullName").lean() as Promise<
      UserLike[]
    >,
    TeacherAttendance.find({ dateKey: { $gte: weekStartKey, $lte: weekEndKey } })
      .select("teacherId dateKey status dutyMinutes")
      .lean() as Promise<AttendanceLike[]>,
    Substitution.find({
      academicYear,
      dateKey: { $gte: weekStartKey, $lte: weekEndKey },
      status: { $in: ["pending", "accepted", "completed"] },
      substituteTeacherId: { $ne: null },
    })
      .select("substituteTeacherId dateKey periodNo status")
      .lean() as Promise<SubLike[]>,
  ]);

  const slots = timetable ? await loadPublishedSlots(timetable) : [];

  const dutyByTeacher = new Map<string, number>();
  const absentDays = new Map<string, Set<string>>();
  const leaveDays = new Map<string, Set<string>>();
  for (const record of attendance) {
    const id = record.teacherId.toString();
    dutyByTeacher.set(id, (dutyByTeacher.get(id) ?? 0) + (record.dutyMinutes ?? 0));
    if (record.status === "absent") {
      const dates = absentDays.get(id) ?? new Set<string>();
      dates.add(record.dateKey);
      absentDays.set(id, dates);
    }
    if (record.status === "leave") {
      const dates = leaveDays.get(id) ?? new Set<string>();
      dates.add(record.dateKey);
      leaveDays.set(id, dates);
    }
  }

  const assignedSlots = new Map<string, Array<{ dayOfWeek: number; periodNo: number }>>();
  for (const slot of slots) {
    if (!slot.teacherId) continue;
    const id = slot.teacherId.toString();
    const list = assignedSlots.get(id) ?? [];
    list.push({ dayOfWeek: slot.dayOfWeek, periodNo: slot.periodNo });
    assignedSlots.set(id, list);
  }

  const subsByTeacher = new Map<string, number>();
  const completedByTeacher = new Map<string, number>();
  const subMinutesByTeacher = new Map<string, number>();
  for (const substitution of substitutions) {
    if (!substitution.substituteTeacherId) continue;
    const id = substitution.substituteTeacherId.toString();
    subsByTeacher.set(id, (subsByTeacher.get(id) ?? 0) + 1);
    if (substitution.status === "completed") {
      completedByTeacher.set(id, (completedByTeacher.get(id) ?? 0) + 1);
    }
    subMinutesByTeacher.set(
      id,
      (subMinutesByTeacher.get(id) ?? 0) + periodDurationMinutes(substitution.periodNo),
    );
  }

  const operations = users.map((user) => {
    const id = user._id.toString();
    const assigned = assignedSlots.get(id) ?? [];
    const teacherLeaveDays = leaveDays.get(id) ?? new Set<string>();
    const teacherAbsentDays = absentDays.get(id) ?? new Set<string>();
    const missed = assigned.filter((slot) => {
      const dateKey = dateKeyForDayOfWeek(weekStartKey, slot.dayOfWeek);
      return teacherLeaveDays.has(dateKey) || teacherAbsentDays.has(dateKey);
    }).length;
    const assignedMinutes = assigned.reduce(
      (total, slot) => total + periodDurationMinutes(slot.periodNo),
      0,
    );
    const substituted = subsByTeacher.get(id) ?? 0;
    const effectiveLoad = Math.max(0, assigned.length - missed + substituted);
    const freePeriods = Math.max(
      0,
      FAIRNESS_POLICY.totalWeeklyPeriods - assigned.length - substituted,
    );
    const headroomRatio = Math.min(
      1,
      Math.max(0, FAIRNESS_POLICY.totalWeeklyPeriods - effectiveLoad) / 12,
    );
    const substitutionRatio = Math.min(1, substituted / FAIRNESS_POLICY.maxWeeklySubstitutions);
    const fairnessScore = Math.round(headroomRatio * 50 + (1 - substitutionRatio) * 50);

    return {
      updateOne: {
        filter: { weekStartKey, teacherId: user._id },
        update: {
          $set: {
            academicYear,
            weekStartKey,
            teacherId: user._id,
            assignedPeriods: assigned.length,
            substitutionPeriods: substituted,
            completedSubstitutions: completedByTeacher.get(id) ?? 0,
            missedPeriods: missed,
            effectiveTeachingLoad: effectiveLoad,
            teachingMinutes: Math.max(
              0,
              assignedMinutes -
                assigned
                  .filter((slot) => {
                    const dateKey = dateKeyForDayOfWeek(weekStartKey, slot.dayOfWeek);
                    return teacherLeaveDays.has(dateKey) || teacherAbsentDays.has(dateKey);
                  })
                  .reduce((total, slot) => total + periodDurationMinutes(slot.periodNo), 0) +
                (subMinutesByTeacher.get(id) ?? 0),
            ),
            dutyMinutes: dutyByTeacher.get(id) ?? 0,
            absentDays: teacherAbsentDays.size,
            leaveDays: teacherLeaveDays.size,
            freePeriods,
            fairnessScore,
            computedAt: new Date(),
          },
        },
        upsert: true,
      },
    };
  });

  if (operations.length > 0) {
    await TeacherWeeklyStat.bulkWrite(operations);
  }
  await TeacherWeeklyStat.deleteMany({
    weekStartKey,
    teacherId: { $nin: users.map((user) => user._id) },
  });
}

function dateKeyForDayOfWeek(weekStartKey: string, dayOfWeek: number): string {
  return addDaysToDateKey(weekStartKey, dayOfWeek - 1);
}

async function computeFairnessOverview(weekStartKey: string): Promise<FairnessData> {
  await rebuildWeekStats(weekStartKey);
  const weekEndKey = weekEndOf(weekStartKey);

  const [stats, users, profiles] = await Promise.all([
    TeacherWeeklyStat.find({ weekStartKey }).sort({ fairnessScore: 1 }).lean(),
    User.find({ role: "teacher", status: "active" }).select("fullName").lean() as Promise<
      UserLike[]
    >,
    TeacherProfile.find().select("userId employeeCode").lean() as Promise<ProfileLike[]>,
  ]);
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  const profileByUser = new Map(profiles.map((profile) => [profile.userId.toString(), profile]));

  const items: TeacherWeeklyStatItem[] = stats.map((stat) => {
    const id = stat.teacherId.toString();
    return {
      teacherId: id,
      teacherName: userById.get(id)?.fullName ?? "Teacher",
      employeeCode: profileByUser.get(id)?.employeeCode ?? null,
      weekStartKey: stat.weekStartKey,
      assignedPeriods: stat.assignedPeriods,
      substitutionPeriods: stat.substitutionPeriods,
      completedSubstitutions: stat.completedSubstitutions,
      missedPeriods: stat.missedPeriods,
      effectiveTeachingLoad: stat.effectiveTeachingLoad,
      teachingMinutes: stat.teachingMinutes,
      dutyMinutes: stat.dutyMinutes,
      absentDays: stat.absentDays,
      leaveDays: stat.leaveDays,
      freePeriods: stat.freePeriods,
      fairnessScore: stat.fairnessScore,
    };
  });

  const average = (values: number[]): number =>
    values.length === 0
      ? 0
      : Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 10) / 10;
  return {
    weekStartKey,
    weekEndKey,
    items,
    summary: {
      teachers: items.length,
      averageEffectiveLoad: average(items.map((item) => item.effectiveTeachingLoad)),
      averageFairnessScore: average(items.map((item) => item.fairnessScore)),
      overloadedTeachers: items.filter(
        (item) => item.effectiveTeachingLoad > FAIRNESS_POLICY.targetWeeklyPeriods,
      ).length,
      totalSubstitutions: items.reduce((total, item) => total + item.substitutionPeriods, 0),
    },
  };
}

export async function getFairnessOverview(weekStartInput?: string): Promise<FairnessData> {
  const weekStartKey = weekStartOf(weekStartInput ?? toDateKey());
  const cached = fairnessCache.get(weekStartKey);
  if (cached && (cached.expiresAt === 0 || cached.expiresAt > Date.now())) {
    return cached.promise;
  }
  if (cached) fairnessCache.delete(weekStartKey);

  const promise = computeFairnessOverview(weekStartKey).then((data) => {
    // If a mutation invalidated the cache while this rebuild ran, do not
    // publish a result that may predate the change.
    if (fairnessCache.get(weekStartKey)?.promise === promise) {
      fairnessCache.set(weekStartKey, {
        promise: Promise.resolve(data),
        expiresAt: Date.now() + FAIRNESS_CACHE_TTL_MS,
      });
    }
    return data;
  });
  promise.catch(() => {
    if (fairnessCache.get(weekStartKey)?.promise === promise) {
      fairnessCache.delete(weekStartKey);
    }
  });
  fairnessCache.set(weekStartKey, { promise, expiresAt: 0 });
  return promise;
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

function escapeCsv(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function exportSubstitutionsCsv(dateKey: string): Promise<string> {
  const list = await loadSubstitutionItems(dateKey);
  const header = [
    "Date",
    "Period",
    "Section",
    "Subject",
    "Absent teacher",
    "Substitute",
    "Status",
    "Reason",
    "Score",
    "Notes",
  ];
  const rows = list.items.map((item) =>
    [
      item.dateKey,
      item.periodNo,
      item.sectionCode,
      item.subjectName,
      item.absentTeacher.fullName,
      item.substituteTeacher?.fullName ?? "",
      item.status,
      item.reason,
      item.score ?? "",
      item.notes,
    ]
      .map(escapeCsv)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

/* Re-export the shape used by other modules without leaking model internals. */
export type { SubstitutionShape };
