import { Router } from "express";
import {
  accountUpdateSchema,
  avatarUploadSchema,
  teacherProfileUpdateSchema,
} from "@classpulse/shared";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { myProfile, updateMyProfileHandler } from "../teachers/teacher.controller.js";
import { removeMyAvatar, updateMyAccount, uploadMyAvatar } from "./profile.controller.js";

export const profileRouter = Router();

profileRouter.use(requireAuth);
profileRouter.get("/", myProfile);
profileRouter.patch("/", validateBody(teacherProfileUpdateSchema), updateMyProfileHandler);
profileRouter.patch("/account", validateBody(accountUpdateSchema), updateMyAccount);
profileRouter.put("/avatar", validateBody(avatarUploadSchema), uploadMyAvatar);
profileRouter.delete("/avatar", removeMyAvatar);
