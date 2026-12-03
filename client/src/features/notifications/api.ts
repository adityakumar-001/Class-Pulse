import type {
  NotificationListData,
  NotificationListQuery,
} from "@classpulse/shared";
import { apiRequest } from "@/lib/api";

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export const notificationApi = {
  list(params: Partial<NotificationListQuery> = {}) {
    return apiRequest<NotificationListData>(
      `/notifications${queryString({
        unreadOnly: params.unreadOnly ? "true" : undefined,
        type: params.type,
        page: params.page,
        limit: params.limit,
      })}`,
    );
  },

  unreadCount() {
    return apiRequest<{ unreadCount: number }>("/notifications/unread-count");
  },

  markRead(id: string) {
    return apiRequest<NotificationListData["items"][number]>(
      `/notifications/${id}/read`,
      { method: "PATCH" },
    );
  },

  markAllRead() {
    return apiRequest<{ updated: number; unreadCount: number }>("/notifications/read-all", {
      method: "POST",
    });
  },
};
