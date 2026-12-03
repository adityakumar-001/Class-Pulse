import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import {
  listNotificationsHandler,
  readAllNotificationsHandler,
  readNotificationHandler,
  unreadCountHandler,
} from "./notification.controller.js";

export const notificationRouter = Router();

notificationRouter.use(requireAuth);

notificationRouter.get("/", listNotificationsHandler);
notificationRouter.get("/unread-count", unreadCountHandler);
notificationRouter.patch("/:id/read", readNotificationHandler);
notificationRouter.post("/read-all", readAllNotificationsHandler);
