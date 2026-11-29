import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { healthRouter } from "../modules/public/health.routes.js";

export const apiRouter = Router();

apiRouter.get("/", (_req, res) => {
  res.json({
    success: true,
    data: {
      name: "ClassPulse API",
      version: "0.1.0",
      docs: "/docs/api",
    },
  });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/health", healthRouter);
