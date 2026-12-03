import type {
  AdminOverview,
  AuditListQuery,
  AuditLogData,
  CatalogData,
  ClassLevelSummary,
  CurriculumRuleUpdateInput,
  SectionCreateInput,
  SectionSummary,
  SectionUpdateInput,
  SubjectSummary,
  SubjectUpdateInput,
  TeacherDetailData,
  TeacherListData,
  TeacherStatusResult,
  TeacherStatusUpdateInput,
  TeacherUpdateInput,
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

export interface TeacherListParams {
  status?: "all" | "pending" | "active" | "suspended" | "rejected";
  search?: string;
  subjectId?: string;
  page?: number;
  limit?: number;
}

export const adminApi = {
  overview() {
    return apiRequest<AdminOverview>("/admin/overview");
  },

  teachers(params: TeacherListParams = {}) {
    return apiRequest<TeacherListData>(
      `/admin/teachers${queryString({
        status: params.status,
        search: params.search,
        subjectId: params.subjectId,
        page: params.page,
        limit: params.limit,
      })}`,
    );
  },

  teacher(id: string) {
    return apiRequest<TeacherDetailData>(`/admin/teachers/${id}`);
  },

  updateTeacher(id: string, input: TeacherUpdateInput) {
    return apiRequest<TeacherDetailData>(`/admin/teachers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  updateTeacherStatus(id: string, input: TeacherStatusUpdateInput) {
    return apiRequest<TeacherStatusResult>(`/admin/teachers/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  resetTeacherPassword(id: string) {
    return apiRequest<TeacherStatusResult>(`/admin/teachers/${id}/reset-password`, {
      method: "POST",
    });
  },

  deactivateTeacher(id: string) {
    return apiRequest<TeacherStatusResult>(`/admin/teachers/${id}`, {
      method: "DELETE",
    });
  },

  catalog(academicYear?: string) {
    return apiRequest<CatalogData>(`/admin/catalog${queryString({ academicYear })}`);
  },

  updateSubject(id: string, input: SubjectUpdateInput) {
    return apiRequest<SubjectSummary>(`/admin/subjects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  updateClassLevel(id: string, input: { name?: string; sectionCount?: number; active?: boolean }) {
    return apiRequest<ClassLevelSummary>(`/admin/class-levels/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  createSection(input: SectionCreateInput) {
    return apiRequest<SectionSummary>("/admin/sections", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateSection(id: string, input: SectionUpdateInput) {
    return apiRequest<SectionSummary>(`/admin/sections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  updateCurriculumRule(id: string, input: CurriculumRuleUpdateInput) {
    return apiRequest<CatalogData["curriculumRules"]>(`/admin/curriculum-rules/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  auditLogs(params: Partial<AuditListQuery> = {}) {
    return apiRequest<AuditLogData>(
      `/admin/audit${queryString({
        page: params.page,
        limit: params.limit,
        entityType: params.entityType,
        action: params.action,
        actorId: params.actorId,
        entityId: params.entityId,
        search: params.search,
        from: params.from,
        to: params.to,
      })}`,
    );
  },
};
