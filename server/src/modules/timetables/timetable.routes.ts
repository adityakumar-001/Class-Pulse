import { Router } from "express";
import {
  timetableGenerateSchema,
  timetablePublishSchema,
  timetableSlotUpdateSchema,
} from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validateBody } from "../../middleware/validate.js";
import {
  deleteTimetableHandler,
  generateTimetableHandler,
  listTimetablesHandler,
  publishTimetableHandler,
  scopedTimetableHandler,
  sectionTimetableHandler,
  teacherTimetableHandler,
  teacherTodayHandler,
  timetableDetailHandler,
  timetableSlotsHandler,
  timetableValidationHandler,
  todayTimetableHandler,
  updateTimetableSlotHandler,
} from "./timetable.controller.js";

export const adminTimetableRouter = Router();
adminTimetableRouter.use(requireAuth, requireRole("admin"));

adminTimetableRouter.get("/", listTimetablesHandler);
adminTimetableRouter.post(
  "/generate",
  validateBody(timetableGenerateSchema),
  generateTimetableHandler,
);
adminTimetableRouter.get("/:id", timetableDetailHandler);
adminTimetableRouter.get("/:id/slots", timetableSlotsHandler);
adminTimetableRouter.get("/:id/validation", timetableValidationHandler);
adminTimetableRouter.patch(
  "/:id/slots/:slotId",
  validateBody(timetableSlotUpdateSchema),
  updateTimetableSlotHandler,
);
adminTimetableRouter.post(
  "/:id/publish",
  validateBody(timetablePublishSchema),
  publishTimetableHandler,
);
adminTimetableRouter.delete("/:id", deleteTimetableHandler);

export const teacherTimetableRouter = Router();
teacherTimetableRouter.use(requireAuth, requireRole("teacher"));
teacherTimetableRouter.get("/", teacherTimetableHandler);
teacherTimetableRouter.get("/today", teacherTodayHandler);

export const timetableRouter = Router();
timetableRouter.use(requireAuth);
timetableRouter.get("/", scopedTimetableHandler);
timetableRouter.get("/today", todayTimetableHandler);
timetableRouter.get("/section/:sectionId", sectionTimetableHandler);
