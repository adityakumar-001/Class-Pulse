import type { TeacherProfileData, TeacherProfileUpdateInput } from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

export const profileApi = {
  get() {
    return apiRequest<TeacherProfileData>("/profile");
  },

  update(input: TeacherProfileUpdateInput) {
    return apiRequest<TeacherProfileData>("/profile", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },
};
