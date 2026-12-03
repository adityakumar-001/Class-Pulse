import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validateBody } from "../../middleware/validate.js";
import { schoolSettingsUpdateSchema } from "@classpulse/shared";
import { getSettingsHandler, updateSettingsHandler } from "./settings.controller.js";

export const settingsRouter = Router();

settingsRouter.use(requireAuth, requireRole("admin"));

settingsRouter.get("/", getSettingsHandler);
settingsRouter.patch("/", validateBody(schoolSettingsUpdateSchema), updateSettingsHandler);
