import type {
  LeaveCancelResult,
  LeaveCreateInput,
  LeaveListData,
  LeaveReviewInput,
  LeaveReviewResult,
} from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface LeaveListParams {
  status?: string;
  teacherId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export const leavesApi = {
  adminList(params: LeaveListParams = {}) {
    return apiRequest<LeaveListData>(
      `/admin/leaves${queryString({
        status: params.status,
        teacherId: params.teacherId,
        from: params.from,
        to: params.to,
        page: params.page,
        limit: params.limit,
      })}`,
    );
  },

  adminReview(id: string, input: LeaveReviewInput) {
    return apiRequest<LeaveReviewResult>(`/admin/leaves/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  teacherList(params: LeaveListParams = {}) {
    return apiRequest<LeaveListData>(
      `/teacher/leaves${queryString({
        status: params.status,
        page: params.page,
        limit: params.limit,
      })}`,
    );
  },

  teacherCreate(input: LeaveCreateInput) {
    return apiRequest<{ request: LeaveReviewResult["request"] }>("/teacher/leaves", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  teacherCancel(id: string) {
    return apiRequest<LeaveCancelResult>(`/teacher/leaves/${id}/cancel`, {
      method: "PATCH",
    });
  },
};
