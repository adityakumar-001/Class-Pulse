import type {
  AdminAttendanceBoard,
  AdminAttendanceBulkInput,
  AdminAttendanceBulkResult,
  AdminAttendanceSummary,
  AdminAttendanceUpdateResult,
  AdminAttendanceUpsertInput,
  AttendanceCheckInResult,
  AttendanceCheckOutResult,
  AttendanceHistoryData,
  AttendanceMonthSummary,
  HolidayCreateInput,
  HolidaySummary,
  TeacherAttendanceToday,
} from "@classpulse/shared";
import { apiDownload, apiRequest } from "@/lib/api";

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface AdminBoardParams {
  dateKey?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const attendanceApi = {
  adminBoard(params: AdminBoardParams = {}) {
    return apiRequest<AdminAttendanceBoard>(
      `/admin/attendance${queryString({
        dateKey: params.dateKey,
        status: params.status,
        search: params.search,
        page: params.page,
        limit: params.limit,
      })}`,
    );
  },

  adminSummary(dateKey?: string) {
    return apiRequest<AdminAttendanceSummary>(
      `/admin/attendance/summary${queryString({ dateKey })}`,
    );
  },

  adminUpsert(teacherId: string, input: AdminAttendanceUpsertInput) {
    return apiRequest<AdminAttendanceUpdateResult>(`/admin/attendance/${teacherId}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },

  adminBulk(input: AdminAttendanceBulkInput) {
    return apiRequest<AdminAttendanceBulkResult>("/admin/attendance/bulk", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  adminRecalculate(teacherId: string, dateKey: string) {
    return apiRequest<AdminAttendanceUpdateResult>(
      `/admin/attendance/${teacherId}/recalculate-duty`,
      {
        method: "POST",
        body: JSON.stringify({ dateKey }),
      },
    );
  },

  async exportCsv(from?: string, to?: string) {
    return apiDownload(`/admin/attendance/export${queryString({ from, to, format: "csv" })}`);
  },

  holidays(from?: string, to?: string) {
    return apiRequest<HolidaySummary[]>(`/admin/attendance/holidays${queryString({ from, to })}`);
  },

  createHoliday(input: HolidayCreateInput) {
    return apiRequest<HolidaySummary>("/admin/attendance/holidays", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  deleteHoliday(id: string) {
    return apiRequest<HolidaySummary>(`/admin/attendance/holidays/${id}`, {
      method: "DELETE",
    });
  },

  teacherToday() {
    return apiRequest<TeacherAttendanceToday>("/teacher/attendance/today");
  },

  teacherCheckIn() {
    return apiRequest<AttendanceCheckInResult>("/teacher/attendance/check-in", {
      method: "POST",
    });
  },

  teacherCheckOut() {
    return apiRequest<AttendanceCheckOutResult>("/teacher/attendance/check-out", {
      method: "POST",
    });
  },

  teacherHistory(params: { from?: string; to?: string; page?: number; limit?: number } = {}) {
    return apiRequest<AttendanceHistoryData>(
      `/teacher/attendance${queryString({
        from: params.from,
        to: params.to,
        page: params.page,
        limit: params.limit,
      })}`,
    );
  },

  teacherMonth(month?: string) {
    return apiRequest<AttendanceMonthSummary>(
      `/teacher/attendance/summary${queryString({ month })}`,
    );
  },
};
