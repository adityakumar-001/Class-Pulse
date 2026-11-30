import type {
  AuthPayload,
  AuthUser,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
} from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

export const authApi = {
  login(input: LoginInput) {
    return apiRequest<AuthPayload>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
      skipAuthRetry: true,
    });
  },

  register(input: RegisterInput) {
    return apiRequest<{ user: AuthUser; message: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
      skipAuthRetry: true,
    });
  },

  logout() {
    return apiRequest<{ message: string }>("/auth/logout", {
      method: "POST",
      skipAuthRetry: true,
    });
  },

  me() {
    return apiRequest<{ user: AuthUser }>("/auth/me");
  },

  changePassword(input: ChangePasswordInput) {
    return apiRequest<{ message: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
};
