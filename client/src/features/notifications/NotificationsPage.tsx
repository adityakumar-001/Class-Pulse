import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  type LucideIcon,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ShieldAlert,
  Shuffle,
  UserPlus,
  UserX,
} from "lucide-react";
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_TYPE_LABELS,
  type NotificationItem,
  type NotificationType,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { notificationApi } from "@/features/notifications/api";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, timeAgo } from "@/lib/format";
import { toast } from "@/stores/toastStore";

const typeIcons: Record<NotificationType, LucideIcon> = {
  teacher_registered: UserPlus,
  teacher_approved: CheckCircle2,
  teacher_rejected: UserX,
  teacher_suspended: ShieldAlert,
  attendance_marked: CalendarClock,
  short_duty: CalendarClock,
  substitution_assigned: Shuffle,
  substitution_accepted: CheckCircle2,
  substitution_declined: ShieldAlert,
  substitution_uncovered: Shuffle,
  timetable_published: CalendarClock,
  leave_submitted: ClipboardList,
  leave_decided: ClipboardList,
};

const typeTones: Partial<Record<NotificationType, string>> = {
  teacher_registered: "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300",
  teacher_approved: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
  teacher_rejected: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300",
  teacher_suspended: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300",
  substitution_assigned: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300",
  substitution_uncovered: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300",
  leave_submitted: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
  leave_decided: "bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300",
  timetable_published: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300",
};

function linkOf(notification: NotificationItem): string | null {
  const link = notification.data?.link;
  return typeof link === "string" && link.startsWith("/") ? link : null;
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [type, setType] = useState<NotificationType | "">("");

  const query = useQuery({
    queryKey: ["notifications", "list", { page, unreadOnly, type }],
    queryFn: () =>
      notificationApi.list({
        page,
        limit: 20,
        unreadOnly,
        type: type || undefined,
      }),
    refetchInterval: 60_000,
  });

  const readMutation = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const readAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(
        "All caught up",
        `${result.updated} notification${result.updated === 1 ? "" : "s"} marked read.`,
      );
    },
    onError: (error) => toast.error("Could not mark all read", errorMessage(error)),
  });

  const data = query.data;

  const openNotification = (notification: NotificationItem) => {
    if (!notification.readAt) readMutation.mutate(notification.id);
    const link = linkOf(notification);
    if (link) navigate(link);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace · Phase 7"
        title="Notifications"
        description="Cover assignments, leave decisions, timetable publications, and account updates in one place."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={data && data.unreadCount > 0 ? "brand" : "neutral"}>
              {data?.unreadCount ?? 0} unread
            </Badge>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              onClick={() => readAllMutation.mutate()}
              loading={readAllMutation.isPending}
              disabled={!data || data.unreadCount === 0}
            >
              Mark all read
            </Button>
          </div>
        }
      />

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setUnreadOnly(false);
              setPage(1);
            }}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              !unreadOnly
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5",
            )}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => {
              setUnreadOnly(true);
              setPage(1);
            }}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              unreadOnly
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5",
            )}
          >
            Unread only
          </button>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value as NotificationType | "");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-ink-800 dark:text-slate-300"
            aria-label="Filter notifications by type"
          >
            <option value="">All types</option>
            {NOTIFICATION_TYPES.map((entry) => (
              <option key={entry} value={entry}>
                {NOTIFICATION_TYPE_LABELS[entry]}
              </option>
            ))}
          </select>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void query.refetch()}
            loading={query.isFetching}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {query.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <EmptyState
          icon={RefreshCw}
          title="Could not load notifications"
          description={errorMessage(query.error)}
          action={<Button onClick={() => void query.refetch()}>Try again</Button>}
        />
      ) : (data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={BellOff}
          title={unreadOnly || type ? "Nothing matches these filters" : "No notifications yet"}
          description={
            unreadOnly || type
              ? "Try clearing the type filter or switching back to all notifications."
              : "Cover assignments, leave decisions, and timetable publications will show up here."
          }
        />
      ) : (
        <>
          <ul className="space-y-2">
            {data?.items.map((notification) => {
              const Icon = typeIcons[notification.type];
              const link = linkOf(notification);
              return (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(notification)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl border bg-white p-4 text-left transition-colors dark:bg-white/[0.02]",
                      notification.readAt
                        ? "border-slate-100 hover:border-slate-200 dark:border-white/5 dark:hover:border-white/10"
                        : "border-brand-100 bg-brand-50/40 hover:border-brand-200 dark:border-brand-500/20 dark:bg-brand-500/[0.04] dark:hover:border-brand-500/30",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        typeTones[notification.type] ??
                          "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {notification.title}
                        </span>
                        {!notification.readAt ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                        ) : null}
                        <span className="ml-auto text-[11px] text-slate-400">
                          {timeAgo(notification.createdAt)}
                        </span>
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {notification.body}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span>{NOTIFICATION_TYPE_LABELS[notification.type]}</span>
                        <span>·</span>
                        <span>{formatDateTime(notification.createdAt)}</span>
                        {link ? (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-brand-600 dark:text-brand-400">
                              Open
                            </span>
                          </>
                        ) : null}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Page {data?.page ?? 1} of {data?.totalPages ?? 1} · {data?.total ?? 0} notifications
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={(data?.page ?? 1) <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                leftIcon={<ChevronLeft className="h-4 w-4" />}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={(data?.page ?? 1) >= (data?.totalPages ?? 1)}
                onClick={() => setPage((value) => value + 1)}
                rightIcon={<ChevronRight className="h-4 w-4" />}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
        <Bell className="h-3 w-3" /> Notifications are kept for 90 days. Realtime updates arrive
        while the app is open.
        {data?.unreadCount ? (
          <Link
            to="?unread=1"
            onClick={(event) => {
              event.preventDefault();
              setUnreadOnly(true);
              setPage(1);
            }}
            className="font-semibold text-brand-600 dark:text-brand-400"
          >
            Show unread
          </Link>
        ) : null}
      </p>
    </div>
  );
}
