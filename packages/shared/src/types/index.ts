import type { Role, UserStatus } from "../constants/index.js";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthPayload {
  user: AuthUser;
  accessToken: string;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
  };
  requestId?: string;
}

export type ApiEnvelope<T> = ApiSuccess<T> | ApiErrorBody;
