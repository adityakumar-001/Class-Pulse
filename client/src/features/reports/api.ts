import type {
  AttendanceReportData,
  CoverageReportData,
  DutyReportData,
  FairnessReportData,
  SubstitutionReportData,
  TeacherWeeklyStatItem,
  WorkloadReportData,
} from "@classpulse/shared";
import { apiDownload, apiRequest } from "@/lib/api";

function queryString(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface ReportFilters {
  from?: string;
  to?: string;
  weekStart?: string;
  teacherId?: string;
  academicYear?: string;
}

export type ReportKind =
  | "attendance"
  | "workload"
  | "substitutions"
  | "coverage"
  | "duty"
  | "fairness";

export interface TeacherWorkloadData {
  weekStartKey: string;
  weekEndKey: string;
  targetPeriods: number;
  item: TeacherWeeklyStatItem;
}

function reportParams(kind: ReportKind, filters: ReportFilters): Record<string, string | undefined> {
  if (kind === "workload" || kind === "fairness") {
    return { weekStart: filters.weekStart };
  }
  if (kind === "coverage") {
    return { academicYear: filters.academicYear };
  }
  if (kind === "attendance" || kind === "duty") {
    return { from: filters.from, to: filters.to, teacherId: filters.teacherId };
  }
  return { from: filters.from, to: filters.to };
}

export const reportsApi = {
  attendance(filters: ReportFilters = {}) {
    return apiRequest<AttendanceReportData>(
      `/admin/reports/attendance${queryString(reportParams("attendance", filters))}`,
    );
  },

  workload(filters: ReportFilters = {}) {
    return apiRequest<WorkloadReportData>(
      `/admin/reports/workload${queryString(reportParams("workload", filters))}`,
    );
  },

  substitutions(filters: ReportFilters = {}) {
    return apiRequest<SubstitutionReportData>(
      `/admin/reports/substitutions${queryString(reportParams("substitutions", filters))}`,
    );
  },

  coverage(filters: ReportFilters = {}) {
    return apiRequest<CoverageReportData>(
      `/admin/reports/coverage${queryString(reportParams("coverage", filters))}`,
    );
  },

  duty(filters: ReportFilters = {}) {
    return apiRequest<DutyReportData>(
      `/admin/reports/duty${queryString(reportParams("duty", filters))}`,
    );
  },

  fairness(filters: ReportFilters = {}) {
    return apiRequest<FairnessReportData>(
      `/admin/reports/fairness${queryString(reportParams("fairness", filters))}`,
    );
  },

  teacherWorkload(weekStart?: string) {
    return apiRequest<TeacherWorkloadData>(`/teacher/workload${queryString({ weekStart })}`);
  },

  teacherAttendance(month?: string) {
    return apiRequest<AttendanceReportData>(`/teacher/reports/attendance${queryString({ month })}`);
  },

  async downloadCsv(kind: ReportKind, filters: ReportFilters, filename: string) {
    const path = `/admin/reports/${kind}${queryString({
      ...reportParams(kind, filters),
      format: "csv",
    })}`;
    const { blob, filename: headerName } = await apiDownload(path);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = headerName ?? filename;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};
