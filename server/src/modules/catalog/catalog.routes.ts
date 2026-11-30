import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/http.js";
import { listClassLevels, listSubjects } from "../catalog/catalog.service.js";

export const catalogRouter = Router();

catalogRouter.use(requireAuth);

catalogRouter.get("/subjects", async (_req, res) => {
  sendSuccess(res, await listSubjects(true));
});

catalogRouter.get("/class-levels", async (_req, res) => {
  sendSuccess(res, await listClassLevels(true));
});

catalogRouter.get("/sections", async (_req, res) => {
  const levels = await listClassLevels(true);
  sendSuccess(
    res,
    levels.flatMap((level) => level.sections),
  );
});
