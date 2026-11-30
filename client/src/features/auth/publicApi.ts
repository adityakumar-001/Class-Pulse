import type { RegistrationOptions } from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

export const publicApi = {
  registrationOptions() {
    return apiRequest<RegistrationOptions>("/public/registration-options");
  },
};
