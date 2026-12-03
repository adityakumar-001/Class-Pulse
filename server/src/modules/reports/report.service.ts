import { Types } from "mongoose";
import {
  ATTENDANCE_STATUS_LABELS,
  REPORT_DEFAULTS,
  SUBSTITUTION_STATUS_LABELS,
  addDaysToDateKey,
  toDateKey,
  type AttendanceReportData,
  type AttendanceReportTeacherRow,
  type AttendanceStatus,
  type AttendanceTrendPoint,
  type CoverageReportData,
  type CoverageStageRow,
  type DutyReportData,
  type DutyReportRow,
  type FairnessReportData,
  type SubstitutionReason,
  type SubstitutionReportData,
  type SubstitutionStatus,
  type TeacherWeeklyStatItem,
  type WorkloadReportData,
} from "@classpulse/shared";
import { getRuntimeSettings, getRuntimePeriodTimes } from "../../config/schoolSettings.js";
import { AppError } from "../../utils/AppError.js";
import { TeacherAttendance } from "../../models/TeacherAttendance.js";
import { Substitution } from "../../models/Substitution.js";
import { TeacherProfile } from "../../models/TeacherProfile.js";
import { Subject } from "../../models/Subject.js";
import { User } from "../../models/User.js";
import { getAssignmentWorkspace } from "../assignments/assignment.service.js";
import { weekEndOf, weekStartOf } from "../substitutions/fairness.js";
import { getFairnessOverview } from "../substitutions/substitution.service.js";

interface AttendanceLike {
  teacherId: Types.ObjectId;
  dateKey: string;
  status: AttendanceStatus;
  dutyMinutes: number;
  shortDuty: boolean;
}

interface SubstitutionLike {
  _id: Types.ObjectId;
  dateKey: string;
  periodNo: number;
  status: SubstitutionStatus;
  reason: SubstitutionReason;
  substituteTeacherId: Types.ObjectId | null;
  snapshot: {
    sectionCode: string;
    subjectName: string;
    absentTeacherName: string;
    substituteTeacherName: string;
  };
}

interface TeacherMeta {
  name: string;
  employeeCode: string | null;
  mainSubject: string | null;
}

function rangeDays(from: string, to: string): number {
  return (
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
  );
}

export function resolveReportRange(from?: string, to?: string): { from: string; to: string } {
  const end = to ?? toDateKey();
  const start = from ?? addDaysToDateKey(end, -(REPORT_DEFAULTS.defaultRangeDays - 1));
  if (start > end) {
    throw AppError.badRequest(
      "The start date must be on or before the end date.",
      "INVALID_DATE_RANGE",
    );
  }
  if (rangeDays(start, end) > REPORT_DEFAULTS.maxRangeDays) {
    throw AppError.badRequest(
      `Choose a range of ${REPORT_DEFAULTS.maxRangeDays} days or fewer.`,
      "INVALID_DATE_RANGE",
    );
  }
  return { from: start, to: end };
}

async function teacherMetadata(ids: string[]): Promise<Map<string, TeacherMeta>> {
  if (ids.length === 0) return new Map();
  const objectIds = ids.map((id) => new Types.ObjectId(id));
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: objectIds } })
      .select("fullName")
      .lean(),
    TeacherProfile.find({ userId: { $in: objectIds } })
      .select("userId employeeCode mainSubjectId")
      .lean(),
  ]);
  const subjectIds = profiles
    .map((profile) => profile.mainSubjectId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const subjects = await Subject.find({ _id: { $in: subjectIds } })
    .select("name")
    .lean();
  const subjectName = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
  const userNames = new Map(users.map((user) => [user._id.toString(), user.fullName]));
  const result = new Map<string, TeacherMeta>();
  for (const profile of profiles) {
    const id = profile.userId.toString();
    result.set(id, {
      name: userNames.get(id) ?? "Teacher",
      employeeCode: profile.employeeCode ?? null,
      mainSubject: profile.mainSubjectId
        ? (subjectName.get(profile.mainSubjectId.toString()) ?? null)
        : null,
    });
  }
  for (const user of users) {
    const id = user._id.toString();
    if (!result.has(id)) {
      result.set(id, { name: user.fullName, employeeCode: null, mainSubject: null });
    }
  }
  return result;
}

function attendanceRows(
  records: AttendanceLike[],
  meta: Map<string, TeacherMeta>,
): AttendanceReportTeacherRow[] {
  const byTeacher = new Map<string, AttendanceReportTeacherRow>();
  for (const record of records) {
    const id = record.teacherId.toString();
    const info = meta.get(id);
    const row =
      byTeacher.get(id) ??
      ({
        teacherId: id,
        teacherName: info?.name ?? "Teacher",
        employeeCode: info?.employeeCode ?? null,
        mainSubject: info?.mainSubject ?? null,
        records: 0,
        present: 0,
        absent: 0,
        late: 0,
        halfDay: 0,
        leave: 0,
        shortDuty: 0,
        dutyMinutes: 0,
        averageDutyMinutes: 0,
      } satisfies AttendanceReportTeacherRow);
    row.records += 1;
    if (record.status === "present") row.present += 1;
    else if (record.status === "absent") row.absent += 1;
    else if (record.status === "late") row.late += 1;
    else if (record.status === "half_day") row.halfDay += 1;
    else if (record.status === "leave") row.leave += 1;
    if (record.shortDuty) row.shortDuty += 1;
    row.dutyMinutes += record.dutyMinutes;
    byTeacher.set(id, row);
  }
  return [...byTeacher.values()]
    .map((row) => ({
      ...row,
      averageDutyMinutes: row.records === 0 ? 0 : Math.round(row.dutyMinutes / row.records),
    }))
    .sort((a, b) => a.teacherName.localeCompare(b.teacherName));
}

export async function getAttendanceReport(
  fromInput?: string,
  toInput?: string,
  teacherId?: string,
): Promise<AttendanceReportData> {
  const { from, to } = resolveReportRange(fromInput, toInput);
  const filter: Record<string, unknown> = { dateKey: { $gte: from, $lte: to } };
  if (teacherId) filter.teacherId = new Types.ObjectId(teacherId);

  const records = (await TeacherAttendance.find(filter)
    .select("teacherId dateKey status dutyMinutes shortDuty")
    .lean()) as AttendanceLike[];

  const trendMap = new Map<string, AttendanceTrendPoint>();
  for (let cursor = from; cursor <= to; cursor = addDaysToDateKey(cursor, 1)) {
    trendMap.set(cursor, {
      dateKey: cursor,
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      halfDay: 0,
      leave: 0,
      shortDuty: 0,
    });
  }
  for (const record of records) {
    const point = trendMap.get(record.dateKey);
    if (!point) continue;
    point.total += 1;
    if (record.status === "present") point.present += 1;
    else if (record.status === "absent") point.absent += 1;
    else if (record.status === "late") point.late += 1;
    else if (record.status === "half_day") point.halfDay += 1;
    else if (record.status === "leave") point.leave += 1;
    if (record.shortDuty) point.shortDuty += 1;
  }

  const meta = await teacherMetadata([
    ...new Set(records.map((record) => record.teacherId.toString())),
  ]);
  const totalDuty = records.reduce((total, record) => total + record.dutyMinutes, 0);
  const attended = records.filter((record) =>
    ["present", "late", "half_day"].includes(record.status),
  ).length;

  return {
    from,
    to,
    summary: {
      records: records.length,
      present: records.filter((record) => record.status === "present").length,
      absent: records.filter((record) => record.status === "absent").length,
      late: records.filter((record) => record.status === "late").length,
      halfDay: records.filter((record) => record.status === "half_day").length,
      leave: records.filter((record) => record.status === "leave").length,
      shortDuty: records.filter((record) => record.shortDuty).length,
      averageDutyMinutes: records.length === 0 ? 0 : Math.round(totalDuty / records.length),
      attendanceRate:
        records.length === 0 ? 0 : Math.round((attended / records.length) * 1000) / 10,
    },
    trend: [...trendMap.values()],
    teachers: attendanceRows(records, meta),
  };
}

export async function getDutyReport(
  fromInput?: string,
  toInput?: string,
  teacherId?: string,
): Promise<DutyReportData> {
  const { from, to } = resolveReportRange(fromInput, toInput);
  const filter: Record<string, unknown> = {
    dateKey: { $gte: from, $lte: to },
    status: { $in: ["present", "late", "half_day"] },
  };
  if (teacherId) filter.teacherId = new Types.ObjectId(teacherId);

  const records = (await TeacherAttendance.find(filter)
    .select("teacherId dateKey status dutyMinutes shortDuty")
    .lean()) as AttendanceLike[];
  const meta = await teacherMetadata([
    ...new Set(records.map((record) => record.teacherId.toString())),
  ]);
  const target = getRuntimeSettings().requiredDutyMinutes;

  const byTeacher = new Map<string, DutyReportRow>();
  for (const record of records) {
    const id = record.teacherId.toString();
    const info = meta.get(id);
    const row =
      byTeacher.get(id) ??
      ({
        teacherId: id,
        teacherName: info?.name ?? "Teacher",
        employeeCode: info?.employeeCode ?? null,
        records: 0,
        presentDays: 0,
        shortDutyDays: 0,
        dutyMinutes: 0,
        averageDutyMinutes: 0,
        complianceRate: 0,
      } satisfies DutyReportRow);
    row.records += 1;
    row.presentDays += 1;
    if (record.dutyMinutes < target) row.shortDutyDays += 1;
    row.dutyMinutes += record.dutyMinutes;
    byTeacher.set(id, row);
  }

  const items = [...byTeacher.values()]
    .map((row) => ({
      ...row,
      averageDutyMinutes: row.records === 0 ? 0 : Math.round(row.dutyMinutes / row.records),
      complianceRate:
        row.records === 0
          ? 0
          : Math.round(((row.records - row.shortDutyDays) / row.records) * 1000) / 10,
    }))
    .sort(
      (a, b) => a.complianceRate - b.complianceRate || a.teacherName.localeCompare(b.teacherName),
    );

  const compliant = records.filter((record) => record.dutyMinutes >= target).length;
  const totalDuty = records.reduce((total, record) => total + record.dutyMinutes, 0);

  return {
    from,
    to,
    targetMinutes: target,
    summary: {
      teachers: items.length,
      records: records.length,
      averageDutyMinutes: records.length === 0 ? 0 : Math.round(totalDuty / records.length),
      complianceRate:
        records.length === 0 ? 0 : Math.round((compliant / records.length) * 1000) / 10,
      shortDutyDays: records.length - compliant,
      expectedDutyMinutes: records.length * target,
    },
    items,
  };
}

export async function getSubstitutionReport(
  fromInput?: string,
  toInput?: string,
): Promise<SubstitutionReportData> {
  const { from, to } = resolveReportRange(fromInput, toInput);
  const documents = (await Substitution.find({ dateKey: { $gte: from, $lte: to } })
    .sort({ dateKey: 1, periodNo: 1 })
    .limit(REPORT_DEFAULTS.maxRows)
    .lean()) as SubstitutionLike[];

  const counts = new Map<SubstitutionStatus, number>();
  const trend = new Map<
    string,
    { dateKey: string; total: number; covered: number; uncovered: number }
  >();
  for (let cursor = from; cursor <= to; cursor = addDaysToDateKey(cursor, 1)) {
    trend.set(cursor, { dateKey: cursor, total: 0, covered: 0, uncovered: 0 });
  }
  for (const document of documents) {
    counts.set(document.status, (counts.get(document.status) ?? 0) + 1);
    const point = trend.get(document.dateKey);
    if (point) {
      point.total += 1;
      if (["pending", "accepted", "completed"].includes(document.status)) point.covered += 1;
      if (document.status === "uncovered") point.uncovered += 1;
    }
  }

  const substituteIds = [
    ...new Set(
      documents
        .map((document) => document.substituteTeacherId?.toString())
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const meta = await teacherMetadata(substituteIds);
  const teacherCounts = new Map<string, { count: number; completed: number }>();
  for (const document of documents) {
    const id = document.substituteTeacherId?.toString();
    if (!id) continue;
    const entry = teacherCounts.get(id) ?? { count: 0, completed: 0 };
    entry.count += 1;
    if (document.status === "completed") entry.completed += 1;
    teacherCounts.set(id, entry);
  }

  const total = documents.length;
  const cancelled = counts.get("cancelled") ?? 0;
  const covered = ["pending", "accepted", "completed"].reduce(
    (sum, status) => sum + (counts.get(status as SubstitutionStatus) ?? 0),
    0,
  );
  const fallback = (counts.get("self_study") ?? 0) + (counts.get("combined") ?? 0);
  const denominator = total - cancelled;

  return {
    from,
    to,
    summary: {
      total,
      covered,
      uncovered: counts.get("uncovered") ?? 0,
      pending: counts.get("pending") ?? 0,
      accepted: counts.get("accepted") ?? 0,
      completed: counts.get("completed") ?? 0,
      fallback,
      cancelled,
      coverRate: denominator <= 0 ? 0 : Math.round((covered / denominator) * 1000) / 10,
      teachersUsed: substituteIds.length,
    },
    statusBreakdown: [...counts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    trend: [...trend.values()],
    topTeachers: [...teacherCounts.entries()]
      .map(([teacherId, entry]) => ({
        teacherId,
        teacherName: meta.get(teacherId)?.name ?? "Teacher",
        employeeCode: meta.get(teacherId)?.employeeCode ?? null,
        count: entry.count,
        completed: entry.completed,
      }))
      .sort((a, b) => b.count - a.count || a.teacherName.localeCompare(b.teacherName))
      .slice(0, 10),
    items: documents.map((document) => ({
      id: document._id.toString(),
      dateKey: document.dateKey,
      periodNo: document.periodNo,
      sectionCode: document.snapshot.sectionCode,
      subjectName: document.snapshot.subjectName,
      absentTeacherName: document.snapshot.absentTeacherName,
      substituteTeacherName: document.substituteTeacherId
        ? document.snapshot.substituteTeacherName || "Teacher"
        : null,
      status: document.status,
      reason: document.reason,
    })),
  };
}

export async function getWorkloadReport(weekStartInput?: string): Promise<WorkloadReportData> {
  const weekStartKey = weekStartOf(weekStartInput ?? toDateKey());
  const fairness = await getFairnessOverview(weekStartKey);
  const settings = getRuntimeSettings();
  return {
    weekStartKey,
    weekEndKey: weekEndOf(weekStartKey),
    targetPeriods: settings.maxPeriodsPerWeek,
    items: fairness.items,
    summary: {
      teachers: fairness.summary.teachers,
      averageEffectiveLoad: fairness.summary.averageEffectiveLoad,
      averageFairnessScore: fairness.summary.averageFairnessScore,
      overloadedTeachers: fairness.summary.overloadedTeachers,
      underloadedTeachers: fairness.items.filter(
        (item) => item.effectiveTeachingLoad < settings.maxPeriodsPerWeek,
      ).length,
      totalSubstitutions: fairness.summary.totalSubstitutions,
    },
  };
}

export async function getFairnessReport(weekStartInput?: string): Promise<FairnessReportData> {
  const weekStartKey = weekStartOf(weekStartInput ?? toDateKey());
  const fairness = await getFairnessOverview(weekStartKey);
  const settings = getRuntimeSettings();
  return {
    ...fairness,
    targetPeriods: settings.maxPeriodsPerWeek,
    weights: { ...settings.fairnessWeights },
    periodTimes: getRuntimePeriodTimes(),
  };
}

export async function getCoverageReport(academicYear?: string): Promise<CoverageReportData> {
  const workspace = await getAssignmentWorkspace(academicYear);
  const stages = new Map<string, CoverageStageRow>();
  const ensure = (stage: string): CoverageStageRow => {
    const row = stages.get(stage) ?? {
      stage,
      required: 0,
      covered: 0,
      gaps: 0,
      coverageRate: 100,
    };
    stages.set(stage, row);
    return row;
  };
  for (const assignment of workspace.assignments) {
    const row = ensure(assignment.stage);
    row.required += 1;
    row.covered += 1;
  }
  for (const gap of workspace.gaps) {
    const row = ensure(gap.stage);
    row.required += 1;
    row.gaps += 1;
  }
  const stageRows = [...stages.values()]
    .map((row) => ({
      ...row,
      coverageRate: row.required === 0 ? 100 : Math.round((row.covered / row.required) * 1000) / 10,
    }))
    .sort((a, b) => a.stage.localeCompare(b.stage));

  return {
    academicYear: workspace.academicYear,
    coverage: workspace.coverage,
    gaps: workspace.gaps,
    stages: stageRows,
  };
}

export async function getTeacherWorkload(
  teacherId: string,
  weekStartInput?: string,
): Promise<{
  weekStartKey: string;
  weekEndKey: string;
  targetPeriods: number;
  item: TeacherWeeklyStatItem;
}> {
  const weekStartKey = weekStartOf(weekStartInput ?? toDateKey());
  const fairness = await getFairnessOverview(weekStartKey);
  const item = fairness.items.find((entry) => entry.teacherId === teacherId);
  if (!item) {
    throw AppError.notFound("Workload data is not available for this week.", "WORKLOAD_NOT_FOUND");
  }
  return {
    weekStartKey,
    weekEndKey: weekEndOf(weekStartKey),
    targetPeriods: getRuntimeSettings().maxPeriodsPerWeek,
    item,
  };
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

function escapeCsv(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function csv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  return [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
}

export function attendanceReportCsv(report: AttendanceReportData): string {
  return csv(
    [
      "Teacher",
      "Employee code",
      "Main subject",
      "Records",
      ATTENDANCE_STATUS_LABELS.present,
      ATTENDANCE_STATUS_LABELS.absent,
      ATTENDANCE_STATUS_LABELS.late,
      ATTENDANCE_STATUS_LABELS.half_day,
      ATTENDANCE_STATUS_LABELS.leave,
      "Short duty days",
      "Average duty minutes",
    ],
    report.teachers.map((row) => [
      row.teacherName,
      row.employeeCode,
      row.mainSubject,
      row.records,
      row.present,
      row.absent,
      row.late,
      row.halfDay,
      row.leave,
      row.shortDuty,
      row.averageDutyMinutes,
    ]),
  );
}

export function dutyReportCsv(report: DutyReportData): string {
  return csv(
    ["Teacher", "Employee code", "Days", "Short duty days", "Average duty minutes", "Compliance %"],
    report.items.map((row) => [
      row.teacherName,
      row.employeeCode,
      row.records,
      row.shortDutyDays,
      row.averageDutyMinutes,
      row.complianceRate,
    ]),
  );
}

export function substitutionReportCsv(report: SubstitutionReportData): string {
  return csv(
    ["Date", "Period", "Section", "Subject", "Absent teacher", "Substitute", "Status", "Reason"],
    report.items.map((row) => [
      row.dateKey,
      row.periodNo,
      row.sectionCode,
      row.subjectName,
      row.absentTeacherName,
      row.substituteTeacherName,
      SUBSTITUTION_STATUS_LABELS[row.status],
      row.reason,
    ]),
  );
}

export function workloadReportCsv(report: WorkloadReportData): string {
  return csv(
    [
      "Teacher",
      "Employee code",
      "Assigned periods",
      "Substitutions",
      "Effective load",
      "Free periods",
      "Fairness score",
    ],
    report.items.map((row) => [
      row.teacherName,
      row.employeeCode,
      row.assignedPeriods,
      row.substitutionPeriods,
      row.effectiveTeachingLoad,
      row.freePeriods,
      row.fairnessScore,
    ]),
  );
}

export function coverageReportCsv(report: CoverageReportData): string {
  return csv(
    ["Section", "Class", "Subject", "Type", "Weekly periods"],
    report.gaps.map((gap) => [
      gap.sectionName,
      gap.className,
      gap.subjectName,
      gap.subjectType,
      gap.weeklyPeriods,
    ]),
  );
}
