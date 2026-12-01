import type {
  TeacherTimetableData,
  TimetableDetailData,
  TimetableGenerateInput,
  TimetableGenerateResult,
  TimetableListData,
  TimetablePublishInput,
  TimetablePublishResult,
  TimetableSlotsData,
  TimetableSlotUpdateInput,
  TimetableSlotUpdateResult,
  TimetableTodayData,
  TimetableValidationReport,
} from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

export const timetablesApi = {
  list(academicYear?: string) {
    const query = academicYear ? `?academicYear=${encodeURIComponent(academicYear)}` : "";
    return apiRequest<TimetableListData>(`/admin/timetables${query}`);
  },

  detail(id: string) {
    return apiRequest<TimetableDetailData>(`/admin/timetables/${id}`);
  },

  slots(id: string) {
    return apiRequest<TimetableSlotsData>(`/admin/timetables/${id}/slots`);
  },

  validation(id: string) {
    return apiRequest<TimetableValidationReport>(`/admin/timetables/${id}/validation`);
  },

  generate(input: TimetableGenerateInput) {
    return apiRequest<TimetableGenerateResult>("/admin/timetables/generate", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  publish(id: string, input: TimetablePublishInput) {
    return apiRequest<TimetablePublishResult>(`/admin/timetables/${id}/publish`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateSlot(id: string, slotId: string, input: TimetableSlotUpdateInput) {
    return apiRequest<TimetableSlotUpdateResult>(`/admin/timetables/${id}/slots/${slotId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  deleteDraft(id: string) {
    return apiRequest<{ id: string; deleted: boolean }>(`/admin/timetables/${id}`, {
      method: "DELETE",
    });
  },

  mine() {
    return apiRequest<TeacherTimetableData>("/teacher/timetable");
  },

  today() {
    return apiRequest<TimetableTodayData>("/teacher/timetable/today");
  },

  todayForWorkspace() {
    return apiRequest<TimetableTodayData>("/timetable/today");
  },

  section(sectionId: string) {
    return apiRequest<TimetableSlotsData>(`/timetable/section/${sectionId}`);
  },
};
