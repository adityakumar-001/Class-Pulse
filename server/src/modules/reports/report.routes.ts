import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import {
  attendanceReportHandler,
  coverageReportHandler,
  dutyReportHandler,
  fairnessReportHandler,
  substitutionReportHandler,
  workloadReportHandler,
} from "./report.controller.js";

export const adminReportRouter = Router();

adminReportRouter.use(requireAuth, requireRole("admin"));

adminReportRouter.get("/attendance", attendanceReportHandler);
adminReportRouter.get("/workload", workloadReportHandler);
adminReportRouter.get("/substitutions", substitutionReportHandler);
adminReportRouter.get("/coverage", coverageReportHandler);
adminReportRouter.get("/duty", dutyReportHandler);
adminReportRouter.get("/fairness", fairnessReportHandler);
