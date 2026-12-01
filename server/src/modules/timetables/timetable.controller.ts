import type { Request, Response } from "express";
import {
  timetableGenerateSchema,
  timetablePublishSchema,
  timetableSlotQuerySchema,
  timetableSlotUpdateSchema,
  type TimetableGenerateInputSchema,
  type TimetablePublishInputSchema,
  type TimetableSlotUpdateInputSchema,
} from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { sendSuccess } from "../../utils/http.js";
import { requireParam } from "../../utils/params.js";
import {
  deleteDraftTimetable,
  generateTimetableDraft,
  getScopedTimetable,
  getSectionTimetableForUser,
  getTeacherTimetableData,
  getTeacherTodayData,
  getTimetableDetailById,
  getTimetableSlots,
  getTimetableValidationById,
  getTodayTimetable,
  listTimetables,
  publishTimetable,
  updateTimetableSlot,
} from "./timetable.service.js";

function academicYearQuery(value: unknown): string | undefined {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "string") {
    throw AppError.badRequest("Use a single academic year value.", "INVALID_ACADEMIC_YEAR");
  }
  const year = value.trim();
  if (!/^\d{4}-\d{2}$/.test(year)) {
    throw AppError.badRequest(
      "Use an academic year such as 2026-27.",
      "INVALID_ACADEMIC_YEAR",
    );
  }
  return year;
}

export async function listTimetablesHandler(req: Request, res: Response): Promise<void> {
  const academicYear = academicYearQuery(req.query.academicYear);
  sendSuccess(res, await listTimetables(academicYear));
}

export async function timetableDetailHandler(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await getTimetableDetailById(requireParam(req, "id")));
}

export async function timetableSlotsHandler(req: Request, res: Response): Promise<void> {
  const filters = timetableSlotQuerySchema.parse(req.query);
  sendSuccess(res, await getTimetableSlots(requireParam(req, "id"), filters));
}

export async function timetableValidationHandler(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await getTimetableValidationById(requireParam(req, "id")));
}

export async function generateTimetableHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  const input = timetableGenerateSchema.parse(req.body) as TimetableGenerateInputSchema;
  const result = await generateTimetableDraft(req.user._id.toString(), input);

  await writeAuditLog(req, {
    action: "timetable.generated",
    entityType: "Timetable",
    entityId: result.timetable.id,
    summary: `Generated timetable v${result.timetable.version} with ${result.counts.slots} slots in ${result.counts.durationMs}ms (seed ${result.counts.seed}).`,
    metadata: {
      academicYear: result.timetable.academicYear,
      version: result.timetable.version,
      seed: result.counts.seed,
      attempts: result.counts.attempts,
      durationMs: result.counts.durationMs,
      validation: result.validation.summary,
    },
  });

  sendSuccess(res, result, 201);
}

export async function publishTimetableHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  const input = timetablePublishSchema.parse(req.body) as TimetablePublishInputSchema;
  const result = await publishTimetable(
    req.user._id.toString(),
    requireParam(req, "id"),
    input,
  );

  await writeAuditLog(req, {
    action: "timetable.published",
    entityType: "Timetable",
    entityId: result.timetable.id,
    summary: `Published timetable v${result.timetable.version} effective ${result.timetable.effectiveFrom}.`,
    metadata: {
      academicYear: result.timetable.academicYear,
      version: result.timetable.version,
      archivedTimetableId: result.archivedTimetableId,
      softWarnings: result.validation.summary.softWarnings,
    },
  });

  sendSuccess(res, result);
}

export async function updateTimetableSlotHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const input = timetableSlotUpdateSchema.parse(req.body) as TimetableSlotUpdateInputSchema;
  const result = await updateTimetableSlot(
    requireParam(req, "id"),
    requireParam(req, "slotId"),
    input,
  );

  await writeAuditLog(req, {
    action: "timetable.slot_updated",
    entityType: "TimetableSlot",
    entityId: result.slot.id,
    summary: `Edited ${result.slot.className} ${result.slot.sectionName} ${result.slot.subjectName} on day ${result.slot.dayOfWeek}, period ${result.slot.periodNo}.`,
    metadata: {
      timetableId: result.slot.timetableId,
      sectionId: result.slot.sectionId,
      dayOfWeek: result.slot.dayOfWeek,
      periodNo: result.slot.periodNo,
      subjectId: result.slot.subjectId,
      teacherId: result.slot.teacherId,
      hardConflicts: result.validation.summary.hardConflicts,
      softWarnings: result.validation.summary.softWarnings,
    },
  });

  sendSuccess(res, result);
}

export async function deleteTimetableHandler(req: Request, res: Response): Promise<void> {
  const result = await deleteDraftTimetable(requireParam(req, "id"));

  await writeAuditLog(req, {
    action: "timetable.deleted",
    entityType: "Timetable",
    entityId: result.id,
    summary: "Deleted a draft timetable.",
    metadata: null,
  });

  sendSuccess(res, result);
}

export async function teacherTimetableHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  sendSuccess(res, await getTeacherTimetableData(req.user._id.toString()));
}

export async function teacherTodayHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  sendSuccess(res, await getTeacherTodayData(req.user._id.toString()));
}

export async function scopedTimetableHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  const filters = timetableSlotQuerySchema.parse(req.query);
  sendSuccess(
    res,
    await getScopedTimetable(
      { id: req.user._id.toString(), role: req.user.role },
      filters,
    ),
  );
}

export async function todayTimetableHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  sendSuccess(res, await getTodayTimetable({ id: req.user._id.toString(), role: req.user.role }));
}

export async function sectionTimetableHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  sendSuccess(
    res,
    await getSectionTimetableForUser(
      { id: req.user._id.toString(), role: req.user.role },
      requireParam(req, "sectionId"),
    ),
  );
}
