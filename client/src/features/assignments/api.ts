import type {
  AssignmentUpsertInput,
  AssignmentUpsertResult,
  AssignmentWorkspaceData,
  AutoAllocateAssignmentResult,
  AutoAllocateAssignmentsInput,
  TeacherAssignmentData,
} from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

export const assignmentsApi = {
  workspace() {
    return apiRequest<AssignmentWorkspaceData>("/admin/assignments");
  },

  upsert(sectionId: string, subjectId: string, input: AssignmentUpsertInput) {
    return apiRequest<AssignmentUpsertResult>(
      `/admin/assignments/${sectionId}/${subjectId}`,
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
    );
  },

  autoAllocate(input: AutoAllocateAssignmentsInput) {
    return apiRequest<AutoAllocateAssignmentResult>("/admin/assignments/auto-allocate", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  mine() {
    return apiRequest<TeacherAssignmentData>("/teacher/assignments");
  },
};
