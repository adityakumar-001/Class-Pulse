import { Router } from "express";
import {
  classLevelUpdateSchema,
  curriculumRuleUpdateSchema,
  sectionCreateSchema,
  sectionUpdateSchema,
  subjectUpdateSchema,
} from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validateBody } from "../../middleware/validate.js";
import {
  catalog,
  patchClassLevel,
  patchCurriculumRule,
  patchSection,
  patchSubject,
  postSection,
} from "../catalog/catalog.controller.js";
import { adminAttendanceRouter } from "../attendance/attendance.routes.js";
import { adminAssignmentRouter } from "../assignments/assignment.routes.js";
import { adminTimetableRouter } from "../timetables/timetable.routes.js";
import {
  auditLogs,
  createTeacherHandler,
  deleteTeacherHandler,
  overview,
  resetPasswordHandler,
  teacherDetail,
  teachers,
  updateTeacherHandler,
  updateTeacherStatusHandler,
} from "../teachers/teacher.controller.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole("admin"));

adminRouter.get("/overview", overview);

adminRouter.use("/attendance", adminAttendanceRouter);
adminRouter.use("/assignments", adminAssignmentRouter);
adminRouter.use("/timetables", adminTimetableRouter);

adminRouter.get("/teachers", teachers);
adminRouter.post("/teachers", createTeacherHandler);
adminRouter.get("/teachers/:id", teacherDetail);
adminRouter.patch("/teachers/:id", updateTeacherHandler);
adminRouter.patch("/teachers/:id/status", updateTeacherStatusHandler);
adminRouter.post("/teachers/:id/reset-password", resetPasswordHandler);
adminRouter.delete("/teachers/:id", deleteTeacherHandler);

adminRouter.get("/catalog", catalog);
adminRouter.patch("/subjects/:id", validateBody(subjectUpdateSchema), patchSubject);
adminRouter.patch("/class-levels/:id", validateBody(classLevelUpdateSchema), patchClassLevel);
adminRouter.post("/sections", validateBody(sectionCreateSchema), postSection);
adminRouter.patch("/sections/:id", validateBody(sectionUpdateSchema), patchSection);
adminRouter.patch(
  "/curriculum-rules/:id",
  validateBody(curriculumRuleUpdateSchema),
  patchCurriculumRule,
);

adminRouter.get("/audit", auditLogs);
