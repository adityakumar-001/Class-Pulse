import { Router } from "express";
import { databaseReady } from "../../config/db.js";
import { env } from "../../config/env.js";
import { sendSuccess } from "../../utils/http.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  sendSuccess(res, {
    status: "ok",
    service: "classpulse-api",
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get("/ready", (_req, res) => {
  const ready = databaseReady();
  res.status(ready ? 200 : 503).json({
    success: ready,
    data: ready
      ? { status: "ready", database: "connected" }
      : { status: "not_ready", database: "disconnected" },
  });
});
