import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type {
  AttendanceRealtimeEvent,
  LeaveRealtimeEvent,
  NotificationItem,
  Role,
  SubstitutionRealtimeEvent,
} from "@classpulse/shared";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { User } from "../models/User.js";
import { verifyAccessToken } from "../utils/tokens.js";

interface ClientToServerEvents {
  ping: (callback: (payload: { ok: true; serverTime: string }) => void) => void;
}

interface ServerToClientEvents {
  "socket:ready": (payload: { userId: string; role: Role }) => void;
  "attendance:marked": (payload: AttendanceRealtimeEvent) => void;
  "attendance:updated": (payload: AttendanceRealtimeEvent) => void;
  "substitution:assigned": (payload: SubstitutionRealtimeEvent) => void;
  "substitution:updated": (payload: SubstitutionRealtimeEvent) => void;
  "substitution:uncovered": (payload: SubstitutionRealtimeEvent) => void;
  "leave:submitted": (payload: LeaveRealtimeEvent) => void;
  "leave:decided": (payload: LeaveRealtimeEvent) => void;
  "notification:new": (payload: { notification: NotificationItem; unreadCount: number }) => void;
}

interface SocketData {
  userId: string;
  role: Role;
  fullName: string;
}

let socketServer: Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
> | null = null;

export function initSocket(
  server: HttpServer,
): Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData> {
  if (socketServer) return socketServer;

  socketServer = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
  >(server, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  socketServer.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || !token.trim()) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      const payload = verifyAccessToken(token.trim());
      const user = await User.findById(payload.sub);
      if (!user || user.status !== "active") {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      socket.data.userId = user._id.toString();
      socket.data.role = user.role;
      socket.data.fullName = user.fullName;
      next();
    } catch (error) {
      logger.debug({ err: error }, "Socket authentication failed");
      next(new Error("UNAUTHORIZED"));
    }
  });

  socketServer.on("connection", async (socket) => {
    await socket.join(`user:${socket.data.userId}`);
    if (socket.data.role === "admin") {
      await socket.join("role:admin");
    }

    socket.emit("socket:ready", {
      userId: socket.data.userId,
      role: socket.data.role,
    });

    socket.on("ping", (callback) => {
      callback({ ok: true, serverTime: new Date().toISOString() });
    });
  });

  logger.info("Socket.IO realtime gateway ready");
  return socketServer;
}

export function emitAttendanceMarked(payload: AttendanceRealtimeEvent): void {
  if (!socketServer) return;
  socketServer.to("role:admin").emit("attendance:marked", payload);
  socketServer.to(`user:${payload.teacherId}`).emit("attendance:updated", payload);
}

export function emitSubstitutionEvent(
  payload: SubstitutionRealtimeEvent,
  kind: "assigned" | "updated" | "uncovered",
): void {
  if (!socketServer) return;
  const event =
    kind === "assigned"
      ? "substitution:assigned"
      : kind === "uncovered"
        ? "substitution:uncovered"
        : "substitution:updated";
  socketServer.to("role:admin").emit(event, payload);
  if (payload.substituteTeacherId && kind !== "uncovered") {
    socketServer.to(`user:${payload.substituteTeacherId}`).emit(event, payload);
  }
}

export function emitLeaveEvent(
  payload: LeaveRealtimeEvent,
  kind: "submitted" | "decided",
): void {
  if (!socketServer) return;
  const event = kind === "submitted" ? "leave:submitted" : "leave:decided";
  socketServer.to("role:admin").emit(event, payload);
  socketServer.to(`user:${payload.teacherId}`).emit(event, payload);
}

export function emitNotification(
  userId: string,
  notification: NotificationItem,
  unreadCount: number,
): void {
  if (!socketServer) return;
  socketServer.to(`user:${userId}`).emit("notification:new", { notification, unreadCount });
}

export function disconnectSocketClients(): void {
  socketServer?.disconnectSockets(true);
}
