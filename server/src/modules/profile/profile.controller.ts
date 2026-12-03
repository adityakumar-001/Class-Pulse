import type { Request, Response } from "express";
import type { AccountUpdateInput, AvatarUploadInput } from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { sendSuccess } from "../../utils/http.js";
import {
  findAvatarByPublicId,
  removeAvatar,
  saveAvatar,
  updateAccount,
} from "./profile.service.js";

function actor(req: Request) {
  if (!req.user || !req.auth) {
    throw AppError.unauthorized("Authentication is required.", "MISSING_TOKEN");
  }
  return { user: req.user, auth: req.auth };
}

export async function updateMyAccount(req: Request, res: Response): Promise<void> {
  const { user, auth } = actor(req);
  const input = req.body as AccountUpdateInput;
  const result = await updateAccount(user._id.toString(), auth.sessionId, input);

  await writeAuditLog(req, {
    action: "profile.signin_updated",
    entityType: "User",
    entityId: user._id.toString(),
    summary: "Updated own sign-in email or mobile number",
    metadata: { email: input.email, phone: input.phone },
  });

  sendSuccess(res, result);
}

export async function uploadMyAvatar(req: Request, res: Response): Promise<void> {
  const { user } = actor(req);
  const input = req.body as AvatarUploadInput;
  const result = await saveAvatar(user._id.toString(), input);

  await writeAuditLog(req, {
    action: "profile.avatar_updated",
    entityType: "User",
    entityId: user._id.toString(),
    summary: "Updated own profile photo",
  });

  sendSuccess(res, result);
}

export async function removeMyAvatar(req: Request, res: Response): Promise<void> {
  const { user } = actor(req);
  const result = await removeAvatar(user._id.toString());

  await writeAuditLog(req, {
    action: "profile.avatar_removed",
    entityType: "User",
    entityId: user._id.toString(),
    summary: "Removed own profile photo",
  });

  sendSuccess(res, result);
}

export async function serveAvatar(req: Request, res: Response): Promise<void> {
  const publicId = typeof req.params.publicId === "string" ? req.params.publicId : "";
  const avatar = await findAvatarByPublicId(publicId);

  if (!avatar) {
    throw AppError.notFound("Profile photo not found.", "AVATAR_NOT_FOUND");
  }

  res.setHeader("Content-Type", avatar.contentType);
  res.setHeader("Content-Length", String(avatar.byteSize));
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(avatar.data);
}
