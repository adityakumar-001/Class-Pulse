import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import {
  teacherAttendanceReportHandler,
  teacherWorkloadHandler,
} from "./report.controller.js";

export const teacherReportRouter = Router();
teacherReportRouter.use(requireAuth);
teacherReportRouter.get("/attendance", teacherAttendanceReportHandler);

export const teacherWorkloadRouter = Router();
teacherWorkloadRouter.use(requireAuth);
teacherWorkloadRouter.get("/", teacherWorkloadHandler);
