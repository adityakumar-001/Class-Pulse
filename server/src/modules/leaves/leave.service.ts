import { Types } from "mongoose";
import {
  FAIRNESS_POLICY,
  addDaysToDateKey,
  dateKeyDayOfWeek,
  dateKeyToDate,
  getAcademicYear,
  toDateKey,
  type LeaveCancelResult,
  type LeaveCoverageImpact,
  type LeaveCreateInput,
  type LeaveListData,
  type LeaveListQuery,
  type LeaveRequestItem,
  type LeaveReviewInput,
  type LeaveReviewResult,
  type TeacherLeaveListQuery,
  type TeacherSubjectRef,
} from "@classpulse/shared";
import { emitLeaveEvent } from "../../realtime/socket.js";
import { createNotification, notifyAdmins } from "../notifications/notification.service.js";
import { Holiday } from "../../models/Holiday.js";
import { LeaveRequest } from "../../models/LeaveRequest.js";
import { Subject } from "../../models/Subject.js";
import { TeacherAttendance } from "../../models/TeacherAttendance.js";
import { TeacherProfile } from "../../models/TeacherProfile.js";
import { Timetable } from "../../models/Timetable.js";
import { TimetableSlot } from "../../models/TimetableSlot.js";
import { User } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { generateCoverForDate } from "../substitutions/substitution.service.js";
import { calendarDaysInclusive, countWorkingDays } from "./leave.rules.js";

interface LeaveLike {
  _id: Types.ObjectId;
  teacherId: Types.ObjectId;
  academicYear: string;
  fromDateKey: string;
  toDateKey: string;
  type: "casual" | "sick" | "comp_off" | "other";
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewedBy: Types.ObjectId | null;
  reviewerName: string;
  reviewNote: string;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface UserLike {
  _id: Types.ObjectId;
  fullName: string;
}

interface ProfileLike {
  userId: Types.ObjectId;
  employeeCode: string | null;
  mainSubjectId: Types.ObjectId | null;
}

interface SubjectLike {
  _id: Types.ObjectId;
  key: string;
  name: string;
  shortName: string;
  color: string;
}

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

function assertRange(fromDateKey: string, toDateKey: string): void {
  assertRealDateKey(fromDateKey);
  assertRealDateKey(toDateKey);
  if (fromDateKey > toDateKey) {
    throw AppError.badRequest(
      "The start date must be on or before the end date.",
      "INVALID_DATE_RANGE",
    );
  }
  const days =
    (Date.parse(`${toDateKey}T00:00:00Z`) - Date.parse(`${fromDateKey}T00:00:00Z`)) /
    86_400_000;
  if (days + 1 > FAIRNESS_POLICY.maxLeaveDays) {
    throw AppError.badRequest(
      `Keep leave requests to ${FAIRNESS_POLICY.maxLeaveDays} days or fewer.`,
      "INVALID_DATE_RANGE",
    );
  }
}

export async function workingDatesBetween(fromDateKey: string, toDateKey: string): Promise<string[]> {
  const dates: string[] = [];
  let cursor = fromDateKey;
  while (cursor <= toDateKey) {
    const dayOfWeek = dateKeyDayOfWeek(cursor);
    if (dayOfWeek >= 1 && dayOfWeek <= 6) dates.push(cursor);
    cursor = addDaysToDateKey(cursor, 1);
  }
  const holidays = await Holiday.find({ dateKey: { $in: dates } })
    .select("dateKey")
    .lean();
  const holidayKeys = new Set(holidays.map((holiday) => holiday.dateKey));
  return dates.filter((dateKey) => !holidayKeys.has(dateKey));
}

function subjectRef(subject: SubjectLike | undefined): TeacherSubjectRef | null {
  if (!subject) return null;
  return {
    id: subject._id.toString(),
    key: subject.key,
    name: subject.name,
    shortName: subject.shortName,
    color: subject.color,
  };
}

async function mapsFor(documents: LeaveLike[]): Promise<{
  users: Map<string, UserLike>;
  profiles: Map<string, ProfileLike>;
  subjects: Map<string, SubjectLike>;
}> {
  const teacherIds = [...new Set(documents.map((document) => document.teacherId))];
  const profiles = (await TeacherProfile.find({
    userId: { $in: teacherIds },
  })
    .select("userId employeeCode mainSubjectId")
    .lean()) as ProfileLike[];
  const subjectIds = profiles
    .map((profile) => profile.mainSubjectId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const [users, subjects] = await Promise.all([
    User.find({ _id: { $in: teacherIds } })
      .select("fullName")
      .lean() as Promise<UserLike[]>,
    Subject.find({ _id: { $in: subjectIds } })
      .select("key name shortName color")
      .lean() as Promise<SubjectLike[]>,
  ]);
  return {
    users: new Map(users.map((user) => [user._id.toString(), user])),
    profiles: new Map(profiles.map((profile) => [profile.userId.toString(), profile])),
    subjects: new Map(subjects.map((subject) => [subject._id.toString(), subject])),
  };
}

function toLeaveItem(
  document: LeaveLike,
  maps: {
    users: Map<string, UserLike>;
    profiles: Map<string, ProfileLike>;
    subjects: Map<string, SubjectLike>;
  },
): LeaveRequestItem {
  const teacherId = document.teacherId.toString();
  const profile = maps.profiles.get(teacherId);
  return {
    id: document._id.toString(),
    teacherId,
    teacherName: maps.users.get(teacherId)?.fullName ?? "Teacher",
    employeeCode: profile?.employeeCode ?? null,
    mainSubject: subjectRef(
      profile?.mainSubjectId ? maps.subjects.get(profile.mainSubjectId.toString()) : undefined,
    ),
    fromDateKey: document.fromDateKey,
    toDateKey: document.toDateKey,
    type: document.type,
    reason: document.reason,
    status: document.status,
    calendarDays: calendarDaysInclusive(document.fromDateKey, document.toDateKey),
    workingDays: countWorkingDays(document.fromDateKey, document.toDateKey),
    reviewedBy: document.reviewedBy?.toString() ?? null,
    reviewerName: document.reviewerName || null,
    reviewNote: document.reviewNote,
    reviewedAt: document.reviewedAt ? document.reviewedAt.toISOString() : null,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  };
}

export async function submitLeave(
  teacherId: string,
  input: LeaveCreateInput,
): Promise<LeaveRequestItem> {
  assertRange(input.fromDateKey, input.toDateKey);
  if (input.toDateKey < toDateKey()) {
    throw AppError.badRequest(
      "Leave requests cannot end in the past.",
      "INVALID_DATE_RANGE",
    );
  }
  if (input.fromDateKey < toDateKey()) {
    throw AppError.badRequest(
      "Leave requests cannot start in the past.",
      "INVALID_DATE_RANGE",
    );
  }

  const overlap = await LeaveRequest.findOne({
    teacherId,
    status: { $in: ["pending", "approved"] },
    fromDateKey: { $lte: input.toDateKey },
    toDateKey: { $gte: input.fromDateKey },
  }).lean();
  if (overlap) {
    throw AppError.conflict(
      "You already have a pending or approved request covering these dates.",
      "LEAVE_OVERLAP",
    );
  }

  const document = await LeaveRequest.create({
    teacherId,
    academicYear: getAcademicYear(dateKeyToDate(input.fromDateKey, "12:00")),
    fromDateKey: input.fromDateKey,
    toDateKey: input.toDateKey,
    type: input.type,
    reason: input.reason,
    status: "pending",
  });

  const maps = await mapsFor([document.toObject() as LeaveLike]);
  const item = toLeaveItem(document.toObject() as LeaveLike, maps);
  emitLeaveEvent(
    {
      leaveId: item.id,
      teacherId: item.teacherId,
      teacherName: item.teacherName,
      status: item.status,
      fromDateKey: item.fromDateKey,
      toDateKey: item.toDateKey,
    },
    "submitted",
  );
  await notifyAdmins({
    type: "leave_submitted",
    title: "New leave request",
    body: `${item.teacherName} requested ${item.workingDays} working day${item.workingDays === 1 ? "" : "s"} of leave.`,
    data: { link: "/admin/leaves", leaveId: item.id },
  });
  return item;
}

export async function cancelLeave(
  leaveId: string,
  teacherId: string,
): Promise<LeaveCancelResult> {
  const document = await LeaveRequest.findById(leaveId);
  if (!document) {
    throw AppError.notFound("Leave request not found.", "LEAVE_NOT_FOUND");
  }
  if (document.teacherId.toString() !== teacherId) {
    throw AppError.forbidden("This leave request is not yours.", "NOT_YOUR_LEAVE");
  }
  if (document.status !== "pending") {
    throw AppError.conflict(
      "Only a pending request can be cancelled.",
      "LEAVE_ALREADY_REVIEWED",
    );
  }
  document.status = "cancelled";
  await document.save();
  const maps = await mapsFor([document.toObject() as LeaveLike]);
  const item = toLeaveItem(document.toObject() as LeaveLike, maps);
  emitLeaveEvent(
    {
      leaveId: item.id,
      teacherId: item.teacherId,
      teacherName: item.teacherName,
      status: item.status,
      fromDateKey: item.fromDateKey,
      toDateKey: item.toDateKey,
    },
    "decided",
  );
  return { request: item, message: "Leave request cancelled." };
}

async function listLeavesInternal(
  query: LeaveListQuery | TeacherLeaveListQuery,
  teacherId?: string,
): Promise<LeaveListData> {
  const filter: Record<string, unknown> = {};
  // Aggregation pipelines do not cast strings to ObjectIds, so the counts
  // query needs a real ObjectId even though find() would accept a string.
  if (teacherId) filter.teacherId = new Types.ObjectId(teacherId);
  else if ("teacherId" in query && query.teacherId) {
    filter.teacherId = new Types.ObjectId(query.teacherId);
  }
  if (query.status) filter.status = query.status;
  if ("from" in query && query.from) filter.toDateKey = { $gte: query.from };
  if ("to" in query && query.to) filter.fromDateKey = { $lte: query.to };

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const countsFilter: Record<string, unknown> = { ...filter };
  delete countsFilter.status;

  const [documents, total, grouped] = await Promise.all([
    LeaveRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean() as Promise<LeaveLike[]>,
    LeaveRequest.countDocuments(filter),
    LeaveRequest.aggregate([
      { $match: countsFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]) as Promise<Array<{ _id: string; count: number }>>,
  ]);
  const counts = { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  for (const row of grouped) {
    if (row._id in counts) counts[row._id as keyof typeof counts] = row.count;
  }
  const maps = await mapsFor(documents);
  return {
    items: documents.map((document) => toLeaveItem(document, maps)),
    total,
    page,
    limit,
    counts,
  };
}

export function listLeaves(query: LeaveListQuery): Promise<LeaveListData> {
  return listLeavesInternal(query);
}

export function listTeacherLeaves(
  teacherId: string,
  query: TeacherLeaveListQuery,
): Promise<LeaveListData> {
  return listLeavesInternal(query, teacherId);
}

async function affectedPeriodsFor(teacherId: string, dates: string[]): Promise<number> {
  if (dates.length === 0) return 0;
  const academicYear = getAcademicYear(dateKeyToDate(dates[0]!, "12:00"));
  const timetable = await Timetable.findOne({ academicYear, status: "published" }).lean();
  if (!timetable) return 0;
  const counts = await TimetableSlot.aggregate<{ _id: number; count: number }>([
    { $match: { timetableId: timetable._id, teacherId: new Types.ObjectId(teacherId) } },
    { $group: { _id: "$dayOfWeek", count: { $sum: 1 } } },
  ]);
  const byDay = new Map(counts.map((row) => [row._id, row.count]));
  return dates.reduce(
    (total, dateKey) => total + (byDay.get(dateKeyDayOfWeek(dateKey)) ?? 0),
    0,
  );
}

export async function reviewLeave(
  leaveId: string,
  input: LeaveReviewInput,
  admin: { id: string; fullName: string },
): Promise<LeaveReviewResult> {
  const document = await LeaveRequest.findById(leaveId);
  if (!document) {
    throw AppError.notFound("Leave request not found.", "LEAVE_NOT_FOUND");
  }
  if (document.status !== "pending") {
    throw AppError.conflict(
      "This request has already been reviewed.",
      "LEAVE_ALREADY_REVIEWED",
    );
  }

  const today = toDateKey();
  if (input.status === "approved" && document.fromDateKey < today) {
    throw AppError.badRequest(
      "Leave cannot be approved from a past date. Ask the teacher to resubmit.",
      "CANNOT_APPROVE_PAST_DATE",
    );
  }

  document.status = input.status;
  document.reviewedBy = new Types.ObjectId(admin.id);
  document.reviewerName = admin.fullName;
  document.reviewNote = input.reviewNote?.trim() ?? "";
  document.reviewedAt = new Date();
  await document.save();

  const maps = await mapsFor([document.toObject() as LeaveLike]);
  const request = toLeaveItem(document.toObject() as LeaveLike, maps);
  const impact: LeaveCoverageImpact = {
    workingDays: 0,
    affectedPeriods: 0,
    coverablePeriods: 0,
    uncoveredPeriods: 0,
  };
  let substitutionsCreated = 0;
  let uncoveredSlots = 0;

  if (input.status === "approved") {
    const dates = await workingDatesBetween(document.fromDateKey, document.toDateKey);
    impact.workingDays = dates.length;
    for (const dateKey of dates) {
      await TeacherAttendance.findOneAndUpdate(
        { teacherId: document.teacherId, dateKey },
        {
          $set: {
            academicYear: getAcademicYear(dateKeyToDate(dateKey, "12:00")),
            status: "leave",
            checkInAt: null,
            checkOutAt: null,
            campusMinutes: 0,
            breakMinutes: 0,
            dutyMinutes: 0,
            shortDuty: false,
            source: "leave",
            markedBy: new Types.ObjectId(admin.id),
            markedByName: admin.fullName,
            note: document.reason,
            leaveRequestId: document._id,
          },
        },
        { upsert: true },
      );

      const result = await generateCoverForDate({
        dateKey,
        teacherId: document.teacherId.toString(),
      });
      const own = result.substitutions.filter(
        (substitution) => substitution.absentTeacher.id === document.teacherId.toString(),
      );
      substitutionsCreated += result.created;
      uncoveredSlots += own.filter((substitution) => substitution.status === "uncovered").length;
    }

    impact.affectedPeriods = await affectedPeriodsFor(
      document.teacherId.toString(),
      dates,
    );
    impact.coverablePeriods = Math.max(0, impact.affectedPeriods - uncoveredSlots);
    impact.uncoveredPeriods = uncoveredSlots;
  }

  emitLeaveEvent(
    {
      leaveId: request.id,
      teacherId: request.teacherId,
      teacherName: request.teacherName,
      status: request.status,
      fromDateKey: request.fromDateKey,
      toDateKey: request.toDateKey,
    },
    "decided",
  );
  await createNotification({
    userId: request.teacherId,
    type: "leave_decided",
    title: request.status === "approved" ? "Leave approved" : "Leave not approved",
    body:
      request.status === "approved"
        ? `Your leave for ${request.fromDateKey} to ${request.toDateKey} was approved. ${substitutionsCreated} cover assignment${substitutionsCreated === 1 ? "" : "s"} created.`
        : (request.reviewNote || "Contact the school office if you need more information."),
    data: { link: "/teacher/leaves", leaveId: request.id },
  });

  return {
    request,
    impact,
    substitutionsCreated,
    uncoveredSlots,
    message:
      input.status === "approved"
        ? `Leave approved for ${impact.workingDays} working day${impact.workingDays === 1 ? "" : "s"}; ${substitutionsCreated} cover assignment${substitutionsCreated === 1 ? "" : "s"} created.`
        : "Leave request rejected.",
  };
}
