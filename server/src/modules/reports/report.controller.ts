import type { Request, Response } from "express";
import {
  coverageReportQuerySchema,
  reportRangeQuerySchema,
  reportWeekQuerySchema,
  teacherAttendanceReportQuerySchema,
  teacherWorkloadQuerySchema,
  addDaysToDateKey,
  toDateKey,
} from "@classpulse/shared";
import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/http.js";
import {
  attendanceReportCsv,
  coverageReportCsv,
  dutyReportCsv,
  getAttendanceReport,
  getCoverageReport,
  getDutyReport,
  getFairnessReport,
  getSubstitutionReport,
  getTeacherWorkload,
  getWorkloadReport,
  substitutionReportCsv,
  workloadReportCsv,
} from "./report.service.js";

function sendCsv(res: Response, filename: string, content: string): void {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(`\uFEFF${content}`);
}

function currentUserId(req: Request): string {
  if (!req.user) throw AppError.unauthorized();
  return req.user._id.toString();
}

export async function attendanceReportHandler(req: Request, res: Response): Promise<void> {
  const query = reportRangeQuerySchema.parse(req.query);
  const report = await getAttendanceReport(query.from, query.to, query.teacherId);
  if (query.format === "csv") {
    sendCsv(res, `attendance-${report.from}-to-${report.to}.csv`, attendanceReportCsv(report));
    return;
  }
  sendSuccess(res, report);
}

export async function dutyReportHandler(req: Request, res: Response): Promise<void> {
  const query = reportRangeQuerySchema.parse(req.query);
  const report = await getDutyReport(query.from, query.to, query.teacherId);
  if (query.format === "csv") {
    sendCsv(res, `duty-${report.from}-to-${report.to}.csv`, dutyReportCsv(report));
    return;
  }
  sendSuccess(res, report);
}

export async function substitutionReportHandler(req: Request, res: Response): Promise<void> {
  const query = reportRangeQuerySchema.parse(req.query);
  const report = await getSubstitutionReport(query.from, query.to);
  if (query.format === "csv") {
    sendCsv(res, `substitutions-${report.from}-to-${report.to}.csv`, substitutionReportCsv(report));
    return;
  }
  sendSuccess(res, report);
}

export async function workloadReportHandler(req: Request, res: Response): Promise<void> {
  const query = reportWeekQuerySchema.parse(req.query);
  const report = await getWorkloadReport(query.weekStart);
  if (query.format === "csv") {
    sendCsv(res, `workload-${report.weekStartKey}.csv`, workloadReportCsv(report));
    return;
  }
  sendSuccess(res, report);
}

export async function fairnessReportHandler(req: Request, res: Response): Promise<void> {
  const query = reportWeekQuerySchema.parse(req.query);
  const report = await getFairnessReport(query.weekStart);
  if (query.format === "csv") {
    sendCsv(
      res,
      `fairness-${report.weekStartKey}.csv`,
      workloadReportCsv({
        weekStartKey: report.weekStartKey,
        weekEndKey: report.weekEndKey,
        targetPeriods: report.targetPeriods,
        items: report.items,
        summary: {
          teachers: report.summary.teachers,
          averageEffectiveLoad: report.summary.averageEffectiveLoad,
          averageFairnessScore: report.summary.averageFairnessScore,
          overloadedTeachers: report.summary.overloadedTeachers,
          underloadedTeachers: report.items.filter(
            (item) => item.effectiveTeachingLoad < report.targetPeriods,
          ).length,
          totalSubstitutions: report.summary.totalSubstitutions,
        },
      }),
    );
    return;
  }
  sendSuccess(res, report);
}

export async function coverageReportHandler(req: Request, res: Response): Promise<void> {
  const query = coverageReportQuerySchema.parse(req.query);
  const report = await getCoverageReport(query.academicYear);
  if (query.format === "csv") {
    sendCsv(res, `coverage-${report.academicYear}.csv`, coverageReportCsv(report));
    return;
  }
  sendSuccess(res, report);
}

export async function teacherWorkloadHandler(req: Request, res: Response): Promise<void> {
  const query = teacherWorkloadQuerySchema.parse(req.query);
  sendSuccess(res, await getTeacherWorkload(currentUserId(req), query.weekStart));
}

export async function teacherAttendanceReportHandler(req: Request, res: Response): Promise<void> {
  const query = teacherAttendanceReportQuerySchema.parse(req.query);
  let from = query.from;
  let to = query.to;
  if (query.month) {
    const [year, month] = query.month.split("-").map(Number);
    from = `${query.month}-01`;
    const nextMonth =
      month === 12
        ? `${(year ?? 0) + 1}-01-01`
        : `${year}-${String((month ?? 1) + 1).padStart(2, "0")}-01`;
    to = addDaysToDateKey(nextMonth, -1);
  }
  if (!from || !to) {
    to = toDateKey();
    from = `${to.slice(0, 7)}-01`;
  }
  sendSuccess(res, await getAttendanceReport(from, to, currentUserId(req)));
}
