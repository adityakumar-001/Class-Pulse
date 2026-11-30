import { SESSION_HINT_COOKIE_NAME, type ApiEnvelope, type AuthPayload } from "@classpulse/shared";
import { useAuthStore } from "@/stores/authStore";

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "/api/v1";

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: ApiErrorDetail[];
  readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiErrorDetail[],
    requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.requestId = requestId;
  }
}

async function readBody(response: Response): Promise<ApiEnvelope<unknown> | null> {
  try {
    return (await response.json()) as ApiEnvelope<unknown>;
  } catch {
    return null;
  }
}

let refreshInFlight: Promise<boolean> | null = null;

function hasSessionHint(): boolean {
  return document.cookie.split(";").some((part) => part.trim() === `${SESSION_HINT_COOKIE_NAME}=1`);
}

function clearSessionHint(): void {
  document.cookie = `${SESSION_HINT_COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=Lax`;
}

async function performRefresh(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    });

    const body = await readBody(response);

    if (!response.ok || !body || body.success !== true) {
      if (response.status === 401 || response.status === 403) {
        clearSessionHint();
      }
      useAuthStore.getState().clear();
      return false;
    }

    const data = body.data as AuthPayload;
    useAuthStore.getState().setAuth(data.user, data.accessToken);
    return true;
  } catch {
    useAuthStore.getState().clear();
    return false;
  } finally {
    refreshInFlight = null;
  }
}

export function refreshAccessToken(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh();
  }
  return refreshInFlight;
}

/** Called once on app boot to restore a session from the refresh cookie. */
export async function bootstrapSession(): Promise<void> {
  if (!hasSessionHint()) {
    useAuthStore.getState().setStatus("unauthenticated");
    return;
  }

  const restored = await refreshAccessToken();
  useAuthStore.getState().setStatus(restored ? "authenticated" : "unauthenticated");
}

interface ApiRequestOptions extends RequestInit {
  skipAuthRetry?: boolean;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { skipAuthRetry = false, ...init } = options;

  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");

  const token = useAuthStore.getState().accessToken;
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Could not reach the ClassPulse server. Check that it is running and try again.",
    );
  }

  if (response.status === 401 && !skipAuthRetry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipAuthRetry: true });
    }
  }

  const body = await readBody(response);

  if (!response.ok || !body || body.success !== true) {
    if (body && body.success === false) {
      throw new ApiError(
        response.status,
        body.error.code,
        body.error.message,
        body.error.details,
        body.requestId,
      );
    }

    throw new ApiError(
      response.status,
      "REQUEST_FAILED",
      "Something went wrong. Please try again.",
    );
  }

  return body.data as T;
}

/** Authenticated binary download, used for CSV exports. */
export async function apiDownload(
  path: string,
  skipAuthRetry = false,
): Promise<{ blob: Blob; filename: string | null }> {
  const headers = new Headers({ Accept: "text/csv, application/octet-stream" });
  const token = useAuthStore.getState().accessToken;
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Could not reach the ClassPulse server. Check that it is running and try again.",
    );
  }

  if (response.status === 401 && !skipAuthRetry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiDownload(path, true);
    }
  }

  if (!response.ok) {
    const body = await readBody(response);
    if (body && body.success === false) {
      throw new ApiError(
        response.status,
        body.error.code,
        body.error.message,
        body.error.details,
        body.requestId,
      );
    }
    throw new ApiError(response.status, "DOWNLOAD_FAILED", "The download could not be prepared.");
  }

  const disposition = response.headers.get("content-disposition") ?? "";
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
  return {
    blob: await response.blob(),
    filename: filenameMatch?.[1] ?? null,
  };
}
