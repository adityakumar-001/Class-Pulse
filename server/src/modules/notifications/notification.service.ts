import { Types } from "mongoose";
import type {
  NotificationItem,
  NotificationListData,
  NotificationListQuery,
  NotificationType,
} from "@classpulse/shared";
import { getRuntimeSettings } from "../../config/schoolSettings.js";
import { AppError } from "../../utils/AppError.js";
import { Notification, type NotificationDocument } from "../../models/Notification.js";
import { User } from "../../models/User.js";
import { emitNotification } from "../../realtime/socket.js";

const RETENTION_DAYS = 90;

export interface NotificationInput {
  userId: string | Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
}

function categoryFor(
  type: NotificationType,
): keyof ReturnType<typeof getRuntimeSettings>["notificationToggles"] | null {
  if (type.startsWith("substitution_")) return "substitutions";
  if (type.startsWith("leave_")) return "leaves";
  if (type === "attendance_marked" || type === "short_duty") return "attendance";
  if (type === "timetable_published") return "timetables";
  return null;
}

function toItem(document: NotificationDocument): NotificationItem {
  return {
    id: document._id.toString(),
    type: document.type,
    title: document.title,
    body: document.body,
    data: (document.data as Record<string, unknown> | null) ?? null,
    readAt: document.readAt?.toISOString() ?? null,
    createdAt: document.createdAt.toISOString(),
  };
}

function expiresAt(): Date {
  return new Date(Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

/** Respect the admin's in-app notification toggles. Account notices always send. */
function isEnabled(type: NotificationType): boolean {
  const category = categoryFor(type);
  if (!category) return true;
  return getRuntimeSettings().notificationToggles[category];
}

export async function createNotification(input: NotificationInput): Promise<void> {
  try {
    if (!isEnabled(input.type)) return;
    const document = await Notification.create({
      userId: new Types.ObjectId(input.userId),
      type: input.type,
      title: input.title,
      body: input.body,
      data: input.data ?? null,
      expiresAt: expiresAt(),
    });
    const unreadCount = await Notification.countDocuments({
      userId: document.userId,
      readAt: null,
    });
    emitNotification(document.userId.toString(), toItem(document), unreadCount);
  } catch {
    // Notifications are a side effect and must never fail the operation.
  }
}

export async function createManyNotifications(
  userIds: Array<string | Types.ObjectId>,
  payload: Omit<NotificationInput, "userId">,
): Promise<number> {
  if (userIds.length === 0 || !isEnabled(payload.type)) return 0;
  try {
    const unique = [...new Set(userIds.map((id) => id.toString()))];
    const documents = await Notification.insertMany(
      unique.map((userId) => ({
        userId: new Types.ObjectId(userId),
        type: payload.type,
        title: payload.title,
        body: payload.body,
        data: payload.data ?? null,
        expiresAt: expiresAt(),
      })),
    );
    const counts = await Notification.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { userId: { $in: documents.map((document) => document.userId) }, readAt: null } },
      { $group: { _id: "$userId", count: { $sum: 1 } } },
    ]);
    const countByUser = new Map(counts.map((entry) => [entry._id.toString(), entry.count]));
    for (const document of documents) {
      emitNotification(
        document.userId.toString(),
        toItem(document),
        countByUser.get(document.userId.toString()) ?? 1,
      );
    }
    return documents.length;
  } catch {
    return 0;
  }
}

/** Fan out an operational notice to every active admin. */
export async function notifyAdmins(payload: Omit<NotificationInput, "userId">): Promise<number> {
  const admins = await User.find({ role: "admin", status: "active" }).select("_id").lean();
  return createManyNotifications(
    admins.map((admin) => admin._id),
    payload,
  );
}

export async function listNotifications(
  userId: string,
  query: NotificationListQuery,
): Promise<NotificationListData> {
  const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
  if (query.unreadOnly) filter.readAt = null;
  if (query.type) filter.type = query.type;

  const [documents, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId: new Types.ObjectId(userId), readAt: null }),
  ]);

  return {
    items: documents.map(toItem),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
    unreadCount,
  };
}

export async function getUnreadCount(userId: string): Promise<number> {
  return Notification.countDocuments({ userId: new Types.ObjectId(userId), readAt: null });
}

export async function markNotificationRead(userId: string, id: string): Promise<NotificationItem> {
  const document = await Notification.findOneAndUpdate(
    { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
    { $set: { readAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!document) {
    throw AppError.notFound("Notification not found.", "NOTIFICATION_NOT_FOUND");
  }
  return toItem(document);
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const result = await Notification.updateMany(
    { userId: new Types.ObjectId(userId), readAt: null },
    { $set: { readAt: new Date() } },
  );
  return result.modifiedCount;
}

export async function purgeExpiredNotifications(): Promise<number> {
  const result = await Notification.deleteMany({ expiresAt: { $lte: new Date() } });
  return result.deletedCount ?? 0;
}
