import type { Request, Response } from "express";
import {
  assignmentUpsertSchema,
  autoAllocateAssignmentsSchema,
  type AssignmentUpsertInput,
  type AutoAllocateAssignmentsInput,
} from "@classpulse/shared";
import { sendSuccess } from "../../utils/http.js";
import { writeAuditLog } from "../../utils/audit.js";
import { requireParam } from "../../utils/params.js";
import { AppError } from "../../utils/AppError.js";
import {
  autoAllocateAssignments,
  getAssignmentWorkspace,
  getTeacherAssignmentData,
  upsertAssignment,
} from "./assignment.service.js";

export async function workspace(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await getAssignmentWorkspace());
}

export async function upsert(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();

  const input = assignmentUpsertSchema.parse(req.body) as AssignmentUpsertInput;
  const sectionId = requireParam(req, "sectionId");
  const subjectId = requireParam(req, "subjectId");
  const result = await upsertAssignment(
    req.user._id.toString(),
    sectionId,
    subjectId,
    input,
  );

  await writeAuditLog(req, {
    action: result.removed ? "assignment.cleared" : "assignment.updated",
    entityType: "TeachingAssignment",
    entityId: result.assignment?.id ?? null,
    summary: result.message,
    metadata: {
      sectionId,
      subjectId,
      teacherId: input.teacherId,
      weeklyPeriods: result.assignment?.weeklyPeriods ?? null,
    },
  });

  sendSuccess(res, result);
}

export async function autoAllocate(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();

  const input = autoAllocateAssignmentsSchema.parse(req.body) as AutoAllocateAssignmentsInput;
  const result = await autoAllocateAssignments(req.user._id.toString(), input);

  if (input.apply) {
    await writeAuditLog(req, {
      action: "assignment.auto_allocated",
      entityType: "TeachingAssignment",
      entityId: null,
      summary: `Auto-allocated ${result.counts.proposed} assignments (${result.counts.created} created, ${result.counts.updated} updated, ${result.counts.unchanged} unchanged).`,
      metadata: {
        scope: result.scope,
        strategy: result.strategy,
        counts: result.counts,
        coverage: result.coverage,
      },
    });
  }

  sendSuccess(res, result);
}

export async function myAssignments(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  sendSuccess(res, await getTeacherAssignmentData(req.user._id.toString()));
}
