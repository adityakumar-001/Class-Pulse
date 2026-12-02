import { Router } from "express";
import { leaveCreateSchema, leaveReviewSchema } from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validateBody } from "../../middleware/validate.js";
import {
  adminList,
  adminReview,
  teacherCancel,
  teacherCreate,
  teacherList,
} from "./leave.controller.js";

export const adminLeaveRouter = Router();
adminLeaveRouter.use(requireAuth, requireRole("admin"));

adminLeaveRouter.get("/", adminList);
adminLeaveRouter.patch("/:id", validateBody(leaveReviewSchema), adminReview);

export const teacherLeaveRouter = Router();
teacherLeaveRouter.use(requireAuth, requireRole("teacher"));

teacherLeaveRouter.get("/", teacherList);
teacherLeaveRouter.post("/", validateBody(leaveCreateSchema), teacherCreate);
teacherLeaveRouter.patch("/:id/cancel", teacherCancel);
