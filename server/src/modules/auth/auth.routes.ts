import { Router } from "express";
import { changePasswordSchema, loginSchema, registerSchema } from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { loginLimiter, refreshLimiter, registerLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { login, logout, me, refresh, register, updatePassword } from "./auth.controller.js";

export const authRouter = Router();

authRouter.post("/register", registerLimiter, validateBody(registerSchema), register);
authRouter.post("/login", loginLimiter, validateBody(loginSchema), login);
authRouter.post("/refresh", refreshLimiter, refresh);
authRouter.post("/logout", logout);
authRouter.get("/me", requireAuth, me);
authRouter.post(
  "/change-password",
  requireAuth,
  validateBody(changePasswordSchema),
  updatePassword,
);
