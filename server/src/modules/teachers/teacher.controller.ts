import type { Request, Response } from "express";
import {
  auditListQuerySchema,
  teacherCreateSchema,
  teacherListQuerySchema,
  teacherProfileUpdateSchema,
  teacherStatusUpdateSchema,
  teacherUpdateSchema,
  type TeacherCreateInput,
  type TeacherProfileUpdateInput,
  type TeacherStatusUpdateInput,
  type TeacherUpdateInput,
} from "@classpulse/shared";
import { sendSuccess } from "../../utils/http.js";
import { writeAuditLog } from "../../utils/audit.js";
import { requireParam } from "../../utils/params.js";
import {
  createTeacher,
  getAdminOverview,
  getMyProfile,
  getTeacherDetail,
  listAuditLogs,
  listTeachers,
  resetTeacherPassword,
  softDeactivateTeacher,
  updateMyProfile,
  updateTeacher,
  updateTeacherStatus,
} from "./teacher.service.js";

export async function overview(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await getAdminOverview());
}

export async function teachers(req: Request, res: Response): Promise<void> {
  const query = teacherListQuerySchema.parse(req.query);
  sendSuccess(res, await listTeachers(query));
}

export async function teacherDetail(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await getTeacherDetail(requireParam(req, "id")));
}

export async function createTeacherHandler(req: Request, res: Response): Promise<void> {
  const input = teacherCreateSchema.parse(req.body) as TeacherCreateInput;
  const detail = await createTeacher(input);
  await writeAuditLog(req, {
    action: "teacher.created",
    entityType: "User",
    entityId: detail.user.id,
    summary: `Created teacher ${detail.user.fullName}`,
    metadata: { email: detail.user.email, employeeCode: detail.user.employeeCode },
  });
  sendSuccess(res, detail, 201);
}

export async function updateTeacherHandler(req: Request, res: Response): Promise<void> {
  const input = teacherUpdateSchema.parse(req.body) as TeacherUpdateInput;
  const detail = await updateTeacher(requireParam(req, "id"), input);
  await writeAuditLog(req, {
    action: "teacher.updated",
    entityType: "User",
    entityId: detail.user.id,
    summary: `Updated teacher ${detail.user.fullName}`,
    metadata: input as Record<string, unknown>,
  });
  sendSuccess(res, detail);
}

export async function updateTeacherStatusHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Authentication is required." },
    });
    return;
  }

  const input = teacherStatusUpdateSchema.parse(req.body) as TeacherStatusUpdateInput;
  const result = await updateTeacherStatus(req.user, requireParam(req, "id"), input);
  await writeAuditLog(req, {
    action: `teacher.status.${input.status}`,
    entityType: "User",
    entityId: result.user.id,
    summary: `${result.user.fullName}: ${input.status}`,
    metadata: { note: input.note ?? null, employeeCode: result.user.employeeCode },
  });
  sendSuccess(res, result);
}

export async function resetPasswordHandler(req: Request, res: Response): Promise<void> {
  const result = await resetTeacherPassword(requireParam(req, "id"));
  await writeAuditLog(req, {
    action: "teacher.password_reset",
    entityType: "User",
    entityId: result.user.id,
    summary: `Reset password for ${result.user.fullName}`,
    metadata: { email: result.user.email },
  });
  sendSuccess(res, result);
}

export async function deleteTeacherHandler(req: Request, res: Response): Promise<void> {
  const result = await softDeactivateTeacher(requireParam(req, "id"));
  await writeAuditLog(req, {
    action: "teacher.deactivated",
    entityType: "User",
    entityId: result.user.id,
    summary: `Suspended ${result.user.fullName}`,
  });
  sendSuccess(res, result);
}

export async function auditLogs(req: Request, res: Response): Promise<void> {
  const query = auditListQuerySchema.parse(req.query);
  sendSuccess(res, await listAuditLogs(query));
}

export async function myProfile(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Authentication is required." },
    });
    return;
  }
  sendSuccess(res, await getMyProfile(req.user._id.toString()));
}

export async function updateMyProfileHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Authentication is required." },
    });
    return;
  }
  const input = teacherProfileUpdateSchema.parse(req.body) as TeacherProfileUpdateInput;
  const profile = await updateMyProfile(req.user._id.toString(), input);
  await writeAuditLog(req, {
    action: "profile.updated",
    entityType: "User",
    entityId: req.user._id.toString(),
    summary: "Updated own teacher profile",
    metadata: input as Record<string, unknown>,
  });
  sendSuccess(res, profile);
}
