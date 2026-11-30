import { Router } from "express";
import {
  adminAttendanceBulkSchema,
  adminAttendanceUpsertSchema,
  holidayCreateSchema,
} from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validateBody } from "../../middleware/validate.js";
import {
  adminBoard,
  adminBulk,
  adminCreateHoliday,
  adminDeleteHoliday,
  adminExport,
  adminHolidays,
  adminRecalculate,
  adminSummary,
  adminUpsert,
  teacherCheckIn,
  teacherCheckOut,
  teacherHistory,
  teacherMonth,
  teacherToday,
} from "./attendance.controller.js";

export const adminAttendanceRouter = Router();
adminAttendanceRouter.use(requireAuth, requireRole("admin"));

adminAttendanceRouter.get("/", adminBoard);
adminAttendanceRouter.get("/summary", adminSummary);
adminAttendanceRouter.get("/export", adminExport);
adminAttendanceRouter.get("/holidays", adminHolidays);
adminAttendanceRouter.post("/holidays", validateBody(holidayCreateSchema), adminCreateHoliday);
adminAttendanceRouter.delete("/holidays/:id", adminDeleteHoliday);
adminAttendanceRouter.post("/bulk", validateBody(adminAttendanceBulkSchema), adminBulk);
adminAttendanceRouter.post("/:teacherId/recalculate-duty", adminRecalculate);
adminAttendanceRouter.put("/:teacherId", validateBody(adminAttendanceUpsertSchema), adminUpsert);

export const teacherAttendanceRouter = Router();
teacherAttendanceRouter.use(requireAuth, requireRole("teacher"));

teacherAttendanceRouter.get("/today", teacherToday);
teacherAttendanceRouter.get("/summary", teacherMonth);
teacherAttendanceRouter.post("/check-in", teacherCheckIn);
teacherAttendanceRouter.post("/check-out", teacherCheckOut);
teacherAttendanceRouter.get("/", teacherHistory);
