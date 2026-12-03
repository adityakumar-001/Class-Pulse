import { Types } from "mongoose";
import {
  ATTENDANCE_STATUS_PRIORITY,
  addDaysToDateKey,
  calculateCampusDuty,
  dateKeyDayOfWeek,
  dateKeyToDate,
  getAcademicYear,
  minutesOfDay,
  parseTimeToMinutes,
  toDateKey,
  type AdminAttendanceBoard,
  type AdminAttendanceBulkInput,
  type AdminAttendanceBulkResult,
  type AdminAttendanceListQuery,
  type AdminAttendanceSummary,
  type AdminAttendanceUpdateResult,
  type AdminAttendanceUpsertInput,
  type AttendanceBoardItem,
  type AttendanceCheckInResult,
  type AttendanceCheckOutResult,
  type AttendanceCounts,
  type AttendanceHistoryData,
  type AttendanceMonthDay,
  type AttendanceMonthSummary,
  type AttendanceRecord,
  type AttendanceSource,
  type AttendanceStatus,
  type HolidaySummary,
  type TeacherAttendanceHistoryQuery,
  type TeacherAttendanceToday,
  type TeacherSubjectRef,
} from "@classpulse/shared";
import { emitAttendanceMarked } from "../../realtime/socket.js";
import { logger } from "../../config/logger.js";
import { getRuntimeAttendancePolicy } from "../../config/schoolSettings.js";
import { Holiday, type HolidayDocument } from "../../models/Holiday.js";
import {
  invalidateFairnessCache,
  releaseTeacherCover,
  syncCoverAfterAttendance,
} from "../substitutions/substitution.service.js";
import { Subject } from "../../models/Subject.js";
import { TeacherAttendance, type TeacherAttendanceShape } from "../../models/TeacherAttendance.js";
import { TeacherProfile } from "../../models/TeacherProfile.js";
import { User } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";

interface AttendanceLike extends TeacherAttendanceShape {
  _id: Types.ObjectId;
}

interface TeacherInfo {
  id: string;
  objectId: Types.ObjectId;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  employeeCode: string | null;
  mainSubject: TeacherSubjectRef | null;
}

export interface AdminAttendanceMutation extends AdminAttendanceUpdateResult {
  teacherName: string;
}

const ACTIVE_DUTY_STATUSES: AttendanceStatus[] = ["present", "late", "half_day"];

function nowKey(): string {
  return toDateKey(new Date());
}

function assertDateKey(dateKey: string): void {
  const parts = dateKey.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw AppError.badRequest("Use a real calendar date.", "INVALID_DATE");
  }
}

function assertNotFuture(dateKey: string): void {
  assertDateKey(dateKey);
  if (dateKey > nowKey()) {
    throw AppError.badRequest("Attendance cannot be marked for a future date.", "FUTURE_DATE");
  }
}

function assertRange(from: string, to: string): void {
  assertDateKey(from);
  assertDateKey(to);
  if (from > to) {
    throw AppError.badRequest("The start date must be before the end date.", "INVALID_DATE_RANGE");
  }
}

function toRecord(record: AttendanceLike): AttendanceRecord {
  return {
    id: record._id.toString(),
    teacherId: record.teacherId.toString(),
    dateKey: record.dateKey,
    academicYear: record.academicYear,
    status: record.status,
    checkInAt: record.checkInAt ? record.checkInAt.toISOString() : null,
    checkOutAt: record.checkOutAt ? record.checkOutAt.toISOString() : null,
    campusMinutes: record.campusMinutes,
    breakMinutes: record.breakMinutes,
    dutyMinutes: record.dutyMinutes,
    shortDuty: record.shortDuty,
    source: record.source,
    markedBy: record.markedBy ? record.markedBy.toString() : null,
    markedByName: record.markedByName || null,
    note: record.note,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toHoliday(document: HolidayDocument): HolidaySummary {
  return {
    id: document._id.toString(),
    dateKey: document.dateKey,
    name: document.name,
    academicYear: document.academicYear,
  };
}

function emptyCounts(total = 0): AttendanceCounts {
  return {
    total,
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    leave: 0,
    notMarked: total,
    shortDuty: 0,
    checkedIn: 0,
    checkedOut: 0,
  };
}

function buildCounts(totalTeachers: number, records: AttendanceLike[]): AttendanceCounts {
  const counts = emptyCounts(totalTeachers);
  let marked = 0;

  for (const record of records) {
    marked += 1;
    switch (record.status) {
      case "present":
        counts.present += 1;
        break;
      case "absent":
        counts.absent += 1;
        break;
      case "late":
        counts.late += 1;
        break;
      case "half_day":
        counts.halfDay += 1;
        break;
      case "leave":
        counts.leave += 1;
        break;
      default:
        break;
    }

    if (record.checkInAt) counts.checkedIn += 1;
    if (record.checkOutAt) counts.checkedOut += 1;
    if (record.shortDuty) counts.shortDuty += 1;
  }

  counts.notMarked = Math.max(0, totalTeachers - marked);
  return counts;
}

async function loadActiveTeachers(): Promise<TeacherInfo[]> {
  const users = await User.find({ role: "teacher", status: "active" }).sort({ fullName: 1 }).lean();

  const userIds = users.map((user) => user._id);
  const profiles = await TeacherProfile.find({ userId: { $in: userIds } }).lean();
  const profileByUser = new Map(profiles.map((profile) => [profile.userId.toString(), profile]));

  const subjectIds = [
    ...new Set(
      profiles
        .map((profile) => profile.mainSubjectId?.toString())
        .filter((id): id is string => Boolean(id)),
    ),
  ].map((id) => new Types.ObjectId(id));
  const subjects = await Subject.find({ _id: { $in: subjectIds } }).lean();
  const subjectById = new Map(subjects.map((subject) => [subject._id.toString(), subject]));

  return users.map((user) => {
    const profile = profileByUser.get(user._id.toString());
    const subject = profile?.mainSubjectId
      ? subjectById.get(profile.mainSubjectId.toString())
      : undefined;

    return {
      id: user._id.toString(),
      objectId: user._id,
      fullName: user.fullName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      employeeCode: profile?.employeeCode ?? null,
      mainSubject: subject
        ? {
            id: subject._id.toString(),
            key: subject.key,
            name: subject.name,
            shortName: subject.shortName,
            color: subject.color,
          }
        : null,
    };
  });
}

async function getHoliday(dateKey: string): Promise<HolidayDocument | null> {
  return Holiday.findOne({ dateKey });
}

async function getHolidayMap(from: string, to: string): Promise<Map<string, HolidaySummary>> {
  const holidays = await Holiday.find({ dateKey: { $gte: from, $lte: to } }).lean();
  return new Map(
    holidays.map((holiday) => [
      holiday.dateKey,
      {
        id: holiday._id.toString(),
        dateKey: holiday.dateKey,
        name: holiday.name,
        academicYear: holiday.academicYear,
      },
    ]),
  );
}

function isWorkingDay(dateKey: string, holiday: HolidaySummary | null): boolean {
  const dayOfWeek = dateKeyDayOfWeek(dateKey);
  return dayOfWeek >= 1 && dayOfWeek <= 6 && !holiday;
}

function boardItem(teacher: TeacherInfo, record: AttendanceLike | null): AttendanceBoardItem {
  return {
    teacherId: teacher.id,
    fullName: teacher.fullName,
    email: teacher.email,
    employeeCode: teacher.employeeCode,
    avatarUrl: teacher.avatarUrl,
    mainSubject: teacher.mainSubject,
    attendanceId: record?._id.toString() ?? null,
    status: record?.status ?? "not_marked",
    checkInAt: record?.checkInAt ? record.checkInAt.toISOString() : null,
    checkOutAt: record?.checkOutAt ? record.checkOutAt.toISOString() : null,
    campusMinutes: record?.campusMinutes ?? 0,
    breakMinutes: record?.breakMinutes ?? 0,
    dutyMinutes: record?.dutyMinutes ?? 0,
    shortDuty: record?.shortDuty ?? false,
    source: record?.source ?? "system",
    markedByName: record?.markedByName || null,
    note: record?.note ?? "",
    updatedAt: record?.updatedAt ? record.updatedAt.toISOString() : null,
  };
}

async function activeRecordsForDate(dateKey: string): Promise<AttendanceLike[]> {
  const teacherIds = await User.find({ role: "teacher", status: "active" }).distinct("_id");
  return TeacherAttendance.find({ dateKey, teacherId: { $in: teacherIds } }).lean();
}

export async function getAdminAttendanceSummary(
  dateKeyInput?: string,
): Promise<AdminAttendanceSummary> {
  const dateKey = dateKeyInput ?? nowKey();
  assertDateKey(dateKey);

  const [teachers, records, holidayDocument] = await Promise.all([
    loadActiveTeachers(),
    activeRecordsForDate(dateKey),
    getHoliday(dateKey),
  ]);
  const holiday = holidayDocument ? toHoliday(holidayDocument) : null;

  return {
    dateKey,
    dayOfWeek: dateKeyDayOfWeek(dateKey),
    isWorkingDay: isWorkingDay(dateKey, holiday),
    isHoliday: Boolean(holiday),
    holiday,
    summary: buildCounts(teachers.length, records),
  };
}

export async function getAdminAttendanceBoard(
  query: AdminAttendanceListQuery,
): Promise<AdminAttendanceBoard> {
  const dateKey = query.dateKey ?? nowKey();
  assertDateKey(dateKey);

  const [teachers, records, holidayDocument] = await Promise.all([
    loadActiveTeachers(),
    TeacherAttendance.find({ dateKey }).lean(),
    getHoliday(dateKey),
  ]);
  const holiday = holidayDocument ? toHoliday(holidayDocument) : null;
  const activeIds = new Set(teachers.map((teacher) => teacher.id));
  const activeRecords = records.filter((record) => activeIds.has(record.teacherId.toString()));
  const recordByTeacher = new Map(
    activeRecords.map((record) => [record.teacherId.toString(), record]),
  );

  const summary = buildCounts(teachers.length, activeRecords);
  const search = query.search?.toLowerCase();
  const items = teachers
    .map((teacher) => boardItem(teacher, recordByTeacher.get(teacher.id) ?? null))
    .filter((item) => {
      if (query.status !== "all" && item.status !== query.status) return false;
      if (!search) return true;
      return (
        item.fullName.toLowerCase().includes(search) ||
        item.email.toLowerCase().includes(search) ||
        (item.employeeCode ?? "").toLowerCase().includes(search)
      );
    })
    .sort((a, b) => {
      const priorityDiff =
        ATTENDANCE_STATUS_PRIORITY[a.status] - ATTENDANCE_STATUS_PRIORITY[b.status] ||
        a.fullName.localeCompare(b.fullName);
      return priorityDiff;
    });

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);
  const start = (page - 1) * query.limit;

  return {
    dateKey,
    dayOfWeek: dateKeyDayOfWeek(dateKey),
    isWorkingDay: isWorkingDay(dateKey, holiday),
    isHoliday: Boolean(holiday),
    holiday,
    summary,
    items: items.slice(start, start + query.limit),
    total,
    page,
    limit: query.limit,
    totalPages,
    generatedAt: new Date().toISOString(),
  };
}

interface AdminEntryContext {
  teacherId: Types.ObjectId;
  teacherName: string;
  dateKey: string;
  status: AttendanceStatus;
  note?: string;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  dutyMinutes?: number;
  adminId: Types.ObjectId;
  adminName: string;
}

function defaultLateCheckIn(dateKey: string): Date {
  const cutoff = parseTimeToMinutes(getRuntimeAttendancePolicy().cutoff) + 15;
  const hours = Math.floor(cutoff / 60);
  const minutes = cutoff % 60;
  return dateKeyToDate(
    dateKey,
    `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
  );
}

async function applyAdminEntry(context: AdminEntryContext): Promise<AttendanceLike | null> {
  const existing = await TeacherAttendance.findOne({
    teacherId: context.teacherId,
    dateKey: context.dateKey,
  });

  if (context.status === "not_marked") {
    if (existing) {
      await existing.deleteOne();
      emitAttendanceMarked({
        teacherId: context.teacherId.toString(),
        dateKey: context.dateKey,
        status: "not_marked",
        source: "admin",
        updatedAt: new Date().toISOString(),
      });
    }
    return null;
  }

  const providedIn =
    context.checkInAt !== undefined && context.checkInAt !== null
      ? new Date(context.checkInAt)
      : null;
  const providedOut =
    context.checkOutAt !== undefined && context.checkOutAt !== null
      ? new Date(context.checkOutAt)
      : null;
  const hasProvidedIn = context.checkInAt !== undefined;
  const hasProvidedOut = context.checkOutAt !== undefined;

  let checkInAt = hasProvidedIn ? providedIn : (existing?.checkInAt ?? null);
  let checkOutAt = hasProvidedOut ? providedOut : (existing?.checkOutAt ?? null);

  if (context.status === "absent" || context.status === "leave") {
    checkInAt = null;
    checkOutAt = null;
  } else {
    if (context.status === "present") {
      if (!checkInAt)
        checkInAt = dateKeyToDate(context.dateKey, getRuntimeAttendancePolicy().dayStart);
      if (!checkOutAt)
        checkOutAt = dateKeyToDate(context.dateKey, getRuntimeAttendancePolicy().dayEnd);
    } else if (context.status === "late") {
      if (!checkInAt) checkInAt = defaultLateCheckIn(context.dateKey);
      if (!checkOutAt)
        checkOutAt = dateKeyToDate(context.dateKey, getRuntimeAttendancePolicy().dayEnd);
    } else if (context.status === "half_day") {
      if (!checkInAt)
        checkInAt = dateKeyToDate(context.dateKey, getRuntimeAttendancePolicy().dayStart);
      if (!checkOutAt) checkOutAt = dateKeyToDate(context.dateKey, "12:00");
    }
  }

  if (checkInAt && checkOutAt && checkOutAt.getTime() <= checkInAt.getTime()) {
    throw AppError.badRequest("Check-out must be after check-in.", "INVALID_TIME_RANGE");
  }

  const breakdown =
    checkInAt && checkOutAt
      ? calculateCampusDuty(checkInAt, checkOutAt, getRuntimeAttendancePolicy())
      : { campusMinutes: 0, breakMinutes: 0, dutyMinutes: 0 };
  const dutyMinutes = context.dutyMinutes ?? breakdown.dutyMinutes;
  const shortDuty =
    ACTIVE_DUTY_STATUSES.includes(context.status) &&
    dutyMinutes < getRuntimeAttendancePolicy().requiredDutyMinutes;
  const source: AttendanceSource = context.status === "leave" ? "leave" : "admin";

  const document = await TeacherAttendance.findOneAndUpdate(
    { teacherId: context.teacherId, dateKey: context.dateKey },
    {
      $set: {
        academicYear: getAcademicYear(dateKeyToDate(context.dateKey, "12:00")),
        status: context.status,
        checkInAt,
        checkOutAt,
        campusMinutes: breakdown.campusMinutes,
        breakMinutes: breakdown.breakMinutes,
        dutyMinutes,
        shortDuty,
        source,
        markedBy: context.adminId,
        markedByName: context.adminName,
        note: context.note ?? existing?.note ?? "",
        leaveRequestId: context.status === "leave" ? (existing?.leaveRequestId ?? null) : null,
      },
      $setOnInsert: { locked: false },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );

  const record = document.toObject() as AttendanceLike;
  emitAttendanceMarked({
    teacherId: context.teacherId.toString(),
    dateKey: context.dateKey,
    status: context.status,
    source,
    updatedAt: new Date().toISOString(),
  });

  return record;
}

async function findActiveTeacher(teacherId: string): Promise<TeacherInfo> {
  const user = await User.findOne({ _id: teacherId, role: "teacher", status: "active" });
  if (!user) {
    throw AppError.notFound("This active teacher could not be found.", "TEACHER_NOT_FOUND");
  }

  const profile = await TeacherProfile.findOne({ userId: user._id }).lean();
  const subject = profile?.mainSubjectId
    ? await Subject.findById(profile.mainSubjectId).lean()
    : null;

  return {
    id: user._id.toString(),
    objectId: user._id,
    fullName: user.fullName,
    email: user.email,
    avatarUrl: user.avatarUrl,
    employeeCode: profile?.employeeCode ?? null,
    mainSubject: subject
      ? {
          id: subject._id.toString(),
          key: subject.key,
          name: subject.name,
          shortName: subject.shortName,
          color: subject.color,
        }
      : null,
  };
}

function mutationMessage(status: AttendanceStatus, teacherName: string, dateKey: string): string {
  if (status === "not_marked") {
    return `Attendance cleared for ${teacherName} on ${dateKey}.`;
  }
  return `${teacherName} marked ${status.replace("_", " ")} for ${dateKey}.`;
}

/**
 * Cover is a side effect of attendance and must never fail the attendance
 * write. Failures are logged so the admin can retry from the cover board.
 */
async function safeCoverSync(input: {
  dateKey: string;
  teacherIds: string[];
  force?: boolean;
}): Promise<{ created: number; uncovered: number }> {
  try {
    const result = await syncCoverAfterAttendance(input);
    return { created: result.created, uncovered: result.uncovered };
  } catch (error) {
    logger.error({ err: error, dateKey: input.dateKey }, "Cover generation failed");
    return { created: 0, uncovered: 0 };
  }
}

async function safeReleaseCover(teacherId: string, dateKey: string): Promise<void> {
  try {
    await releaseTeacherCover(teacherId, dateKey);
  } catch (error) {
    logger.error({ err: error, teacherId, dateKey }, "Cover release failed");
  }
}

export async function upsertAdminAttendance(
  teacherId: string,
  input: AdminAttendanceUpsertInput,
  admin: { id: string; fullName: string },
): Promise<AdminAttendanceMutation> {
  assertNotFuture(input.dateKey);
  const teacher = await findActiveTeacher(teacherId);

  const record = await applyAdminEntry({
    teacherId: teacher.objectId,
    teacherName: teacher.fullName,
    dateKey: input.dateKey,
    status: input.status,
    note: input.note,
    checkInAt: input.checkInAt,
    checkOutAt: input.checkOutAt,
    dutyMinutes: input.dutyMinutes,
    adminId: new Types.ObjectId(admin.id),
    adminName: admin.fullName,
  });
  const summary = await getAdminAttendanceSummary(input.dateKey);
  const needsCover = input.status === "absent" || input.status === "leave";
  const cover = needsCover
    ? await safeCoverSync({ dateKey: input.dateKey, teacherIds: [teacher.id] })
    : { created: 0, uncovered: 0 };
  if (!needsCover) {
    await safeReleaseCover(teacher.id, input.dateKey);
  }
  invalidateFairnessCache(input.dateKey);

  return {
    dateKey: input.dateKey,
    record: record ? toRecord(record) : null,
    summary: summary.summary,
    substitutionsCreated: cover.created,
    uncoveredSlots: cover.uncovered,
    message: mutationMessage(input.status, teacher.fullName, input.dateKey),
    teacherName: teacher.fullName,
  };
}

export async function bulkAdminAttendance(
  input: AdminAttendanceBulkInput,
  admin: { id: string; fullName: string },
): Promise<AdminAttendanceBulkResult> {
  assertNotFuture(input.dateKey);

  const uniqueIds = [...new Set(input.entries.map((entry) => entry.teacherId))];
  const teachers = await User.find({
    _id: { $in: uniqueIds },
    role: "teacher",
    status: "active",
  })
    .select("_id fullName")
    .lean();
  const teacherById = new Map(teachers.map((teacher) => [teacher._id.toString(), teacher]));

  const missing = uniqueIds.filter((id) => !teacherById.has(id));
  if (missing.length > 0) {
    throw AppError.badRequest(
      `${missing.length} teacher${missing.length === 1 ? "" : "s"} in this bulk update are not active.`,
      "TEACHER_NOT_FOUND",
    );
  }

  const absentTeacherIds: string[] = [];
  const availableTeacherIds: string[] = [];
  for (const entry of input.entries) {
    const teacher = teacherById.get(entry.teacherId);
    if (!teacher) continue;
    await applyAdminEntry({
      teacherId: teacher._id,
      teacherName: teacher.fullName,
      dateKey: input.dateKey,
      status: entry.status,
      note: entry.note,
      adminId: new Types.ObjectId(admin.id),
      adminName: admin.fullName,
    });
    if (entry.status === "absent" || entry.status === "leave") {
      absentTeacherIds.push(entry.teacherId);
    } else {
      availableTeacherIds.push(entry.teacherId);
    }
  }

  const cover = await safeCoverSync({
    dateKey: input.dateKey,
    teacherIds: absentTeacherIds,
  });
  for (const teacherId of availableTeacherIds) {
    await safeReleaseCover(teacherId, input.dateKey);
  }
  invalidateFairnessCache(input.dateKey);

  const summary = await getAdminAttendanceSummary(input.dateKey);
  return {
    dateKey: input.dateKey,
    updated: input.entries.length,
    summary: summary.summary,
    substitutionsCreated: cover.created,
    uncoveredSlots: cover.uncovered,
    message: `${input.entries.length} attendance record${input.entries.length === 1 ? "" : "s"} updated for ${input.dateKey}.`,
  };
}

export async function recalculateAttendanceDuty(
  teacherId: string,
  dateKey: string,
  admin: { id: string; fullName: string },
): Promise<AdminAttendanceMutation> {
  assertDateKey(dateKey);
  const teacher = await findActiveTeacher(teacherId);
  const record = await TeacherAttendance.findOne({ teacherId, dateKey });
  if (!record) {
    throw AppError.notFound(
      "No attendance record exists for this teacher and date.",
      "ATTENDANCE_NOT_FOUND",
    );
  }
  if (!record.checkInAt || !record.checkOutAt) {
    throw AppError.badRequest(
      "Add both check-in and check-out times before recalculating duty.",
      "MISSING_TIMESTAMPS",
    );
  }

  const breakdown = calculateCampusDuty(
    record.checkInAt,
    record.checkOutAt,
    getRuntimeAttendancePolicy(),
  );
  record.campusMinutes = breakdown.campusMinutes;
  record.breakMinutes = breakdown.breakMinutes;
  record.dutyMinutes = breakdown.dutyMinutes;
  record.shortDuty =
    ACTIVE_DUTY_STATUSES.includes(record.status) &&
    breakdown.dutyMinutes < getRuntimeAttendancePolicy().requiredDutyMinutes;
  record.source = "admin";
  record.markedBy = new Types.ObjectId(admin.id);
  record.markedByName = admin.fullName;
  await record.save();

  emitAttendanceMarked({
    teacherId: teacher.id,
    dateKey,
    status: record.status,
    source: "admin",
    updatedAt: new Date().toISOString(),
  });
  invalidateFairnessCache(dateKey);

  const summary = await getAdminAttendanceSummary(dateKey);
  return {
    dateKey,
    record: toRecord(record.toObject() as AttendanceLike),
    summary: summary.summary,
    substitutionsCreated: 0,
    uncoveredSlots: 0,
    message: `Duty recalculated for ${teacher.fullName}.`,
    teacherName: teacher.fullName,
  };
}

export async function getTeacherAttendanceToday(
  teacherId: string,
): Promise<TeacherAttendanceToday> {
  const dateKey = nowKey();
  const [record, holidayDocument] = await Promise.all([
    TeacherAttendance.findOne({ teacherId, dateKey }).lean(),
    getHoliday(dateKey),
  ]);
  const holiday = holidayDocument ? toHoliday(holidayDocument) : null;
  const workingDay = isWorkingDay(dateKey, holiday);
  const status = record?.status ?? "not_marked";
  const currentMinutes = minutesOfDay(new Date());

  let reason: string | null = null;
  let canCheckIn = workingDay && !record?.checkInAt;
  if (!workingDay) {
    canCheckIn = false;
    reason = holiday ? `Holiday: ${holiday.name}.` : "Sunday is not a working day.";
  } else if (status === "leave") {
    canCheckIn = false;
    reason = "You are on approved leave today.";
  } else if (status === "absent") {
    canCheckIn = false;
    reason = "The admin has marked you absent today.";
  } else if (record?.checkInAt) {
    canCheckIn = false;
    reason = record.checkOutAt ? "Your campus day is complete." : "You are already checked in.";
  } else if (currentMinutes < parseTimeToMinutes(getRuntimeAttendancePolicy().checkInOpens)) {
    canCheckIn = false;
    reason = `Check-in opens at ${getRuntimeAttendancePolicy().checkInOpens}.`;
  } else if (currentMinutes > parseTimeToMinutes(getRuntimeAttendancePolicy().dayEnd)) {
    canCheckIn = false;
    reason = `The campus day ended at ${getRuntimeAttendancePolicy().dayEnd}. Ask the admin to mark you present.`;
  }

  return {
    dateKey,
    dayOfWeek: dateKeyDayOfWeek(dateKey),
    isWorkingDay: workingDay,
    isHoliday: Boolean(holiday),
    holiday,
    record: record ? toRecord(record) : null,
    status,
    canCheckIn,
    canCheckOut: Boolean(record?.checkInAt && !record?.checkOutAt),
    reason,
    serverTime: new Date().toISOString(),
  };
}

export async function checkInTeacher(teacherId: string): Promise<AttendanceCheckInResult> {
  const dateKey = nowKey();
  const holidayDocument = await getHoliday(dateKey);
  const holiday = holidayDocument ? toHoliday(holidayDocument) : null;
  if (!isWorkingDay(dateKey, holiday)) {
    throw AppError.badRequest(
      holiday ? `Today is a holiday: ${holiday.name}.` : "Today is not a working day.",
      "NON_WORKING_DAY",
    );
  }

  const now = new Date();
  const currentMinutes = minutesOfDay(now);
  if (
    currentMinutes < parseTimeToMinutes(getRuntimeAttendancePolicy().checkInOpens) ||
    currentMinutes > parseTimeToMinutes(getRuntimeAttendancePolicy().dayEnd)
  ) {
    throw AppError.badRequest(
      `Check-in is open from ${getRuntimeAttendancePolicy().checkInOpens} to ${getRuntimeAttendancePolicy().dayEnd}.`,
      "OUTSIDE_SCHOOL_HOURS",
    );
  }

  const existing = await TeacherAttendance.findOne({
    teacherId: new Types.ObjectId(teacherId),
    dateKey,
  });

  if (existing) {
    if (existing.status === "leave") {
      throw AppError.conflict("You are on approved leave today.", "ON_LEAVE");
    }
    if (existing.status === "absent") {
      throw AppError.conflict(
        "The admin has marked you absent today. Contact the office to correct it.",
        "MARKED_ABSENT",
      );
    }
    if (existing.checkInAt) {
      return {
        record: toRecord(existing.toObject() as AttendanceLike),
        alreadyCheckedIn: true,
        serverTime: now.toISOString(),
      };
    }
  }

  const status: AttendanceStatus =
    currentMinutes > parseTimeToMinutes(getRuntimeAttendancePolicy().cutoff) ? "late" : "present";
  const document = await TeacherAttendance.findOneAndUpdate(
    { teacherId: new Types.ObjectId(teacherId), dateKey },
    {
      $set: {
        academicYear: getAcademicYear(now),
        status,
        checkInAt: now,
        checkOutAt: null,
        campusMinutes: 0,
        breakMinutes: 0,
        dutyMinutes: 0,
        shortDuty: false,
        source: "self",
        markedBy: null,
        markedByName: "",
        note: existing?.note ?? "",
      },
      $setOnInsert: { locked: false },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  if (!document) {
    throw new Error("Attendance check-in did not return a record.");
  }

  const record = document.toObject() as AttendanceLike;
  emitAttendanceMarked({
    teacherId,
    dateKey,
    status,
    source: "self",
    updatedAt: now.toISOString(),
  });
  invalidateFairnessCache(dateKey);

  return {
    record: toRecord(record),
    alreadyCheckedIn: false,
    serverTime: now.toISOString(),
  };
}

export async function checkOutTeacher(teacherId: string): Promise<AttendanceCheckOutResult> {
  const dateKey = nowKey();
  const record = await TeacherAttendance.findOne({
    teacherId: new Types.ObjectId(teacherId),
    dateKey,
  });
  if (!record || !record.checkInAt) {
    throw AppError.badRequest("Check in before checking out.", "NOT_CHECKED_IN");
  }
  if (record.checkOutAt) {
    return {
      record: toRecord(record.toObject() as AttendanceLike),
      alreadyCheckedOut: true,
      serverTime: new Date().toISOString(),
    };
  }

  const now = new Date();
  if (now.getTime() <= record.checkInAt.getTime()) {
    throw AppError.badRequest("Check-out must be after check-in.", "INVALID_TIME_RANGE");
  }

  const breakdown = calculateCampusDuty(record.checkInAt, now, getRuntimeAttendancePolicy());
  record.checkOutAt = now;
  record.campusMinutes = breakdown.campusMinutes;
  record.breakMinutes = breakdown.breakMinutes;
  record.dutyMinutes = breakdown.dutyMinutes;
  record.shortDuty =
    ACTIVE_DUTY_STATUSES.includes(record.status) &&
    breakdown.dutyMinutes < getRuntimeAttendancePolicy().requiredDutyMinutes;
  await record.save();

  emitAttendanceMarked({
    teacherId,
    dateKey,
    status: record.status,
    source: record.source,
    updatedAt: now.toISOString(),
  });
  invalidateFairnessCache(dateKey);

  return {
    record: toRecord(record.toObject() as AttendanceLike),
    alreadyCheckedOut: false,
    serverTime: now.toISOString(),
  };
}

export async function getTeacherAttendanceHistory(
  teacherId: string,
  query: TeacherAttendanceHistoryQuery,
): Promise<AttendanceHistoryData> {
  const to = query.to ?? nowKey();
  const from = query.from ?? addDaysToDateKey(to, -29);
  assertRange(from, to);

  const filter = {
    teacherId: new Types.ObjectId(teacherId),
    dateKey: { $gte: from, $lte: to },
  };
  const [records, total] = await Promise.all([
    TeacherAttendance.find(filter)
      .sort({ dateKey: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    TeacherAttendance.countDocuments(filter),
  ]);

  return {
    items: records.map((record) => toRecord(record)),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

function monthBounds(month: string): { first: string; last: string } {
  const parts = month.split("-");
  const year = Number(parts[0] ?? 0);
  const monthNumber = Number(parts[1] ?? 1);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    first: `${month}-01`,
    last: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

export async function getTeacherAttendanceMonth(
  teacherId: string,
  monthInput?: string,
): Promise<AttendanceMonthSummary> {
  const todayDateKey = nowKey();
  const month = monthInput ?? todayDateKey.slice(0, 7);
  const { first, last } = monthBounds(month);

  const [records, holidayMap] = await Promise.all([
    TeacherAttendance.find({
      teacherId: new Types.ObjectId(teacherId),
      dateKey: { $gte: first, $lte: last },
    })
      .sort({ dateKey: 1 })
      .lean(),
    getHolidayMap(first, last),
  ]);
  const recordByDate = new Map(records.map((record) => [record.dateKey, record]));

  const days: AttendanceMonthDay[] = [];
  const dayCount = Number(last.slice(8, 10));
  for (let day = 1; day <= dayCount; day += 1) {
    const dateKey = `${month}-${String(day).padStart(2, "0")}`;
    const record = recordByDate.get(dateKey);
    const holiday = holidayMap.get(dateKey) ?? null;
    days.push({
      dateKey,
      dayOfWeek: dateKeyDayOfWeek(dateKey),
      isWorkingDay: isWorkingDay(dateKey, holiday),
      isHoliday: Boolean(holiday),
      holidayName: holiday?.name ?? null,
      isFuture: dateKey > todayDateKey,
      status: record?.status ?? "not_marked",
      checkInAt: record?.checkInAt ? record.checkInAt.toISOString() : null,
      checkOutAt: record?.checkOutAt ? record.checkOutAt.toISOString() : null,
      campusMinutes: record?.campusMinutes ?? 0,
      breakMinutes: record?.breakMinutes ?? 0,
      dutyMinutes: record?.dutyMinutes ?? 0,
      shortDuty: record?.shortDuty ?? false,
      note: record?.note ?? "",
    });
  }

  const counts = {
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    leave: 0,
    notMarked: 0,
    workingDays: 0,
    markedDays: records.length,
    shortDutyDays: 0,
    compliantDays: 0,
  };
  let campusMinutes = 0;
  let breakMinutes = 0;
  let dutyMinutes = 0;

  for (const day of days) {
    if (day.isWorkingDay) {
      counts.workingDays += 1;
    }
    if (day.isFuture) continue;

    const record = recordByDate.get(day.dateKey);
    if (record) {
      if (record.status === "present") counts.present += 1;
      else if (record.status === "absent") counts.absent += 1;
      else if (record.status === "late") counts.late += 1;
      else if (record.status === "half_day") counts.halfDay += 1;
      else if (record.status === "leave") counts.leave += 1;
      else counts.notMarked += 1;

      campusMinutes += record.campusMinutes;
      breakMinutes += record.breakMinutes;
      dutyMinutes += record.dutyMinutes;
      if (record.shortDuty) counts.shortDutyDays += 1;
      if (
        ACTIVE_DUTY_STATUSES.includes(record.status) &&
        record.dutyMinutes >= getRuntimeAttendancePolicy().requiredDutyMinutes
      ) {
        counts.compliantDays += 1;
      }
    } else if (day.isWorkingDay && !day.isHoliday) {
      counts.notMarked += 1;
    }
  }

  const activeDutyDays = counts.compliantDays + counts.shortDutyDays;
  const expectedDutyMinutes = activeDutyDays * getRuntimeAttendancePolicy().requiredDutyMinutes;
  const complianceRate =
    activeDutyDays > 0 ? Math.round((counts.compliantDays / activeDutyDays) * 100) : 0;

  return {
    month,
    monthLabel: new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: getRuntimeAttendancePolicy().timezone,
    }).format(dateKeyToDate(first, "12:00")),
    days,
    counts,
    totals: {
      campusMinutes,
      breakMinutes,
      dutyMinutes,
      expectedDutyMinutes,
      complianceRate,
    },
    todayDateKey,
  };
}

export async function listHolidays(from?: string, to?: string): Promise<HolidaySummary[]> {
  const filter: Record<string, unknown> = {};
  if (from || to) {
    filter.dateKey = {
      ...(from ? { $gte: from } : {}),
      ...(to ? { $lte: to } : {}),
    };
  }
  const holidays = await Holiday.find(filter).sort({ dateKey: 1 }).lean();
  return holidays.map((holiday) => ({
    id: holiday._id.toString(),
    dateKey: holiday.dateKey,
    name: holiday.name,
    academicYear: holiday.academicYear,
  }));
}

export async function createHoliday(
  input: { dateKey: string; name: string },
  adminId: string,
): Promise<HolidaySummary> {
  assertDateKey(input.dateKey);
  const existing = await Holiday.findOne({ dateKey: input.dateKey });
  if (existing) {
    throw AppError.conflict("A holiday already exists on this date.", "HOLIDAY_EXISTS");
  }

  const document = await Holiday.create({
    dateKey: input.dateKey,
    name: input.name,
    academicYear: getAcademicYear(dateKeyToDate(input.dateKey, "12:00")),
    createdBy: new Types.ObjectId(adminId),
  });
  return toHoliday(document);
}

export async function deleteHoliday(id: string): Promise<HolidaySummary> {
  const document = await Holiday.findByIdAndDelete(id);
  if (!document) {
    throw AppError.notFound("This holiday could not be found.", "HOLIDAY_NOT_FOUND");
  }
  return toHoliday(document);
}

function csvValue(value: string | number | boolean | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function formatCsvTime(value: Date | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: getRuntimeAttendancePolicy().timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(value);
}

export async function exportAttendanceCsv(fromInput?: string, toInput?: string): Promise<string> {
  const to = toInput ?? nowKey();
  const from = fromInput ?? `${to.slice(0, 7)}-01`;
  assertRange(from, to);

  const records = await TeacherAttendance.find({
    dateKey: { $gte: from, $lte: to },
  })
    .sort({ dateKey: 1 })
    .lean();
  const teacherIds = [...new Set(records.map((record) => record.teacherId.toString()))].map(
    (id) => new Types.ObjectId(id),
  );
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: teacherIds } })
      .select("_id fullName")
      .lean(),
    TeacherProfile.find({ userId: { $in: teacherIds } })
      .select("userId employeeCode")
      .lean(),
  ]);
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  const profileByUser = new Map(profiles.map((profile) => [profile.userId.toString(), profile]));

  const lines = [
    [
      "Date",
      "Teacher",
      "Employee ID",
      "Status",
      "Check-in",
      "Check-out",
      "Campus minutes",
      "Break minutes",
      "Duty minutes",
      "Short duty",
      "Source",
      "Note",
    ]
      .map(csvValue)
      .join(","),
  ];

  for (const record of records) {
    const teacherId = record.teacherId.toString();
    lines.push(
      [
        record.dateKey,
        userById.get(teacherId)?.fullName ?? "Unknown teacher",
        profileByUser.get(teacherId)?.employeeCode ?? "",
        record.status,
        formatCsvTime(record.checkInAt),
        formatCsvTime(record.checkOutAt),
        record.campusMinutes,
        record.breakMinutes,
        record.dutyMinutes,
        record.shortDuty ? "yes" : "no",
        record.source,
        record.note,
      ]
        .map(csvValue)
        .join(","),
    );
  }

  return lines.join("\r\n");
}
