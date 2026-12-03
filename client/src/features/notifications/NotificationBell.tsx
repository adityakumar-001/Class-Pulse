import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import type { NotificationItem } from "@classpulse/shared";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/stores/authStore";
import { notificationApi } from "./api";

function linkOf(notification: NotificationItem): string | null {
  const link = notification.data?.link;
  return typeof link === "string" && link.startsWith("/") ? link : null;
}

function relative(value: string): string {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.user?.role ?? "teacher");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const unreadQuery = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => notificationApi.unreadCount(),
    refetchInterval: 60_000,
  });

  const recentQuery = useQuery({
    queryKey: ["notifications", "recent"],
    queryFn: () => notificationApi.list({ page: 1, limit: 5 }),
    enabled: open,
  });

  const readAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const unreadCount = unreadQuery.data?.unreadCount ?? 0;
  const notificationsPath = role === "admin" ? "/admin/notifications" : "/teacher/notifications";
  const items = recentQuery.data?.items ?? [];

  const openNotification = (notification: NotificationItem) => {
    if (!notification.readAt) {
      void notificationApi
        .markRead(notification.id)
        .then(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }))
        .catch(() => undefined);
    }
    setOpen(false);
    const link = linkOf(notification);
    if (link) navigate(link);
    else navigate(notificationsPath);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-ink-950">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[min(22rem,calc(100vw-2rem))] animate-[rise-in_150ms_ease-out] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-ink-800"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5 dark:border-white/10">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</p>
            <button
              type="button"
              onClick={() => readAllMutation.mutate()}
              disabled={unreadCount === 0 || readAllMutation.isPending}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 transition-colors hover:text-brand-700 disabled:opacity-40 dark:text-brand-400"
            >
              <CheckCheck className="h-3 w-3" /> Mark all read
            </button>
          </div>

          {recentQuery.isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-white/5"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-5 w-5 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                You’re all caught up
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                New notices will appear here.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto p-1.5">
              {items.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(notification)}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-white/5",
                      notification.readAt ? undefined : "bg-brand-50/50 dark:bg-brand-500/[0.06]",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                        notification.readAt ? "bg-transparent" : "bg-brand-500",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {notification.title}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-slate-400">
                          {relative(notification.createdAt)}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {notification.body}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link
            to={notificationsPath}
            onClick={() => setOpen(false)}
            className="block border-t border-slate-100 px-3.5 py-2.5 text-center text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50 dark:border-white/10 dark:text-brand-400 dark:hover:bg-white/5"
          >
            View all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}
