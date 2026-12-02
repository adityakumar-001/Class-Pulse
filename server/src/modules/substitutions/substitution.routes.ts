import { Router } from "express";
import {
  substitutionGenerateSchema,
  substitutionUpdateSchema,
} from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validateBody } from "../../middleware/validate.js";
import {
  adminCandidates,
  adminExport,
  adminFairness,
  adminGenerate,
  adminList,
  adminSummary,
  adminUpdate,
  teacherAccept,
  teacherComplete,
  teacherDecline,
  teacherList,
} from "./substitution.controller.js";

export const adminSubstitutionRouter = Router();
adminSubstitutionRouter.use(requireAuth, requireRole("admin"));

adminSubstitutionRouter.get("/", adminList);
adminSubstitutionRouter.get("/summary", adminSummary);
adminSubstitutionRouter.get("/export", adminExport);
adminSubstitutionRouter.get("/fairness", adminFairness);
adminSubstitutionRouter.post("/generate", validateBody(substitutionGenerateSchema), adminGenerate);
adminSubstitutionRouter.get("/:id/candidates", adminCandidates);
adminSubstitutionRouter.patch("/:id", validateBody(substitutionUpdateSchema), adminUpdate);

export const teacherSubstitutionRouter = Router();
teacherSubstitutionRouter.use(requireAuth, requireRole("teacher"));

teacherSubstitutionRouter.get("/", teacherList);
teacherSubstitutionRouter.post("/:id/accept", teacherAccept);
teacherSubstitutionRouter.post("/:id/decline", teacherDecline);
teacherSubstitutionRouter.post("/:id/complete", teacherComplete);
