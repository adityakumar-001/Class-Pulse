import type { Request, Response } from "express";
import { notificationListQuerySchema } from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/http.js";
import { requireParam } from "../../utils/params.js";
import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notification.service.js";

function currentUserId(req: Request): string {
  if (!req.user) throw AppError.unauthorized();
  return req.user._id.toString();
}

export async function listNotificationsHandler(req: Request, res: Response): Promise<void> {
  const query = notificationListQuerySchema.parse(req.query);
  sendSuccess(res, await listNotifications(currentUserId(req), query));
}

export async function unreadCountHandler(req: Request, res: Response): Promise<void> {
  sendSuccess(res, { unreadCount: await getUnreadCount(currentUserId(req)) });
}

export async function readNotificationHandler(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await markNotificationRead(currentUserId(req), requireParam(req, "id")));
}

export async function readAllNotificationsHandler(req: Request, res: Response): Promise<void> {
  const updated = await markAllNotificationsRead(currentUserId(req));
  sendSuccess(res, { updated, unreadCount: 0 });
}
