import type {
  FairnessData,
  SubstitutionCandidatesData,
  SubstitutionGenerateInput,
  SubstitutionGenerateResult,
  SubstitutionListData,
  SubstitutionUpdateInput,
  SubstitutionUpdateResult,
  TeacherSubstitutionsData,
} from "@classpulse/shared";
import { apiDownload, apiRequest } from "@/lib/api";

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface AdminCoverParams {
  dateKey?: string;
  status?: string;
  teacherId?: string;
  sectionId?: string;
}

export const substitutionsApi = {
  adminList(params: AdminCoverParams = {}) {
    return apiRequest<SubstitutionListData>(
      `/admin/substitutions${queryString({
        dateKey: params.dateKey,
        status: params.status,
        teacherId: params.teacherId,
        sectionId: params.sectionId,
      })}`,
    );
  },

  adminGenerate(input: SubstitutionGenerateInput) {
    return apiRequest<SubstitutionGenerateResult>("/admin/substitutions/generate", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  adminCandidates(id: string, allowOverload = false) {
    return apiRequest<SubstitutionCandidatesData>(
      `/admin/substitutions/${id}/candidates${queryString({ allowOverload })}`,
    );
  },

  adminUpdate(id: string, input: SubstitutionUpdateInput) {
    return apiRequest<SubstitutionUpdateResult>(`/admin/substitutions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  async adminExport(dateKey: string) {
    return apiDownload(`/admin/substitutions/export${queryString({ dateKey })}`);
  },

  adminFairness(weekStart?: string) {
    return apiRequest<FairnessData>(
      `/admin/substitutions/fairness${queryString({ weekStart })}`,
    );
  },

  teacherList(params: { from?: string; to?: string; status?: string } = {}) {
    return apiRequest<TeacherSubstitutionsData>(
      `/teacher/substitutions${queryString({
        from: params.from,
        to: params.to,
        status: params.status,
      })}`,
    );
  },

  teacherAccept(id: string) {
    return apiRequest<SubstitutionUpdateResult>(`/teacher/substitutions/${id}/accept`, {
      method: "POST",
    });
  },

  teacherDecline(id: string, reason: string) {
    return apiRequest<SubstitutionUpdateResult>(`/teacher/substitutions/${id}/decline`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  teacherComplete(id: string) {
    return apiRequest<SubstitutionUpdateResult>(`/teacher/substitutions/${id}/complete`, {
      method: "POST",
    });
  },
};
