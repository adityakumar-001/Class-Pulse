import type { Request, Response } from "express";
import {
  fairnessQuerySchema,
  substitutionCandidatesQuerySchema,
  substitutionDeclineSchema,
  substitutionGenerateSchema,
  substitutionListQuerySchema,
  substitutionUpdateSchema,
  teacherSubstitutionListQuerySchema,
  type FairnessQuery,
  type SubstitutionDeclineInput,
  type SubstitutionGenerateInput,
  type SubstitutionListQuery,
  type SubstitutionUpdateInput,
  type TeacherSubstitutionListQuery,
} from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { writeAuditLog } from "../../utils/audit.js";
import { sendSuccess } from "../../utils/http.js";
import { requireParam } from "../../utils/params.js";
import {
  acceptSubstitution,
  completeSubstitution,
  declineSubstitution,
  exportSubstitutionsCsv,
  generateCoverForDate,
  getFairnessOverview,
  getSubstitutionSummary,
  listSubstitutionCandidates,
  listSubstitutions,
  listTeacherSubstitutions,
  updateSubstitution,
} from "./substitution.service.js";

function currentUser(req: Request): { id: string; fullName: string } {
  if (!req.user) throw AppError.unauthorized();
  return { id: req.user._id.toString(), fullName: req.user.fullName };
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export async function adminList(req: Request, res: Response): Promise<void> {
  const query = substitutionListQuerySchema.parse(req.query) as SubstitutionListQuery;
  sendSuccess(res, await listSubstitutions(query));
}

export async function adminSummary(req: Request, res: Response): Promise<void> {
  const dateKey = typeof req.query.dateKey === "string" ? req.query.dateKey : undefined;
  sendSuccess(res, await getSubstitutionSummary(dateKey));
}

export async function adminGenerate(req: Request, res: Response): Promise<void> {
  const input = substitutionGenerateSchema.parse(req.body) as SubstitutionGenerateInput;
  const result = await generateCoverForDate(input);

  await writeAuditLog(req, {
    action: "substitution.generated",
    entityType: "Substitution",
    entityId: input.dateKey,
    summary: `Cover generation for ${input.dateKey}: ${result.created} created, ${result.uncovered} uncovered`,
    metadata: {
      dateKey: input.dateKey,
      teacherId: input.teacherId ?? null,
      force: input.force ?? false,
      created: result.created,
      reassigned: result.reassigned,
      cancelled: result.cancelled,
      uncovered: result.uncovered,
    },
  });

  sendSuccess(res, result);
}

export async function adminCandidates(req: Request, res: Response): Promise<void> {
  const query = substitutionCandidatesQuerySchema.parse(req.query);
  sendSuccess(
    res,
    await listSubstitutionCandidates(requireParam(req, "id"), {
      allowOverload: query.allowOverload,
    }),
  );
}

export async function adminUpdate(req: Request, res: Response): Promise<void> {
  const input = substitutionUpdateSchema.parse(req.body) as SubstitutionUpdateInput;
  const result = await updateSubstitution(requireParam(req, "id"), input, currentUser(req));

  await writeAuditLog(req, {
    action: "substitution.updated",
    entityType: "Substitution",
    entityId: result.substitution.id,
    summary:
      input.status === "cancelled"
        ? `Cancelled cover for ${result.substitution.sectionCode} P${result.substitution.periodNo}`
        : input.status
          ? `Marked ${result.substitution.sectionCode} P${result.substitution.periodNo} as ${input.status.replace("_", " ")}`
          : `Reassigned ${result.substitution.sectionCode} P${result.substitution.periodNo} to ${result.substitution.substituteTeacher?.fullName ?? "a teacher"}`,
    metadata: {
      dateKey: result.substitution.dateKey,
      status: result.substitution.status,
      substituteTeacherId: result.substitution.substituteTeacher?.id ?? null,
      notes: input.notes ?? null,
      allowOverload: input.allowOverload ?? false,
    },
  });

  sendSuccess(res, result);
}

export async function adminExport(req: Request, res: Response): Promise<void> {
  const dateKey = typeof req.query.dateKey === "string" ? req.query.dateKey : undefined;
  const csv = await exportSubstitutionsCsv(dateKey ?? new Date().toISOString().slice(0, 10));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="classpulse-cover-${dateKey ?? "today"}.csv"`,
  );
  res.send(csv);
}

export async function adminFairness(req: Request, res: Response): Promise<void> {
  const query = fairnessQuerySchema.parse(req.query) as FairnessQuery;
  sendSuccess(res, await getFairnessOverview(query.weekStart));
}

/* ------------------------------------------------------------------ */
/* Teacher                                                             */
/* ------------------------------------------------------------------ */

export async function teacherList(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const query = teacherSubstitutionListQuerySchema.parse(
    req.query,
  ) as TeacherSubstitutionListQuery;
  sendSuccess(res, await listTeacherSubstitutions(user.id, query));
}

export async function teacherAccept(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const result = await acceptSubstitution(requireParam(req, "id"), user.id);
  sendSuccess(res, result);
}

export async function teacherDecline(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const input = substitutionDeclineSchema.parse(req.body) as SubstitutionDeclineInput;
  const result = await declineSubstitution(requireParam(req, "id"), user.id, input);
  sendSuccess(res, result);
}

export async function teacherComplete(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const result = await completeSubstitution(requireParam(req, "id"), user.id);
  sendSuccess(res, result);
}
