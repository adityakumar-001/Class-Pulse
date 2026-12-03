import type {
  AccountUpdateInput,
  AvatarUploadInput,
  ProfileAccountResult,
  TeacherProfileData,
  TeacherProfileUpdateInput,
} from "@classpulse/shared";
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

  updateAccount(input: AccountUpdateInput) {
    return apiRequest<ProfileAccountResult>("/profile/account", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  updateAvatar(input: AvatarUploadInput) {
    return apiRequest<ProfileAccountResult>("/profile/avatar", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },

  removeAvatar() {
    return apiRequest<ProfileAccountResult>("/profile/avatar", {
      method: "DELETE",
    });
  },
};
