import type { Request, Response } from "express";
import { schoolSettingsUpdateSchema, type SchoolSettingsUpdateInput } from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { sendSuccess } from "../../utils/http.js";
import { getSchoolSettings, updateSchoolSettings } from "./settings.service.js";

export async function getSettingsHandler(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await getSchoolSettings());
}

export async function updateSettingsHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw AppError.unauthorized();
  const input = schoolSettingsUpdateSchema.parse(req.body) as SchoolSettingsUpdateInput;
  const result = await updateSchoolSettings(req.user, input);
  await writeAuditLog(req, {
    action: "settings.updated",
    entityType: "SchoolSettings",
    entityId: result.settings.id,
    summary: `Updated school settings${result.regenerationRequired ? " (timetable regeneration required)" : ""}`,
    metadata: { changed: Object.keys(input) },
  });
  sendSuccess(res, result);
}
