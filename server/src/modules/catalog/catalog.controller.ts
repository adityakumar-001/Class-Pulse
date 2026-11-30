import type { Request, Response } from "express";
import {
  academicYearQuerySchema,
  type ClassLevelUpdateInput,
  type CurriculumRuleUpdateInput,
  type SectionCreateInput,
  type SectionUpdateInput,
  type SubjectUpdateInput,
} from "@classpulse/shared";
import { sendSuccess } from "../../utils/http.js";
import { writeAuditLog } from "../../utils/audit.js";
import { requireParam } from "../../utils/params.js";
import {
  createSection,
  getCatalog,
  getRegistrationOptions,
  updateClassLevel,
  updateCurriculumRule,
  updateSection,
  updateSubject,
} from "./catalog.service.js";

export async function registrationOptions(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await getRegistrationOptions());
}

export async function catalog(req: Request, res: Response): Promise<void> {
  const query = academicYearQuerySchema.parse(req.query);
  sendSuccess(res, await getCatalog(query.academicYear));
}

export async function patchSubject(req: Request, res: Response): Promise<void> {
  const subject = await updateSubject(requireParam(req, "id"), req.body as SubjectUpdateInput);
  await writeAuditLog(req, {
    action: "subject.updated",
    entityType: "Subject",
    entityId: subject.id,
    summary: `Updated subject ${subject.name}`,
    metadata: req.body as Record<string, unknown>,
  });
  sendSuccess(res, subject);
}

export async function patchClassLevel(req: Request, res: Response): Promise<void> {
  const level = await updateClassLevel(requireParam(req, "id"), req.body as ClassLevelUpdateInput);
  await writeAuditLog(req, {
    action: "class_level.updated",
    entityType: "ClassLevel",
    entityId: level.id,
    summary: `Updated ${level.name}`,
    metadata: req.body as Record<string, unknown>,
  });
  sendSuccess(res, level);
}

export async function postSection(req: Request, res: Response): Promise<void> {
  const section = await createSection(req.body as SectionCreateInput);
  await writeAuditLog(req, {
    action: "section.created",
    entityType: "Section",
    entityId: section.id,
    summary: `Created section ${section.code}`,
    metadata: { className: section.className, room: section.room },
  });
  sendSuccess(res, section, 201);
}

export async function patchSection(req: Request, res: Response): Promise<void> {
  const section = await updateSection(requireParam(req, "id"), req.body as SectionUpdateInput);
  await writeAuditLog(req, {
    action: "section.updated",
    entityType: "Section",
    entityId: section.id,
    summary: `Updated section ${section.code}`,
    metadata: req.body as Record<string, unknown>,
  });
  sendSuccess(res, section);
}

export async function patchCurriculumRule(req: Request, res: Response): Promise<void> {
  const ruleId = requireParam(req, "id");
  const rules = await updateCurriculumRule(ruleId, req.body as CurriculumRuleUpdateInput);
  await writeAuditLog(req, {
    action: "curriculum_rule.updated",
    entityType: "CurriculumRule",
    entityId: ruleId,
    summary: "Updated a weekly curriculum quota",
    metadata: req.body as Record<string, unknown>,
  });
  sendSuccess(res, rules);
}
