import type { Request, Response } from "express";
import {
  adminAttendanceBulkSchema,
  adminAttendanceListQuerySchema,
  adminAttendanceUpsertSchema,
  attendanceRangeQuerySchema,
  dateKeySchema,
  holidayCreateSchema,
  holidayRangeQuerySchema,
  teacherAttendanceHistoryQuerySchema,
  teacherAttendanceMonthQuerySchema,
  type AdminAttendanceBulkInput,
  type AdminAttendanceUpsertInput,
  type HolidayCreateInput,
} from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { sendSuccess } from "../../utils/http.js";
import { requireParam } from "../../utils/params.js";
import {
  bulkAdminAttendance,
  checkInTeacher,
  checkOutTeacher,
  createHoliday,
  deleteHoliday,
  exportAttendanceCsv,
  getAdminAttendanceBoard,
  getAdminAttendanceSummary,
  getTeacherAttendanceHistory,
  getTeacherAttendanceMonth,
  getTeacherAttendanceToday,
  listHolidays,
  recalculateAttendanceDuty,
  upsertAdminAttendance,
} from "./attendance.service.js";

function currentUser(req: Request): { id: string; fullName: string } {
  if (!req.user) {
    throw AppError.unauthorized();
  }
  return { id: req.user._id.toString(), fullName: req.user.fullName };
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export async function adminBoard(req: Request, res: Response): Promise<void> {
  const query = adminAttendanceListQuerySchema.parse(req.query);
  sendSuccess(res, await getAdminAttendanceBoard(query));
}

export async function adminSummary(req: Request, res: Response): Promise<void> {
  const dateKey = req.query.dateKey ? dateKeySchema.parse(req.query.dateKey) : undefined;
  sendSuccess(res, await getAdminAttendanceSummary(dateKey));
}

export async function adminUpsert(req: Request, res: Response): Promise<void> {
  const input = adminAttendanceUpsertSchema.parse(req.body) as AdminAttendanceUpsertInput;
  const admin = currentUser(req);
  const result = await upsertAdminAttendance(requireParam(req, "teacherId"), input, admin);

  await writeAuditLog(req, {
    action: `attendance.${input.status}`,
    entityType: "TeacherAttendance",
    entityId: result.record?.id ?? requireParam(req, "teacherId"),
    summary:
      input.status === "not_marked"
        ? `Cleared attendance for ${result.teacherName} on ${input.dateKey}`
        : `Marked ${result.teacherName} ${input.status.replace("_", " ")} on ${input.dateKey}`,
    metadata: {
      dateKey: input.dateKey,
      teacherName: result.teacherName,
      note: input.note ?? null,
      checkInAt: result.record?.checkInAt ?? null,
      checkOutAt: result.record?.checkOutAt ?? null,
      dutyMinutes: result.record?.dutyMinutes ?? null,
    },
  });

  sendSuccess(res, result);
}

export async function adminBulk(req: Request, res: Response): Promise<void> {
  const input = adminAttendanceBulkSchema.parse(req.body) as AdminAttendanceBulkInput;
  const admin = currentUser(req);
  const result = await bulkAdminAttendance(input, admin);

  await writeAuditLog(req, {
    action: "attendance.bulk",
    entityType: "TeacherAttendance",
    entityId: input.dateKey,
    summary: `Bulk attendance for ${input.dateKey}: ${result.updated} entries`,
    metadata: {
      dateKey: input.dateKey,
      entries: input.entries.map((entry) => ({
        teacherId: entry.teacherId,
        status: entry.status,
      })),
    },
  });

  sendSuccess(res, result);
}

export async function adminRecalculate(req: Request, res: Response): Promise<void> {
  const input = adminAttendanceUpsertSchema.pick({ dateKey: true }).parse(req.body);
  const admin = currentUser(req);
  const result = await recalculateAttendanceDuty(
    requireParam(req, "teacherId"),
    input.dateKey,
    admin,
  );

  await writeAuditLog(req, {
    action: "attendance.recalculated",
    entityType: "TeacherAttendance",
    entityId: result.record?.id ?? requireParam(req, "teacherId"),
    summary: `Recalculated duty for ${result.teacherName} on ${input.dateKey}`,
    metadata: {
      dateKey: input.dateKey,
      dutyMinutes: result.record?.dutyMinutes ?? null,
      shortDuty: result.record?.shortDuty ?? null,
    },
  });

  sendSuccess(res, result);
}

export async function adminExport(req: Request, res: Response): Promise<void> {
  const query = attendanceRangeQuerySchema.parse(req.query);
  const csv = await exportAttendanceCsv(query.from, query.to);
  const from = query.from ?? "start";
  const to = query.to ?? "today";

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="classpulse-attendance-${from}-to-${to}.csv"`,
  );
  res.status(200).send(csv);
}

export async function adminHolidays(req: Request, res: Response): Promise<void> {
  const query = holidayRangeQuerySchema.parse(req.query);
  sendSuccess(res, await listHolidays(query.from, query.to));
}

export async function adminCreateHoliday(req: Request, res: Response): Promise<void> {
  const input = holidayCreateSchema.parse(req.body) as HolidayCreateInput;
  const admin = currentUser(req);
  const holiday = await createHoliday(input, admin.id);

  await writeAuditLog(req, {
    action: "holiday.created",
    entityType: "Holiday",
    entityId: holiday.id,
    summary: `Declared ${holiday.dateKey} a holiday: ${holiday.name}`,
    metadata: { dateKey: holiday.dateKey },
  });

  sendSuccess(res, holiday, 201);
}

export async function adminDeleteHoliday(req: Request, res: Response): Promise<void> {
  const holiday = await deleteHoliday(requireParam(req, "id"));

  await writeAuditLog(req, {
    action: "holiday.deleted",
    entityType: "Holiday",
    entityId: holiday.id,
    summary: `Removed holiday ${holiday.name} on ${holiday.dateKey}`,
    metadata: { dateKey: holiday.dateKey },
  });

  sendSuccess(res, holiday);
}

/* ------------------------------------------------------------------ */
/* Teacher                                                             */
/* ------------------------------------------------------------------ */

export async function teacherToday(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  sendSuccess(res, await getTeacherAttendanceToday(user.id));
}

export async function teacherCheckIn(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const result = await checkInTeacher(user.id);
  sendSuccess(res, result, result.alreadyCheckedIn ? 200 : 201);
}

export async function teacherCheckOut(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  sendSuccess(res, await checkOutTeacher(user.id));
}

export async function teacherHistory(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const query = teacherAttendanceHistoryQuerySchema.parse(req.query);
  sendSuccess(res, await getTeacherAttendanceHistory(user.id, query));
}

export async function teacherMonth(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const query = teacherAttendanceMonthQuerySchema.parse(req.query);
  sendSuccess(res, await getTeacherAttendanceMonth(user.id, query.month));
}
