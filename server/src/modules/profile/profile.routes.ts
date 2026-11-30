import { Router } from "express";
import { teacherProfileUpdateSchema } from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { myProfile, updateMyProfileHandler } from "../teachers/teacher.controller.js";

export const profileRouter = Router();

profileRouter.use(requireAuth);
profileRouter.get("/", myProfile);
profileRouter.patch("/", validateBody(teacherProfileUpdateSchema), updateMyProfileHandler);
