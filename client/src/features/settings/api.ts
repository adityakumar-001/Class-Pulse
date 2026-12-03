import type {
  SchoolSettingsData,
  SchoolSettingsUpdateInput,
  SchoolSettingsUpdateResult,
} from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

export const settingsApi = {
  get() {
    return apiRequest<SchoolSettingsData>("/admin/settings");
  },

  update(input: SchoolSettingsUpdateInput) {
    return apiRequest<SchoolSettingsUpdateResult>("/admin/settings", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },
};
