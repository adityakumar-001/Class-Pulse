import { Router } from "express";
import { assignmentUpsertSchema, autoAllocateAssignmentsSchema } from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validateBody } from "../../middleware/validate.js";
import { autoAllocate, myAssignments, upsert, workspace } from "./assignment.controller.js";

export const adminAssignmentRouter = Router();
adminAssignmentRouter.use(requireAuth, requireRole("admin"));

adminAssignmentRouter.get("/", workspace);
adminAssignmentRouter.post(
  "/auto-allocate",
  validateBody(autoAllocateAssignmentsSchema),
  autoAllocate,
);
adminAssignmentRouter.put("/:sectionId/:subjectId", validateBody(assignmentUpsertSchema), upsert);

export const teacherAssignmentRouter = Router();
teacherAssignmentRouter.use(requireAuth, requireRole("teacher"));

teacherAssignmentRouter.get("/", myAssignments);
