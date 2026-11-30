import { Router } from "express";
import { CLASS_LEVELS, SCHOOL_DAY, TOTAL_SECTIONS, getAcademicYear } from "@classpulse/shared";
import { sendSuccess } from "../../utils/http.js";
import { registrationOptions } from "../catalog/catalog.controller.js";

export const publicRouter = Router();

publicRouter.get("/registration-options", registrationOptions);

publicRouter.get("/school-info", (_req, res) => {
  sendSuccess(res, {
    name: "ClassPulse",
    tagline: "A calmer school day, every day.",
    academicYear: getAcademicYear(),
    timezone: SCHOOL_DAY.timezone,
    classLevels: CLASS_LEVELS.length,
    sections: TOTAL_SECTIONS,
    periodsPerDay: SCHOOL_DAY.periodCount,
    campusMinutes: SCHOOL_DAY.campusMinutes,
    activeDutyMinutes: SCHOOL_DAY.activeDutyMinutes,
  });
});
