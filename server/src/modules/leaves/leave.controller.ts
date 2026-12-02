import type { Request, Response } from "express";
import {
  leaveCreateSchema,
  leaveListQuerySchema,
  leaveReviewSchema,
  teacherLeaveListQuerySchema,
  type LeaveCreateInput,
  type LeaveListQuery,
  type LeaveReviewInput,
  type TeacherLeaveListQuery,
} from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { sendSuccess } from "../../utils/http.js";
import { requireParam } from "../../utils/params.js";
import {
  cancelLeave,
  listLeaves,
  listTeacherLeaves,
  reviewLeave,
  submitLeave,
} from "./leave.service.js";

function currentUser(req: Request): { id: string; fullName: string } {
  if (!req.user) throw AppError.unauthorized();
  return { id: req.user._id.toString(), fullName: req.user.fullName };
}

/* ------------------------------------------------------------------ */
/* Teacher                                                             */
/* ------------------------------------------------------------------ */

export async function teacherCreate(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const input = leaveCreateSchema.parse(req.body) as LeaveCreateInput;
  const request = await submitLeave(user.id, input);

  await writeAuditLog(req, {
    action: "leave.submitted",
    entityType: "LeaveRequest",
    entityId: request.id,
    summary: `Requested ${request.type.replace("_", " ")} leave for ${request.fromDateKey} to ${request.toDateKey}`,
    metadata: {
      type: request.type,
      fromDateKey: request.fromDateKey,
      toDateKey: request.toDateKey,
      workingDays: request.workingDays,
    },
  });

  sendSuccess(res, { request }, 201);
}

export async function teacherList(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const query = teacherLeaveListQuerySchema.parse(req.query) as TeacherLeaveListQuery;
  sendSuccess(res, await listTeacherLeaves(user.id, query));
}

export async function teacherCancel(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const result = await cancelLeave(requireParam(req, "id"), user.id);

  await writeAuditLog(req, {
    action: "leave.cancelled",
    entityType: "LeaveRequest",
    entityId: result.request.id,
    summary: `Cancelled leave request for ${result.request.fromDateKey} to ${result.request.toDateKey}`,
    metadata: { fromDateKey: result.request.fromDateKey, toDateKey: result.request.toDateKey },
  });

  sendSuccess(res, result);
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export async function adminList(req: Request, res: Response): Promise<void> {
  const query = leaveListQuerySchema.parse(req.query) as LeaveListQuery;
  sendSuccess(res, await listLeaves(query));
}

export async function adminReview(req: Request, res: Response): Promise<void> {
  const input = leaveReviewSchema.parse(req.body) as LeaveReviewInput;
  const result = await reviewLeave(requireParam(req, "id"), input, currentUser(req));

  await writeAuditLog(req, {
    action: `leave.${input.status}`,
    entityType: "LeaveRequest",
    entityId: result.request.id,
    summary: `${input.status === "approved" ? "Approved" : "Rejected"} ${result.request.teacherName}'s leave for ${result.request.fromDateKey} to ${result.request.toDateKey}`,
    metadata: {
      status: input.status,
      reviewNote: input.reviewNote ?? null,
      workingDays: result.impact.workingDays,
      affectedPeriods: result.impact.affectedPeriods,
      uncoveredPeriods: result.impact.uncoveredPeriods,
      substitutionsCreated: result.substitutionsCreated,
    },
  });

  sendSuccess(res, result);
}
