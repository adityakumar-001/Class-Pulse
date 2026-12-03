import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Check, ClipboardList, Clock3, Plus, RefreshCw, X } from "lucide-react";
import {
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LEAVE_TYPES,
  addDaysToDateKey,
  dateKeyDayOfWeek,
  type LeaveRequestItem,
  type LeaveType,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { formatDateKeyLabel, formatShortDate, todayDateKey } from "@/lib/attendance";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";
import { LeaveStatusBadge } from "./LeaveStatusBadge";
import { leavesApi } from "./api";

type StatusFilter = "all" | "pending" | "approved" | "rejected" | "cancelled";

function countWorkingDays(from: string, to: string): number {
  if (!from || !to || from > to) return 0;
  let count = 0;
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 60) {
    const day = dateKeyDayOfWeek(cursor);
    if (day >= 1 && day <= 6) count += 1;
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }
  return count;
}

function rangeLabel(item: LeaveRequestItem): string {
  if (item.fromDateKey === item.toDateKey) return formatDateKeyLabel(item.fromDateKey);
  return `${formatDateKeyLabel(item.fromDateKey)} → ${formatDateKeyLabel(item.toDateKey)}`;
}

function statusTimeline(item: LeaveRequestItem): string {
  if (item.status === "approved") {
    return `Approved${item.reviewerName ? ` by ${item.reviewerName}` : ""}`;
  }
  if (item.status === "rejected") {
    return `Rejected${item.reviewerName ? ` by ${item.reviewerName}` : ""}`;
  }
  if (item.status === "cancelled") return "Withdrawn by you";
  return "Waiting for the admin";
}

export function TeacherLeavePage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [fromDateKey, setFromDateKey] = useState(todayDateKey());
  const [toDateKey, setToDateKey] = useState(todayDateKey());
  const [type, setType] = useState<LeaveType>("casual");
  const [reason, setReason] = useState("");
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestItem | null>(null);

  const query = useQuery({
    queryKey: ["teacher", "leaves", { status: statusFilter }],
    queryFn: () =>
      leavesApi.teacherList({
        status: statusFilter === "all" ? undefined : statusFilter,
        limit: 50,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      leavesApi.teacherCreate({
        fromDateKey,
        toDateKey,
        type,
        reason: reason.trim(),
      }),
    onSuccess: (result) => {
      toast.success(
        "Leave requested",
        `${result.request.workingDays} working day${result.request.workingDays === 1 ? "" : "s"} sent for approval.`,
      );
      setCreateOpen(false);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: ["teacher", "leaves"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "leaves"] });
    },
    onError: (error) => toast.error("Could not request leave", errorMessage(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => leavesApi.teacherCancel(id),
    onSuccess: (result) => {
      toast.success("Leave cancelled", result.message);
      setCancelTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["teacher", "leaves"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "leaves"] });
    },
    onError: (error) => toast.error("Could not cancel leave", errorMessage(error)),
  });

  const data = query.data;
  const counts = data?.counts;
  const overlapping = useMemo(
    () =>
      (data?.items ?? []).filter(
        (item) =>
          (item.status === "pending" || item.status === "approved") &&
          item.fromDateKey <= toDateKey &&
          item.toDateKey >= fromDateKey,
      ),
    [data?.items, fromDateKey, toDateKey],
  );
  const previewDays = countWorkingDays(fromDateKey, toDateKey);
  const maxDate = addDaysToDateKey(todayDateKey(), 90);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal · Phase 6"
        title="Leave requests"
        description="Plan time off and track approval. Approved leave blocks cover and updates the attendance register automatically."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              loading={query.isFetching}
              onClick={() => void query.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setFromDateKey(todayDateKey());
                setToDateKey(todayDateKey());
                setType("casual");
                setReason("");
                setCreateOpen(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Request leave
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Pending"
          value={counts?.pending ?? <Skeleton className="h-7 w-8" />}
          hint="Awaiting approval"
          icon={Clock3}
          tone="amber"
        />
        <StatCard
          label="Approved"
          value={counts?.approved ?? <Skeleton className="h-7 w-8" />}
          hint="Cover generated per day"
          icon={Check}
          tone="mint"
        />
        <StatCard
          label="Rejected"
          value={counts?.rejected ?? <Skeleton className="h-7 w-8" />}
          hint="See the review note"
          icon={X}
          tone="rose"
        />
        <StatCard
          label="Cancelled"
          value={counts?.cancelled ?? <Skeleton className="h-7 w-8" />}
          hint="Withdrawn by you"
          icon={CalendarDays}
          tone="violet"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "pending", "approved", "rejected", "cancelled"] as StatusFilter[]).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold transition",
                      statusFilter === status
                        ? "bg-brand-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/15",
                    )}
                  >
                    {status === "all" ? "All" : LEAVE_STATUS_LABELS[status]}
                  </button>
                ),
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {data?.total ?? 0} request{(data?.total ?? 0) === 1 ? "" : "s"}
            </p>
          </div>

          {query.isLoading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : query.isError ? (
            <div className="p-6">
              <EmptyState
                icon={RefreshCw}
                title="Could not load your leave requests"
                description={errorMessage(query.error)}
                action={<Button onClick={() => void query.refetch()}>Try again</Button>}
              />
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ClipboardList}
                title="No leave requests yet"
                description="Request casual, sick, comp-off, or other leave. The admin reviews it and cover is generated automatically."
                action={
                  <Button
                    onClick={() => setCreateOpen(true)}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Request leave
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {data.items.map((item) => (
                <div key={item.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{LEAVE_TYPE_LABELS[item.type]}</Badge>
                        <LeaveStatusBadge status={item.status} />
                        <span className="text-[11px] text-slate-400">
                          {item.calendarDays} calendar day{item.calendarDays === 1 ? "" : "s"}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                        {rangeLabel(item)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.workingDays} working day{item.workingDays === 1 ? "" : "s"} ·{" "}
                        {statusTimeline(item)}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.reason}
                      </p>
                      {item.reviewNote ? (
                        <p className="mt-1.5 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-500 dark:bg-white/5 dark:text-slate-400">
                          Review note: {item.reviewNote}
                        </p>
                      ) : null}
                    </div>
                    {item.status === "pending" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCancelTarget(item)}
                        leftIcon={<X className="h-3.5 w-3.5" />}
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300">
                <CalendarDays className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                How leave works
              </h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li>• Requests can cover up to 30 calendar days and cannot overlap.</li>
              <li>• Approval marks each working day as leave in the register.</li>
              <li>• Cover is generated for the periods that have not started yet.</li>
              <li>• Sundays and holidays need no cover and are skipped.</li>
              <li>• You are never asked to cover your own class or another absent teacher.</li>
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Upcoming leave
            </h2>
            <div className="mt-3 space-y-2">
              {(data?.items ?? [])
                .filter((item) => item.status === "approved" && item.toDateKey >= todayDateKey())
                .slice(0, 4)
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/5"
                  >
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {formatShortDate(item.fromDateKey)} – {formatShortDate(item.toDateKey)}
                    </span>
                    <Badge variant="mint">{LEAVE_TYPE_LABELS[item.type]}</Badge>
                  </div>
                ))}
              {(data?.items ?? []).filter(
                (item) => item.status === "approved" && item.toDateKey >= todayDateKey(),
              ).length === 0 ? (
                <p className="text-xs text-slate-400">No approved leave scheduled.</p>
              ) : null}
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request leave</DialogTitle>
            <DialogDescription>
              Choose the dates and type. The admin sees the request immediately.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="From"
                type="date"
                value={fromDateKey}
                min={todayDateKey()}
                max={maxDate}
                onChange={(event) => {
                  const next = event.target.value || todayDateKey();
                  setFromDateKey(next);
                  if (toDateKey < next) setToDateKey(next);
                }}
              />
              <Input
                label="To"
                type="date"
                value={toDateKey}
                min={fromDateKey}
                max={maxDate}
                onChange={(event) => setToDateKey(event.target.value || fromDateKey)}
              />
            </div>

            <Select
              label="Leave type"
              value={type}
              onChange={(event) => setType(event.target.value as LeaveType)}
            >
              {LEAVE_TYPES.map((leaveType) => (
                <option key={leaveType} value={leaveType}>
                  {LEAVE_TYPE_LABELS[leaveType]}
                </option>
              ))}
            </Select>

            <Textarea
              label="Reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Share enough context for the admin to decide…"
              maxLength={300}
              rows={3}
            />

            <div className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs text-brand-800 dark:border-brand-400/20 dark:bg-brand-500/10 dark:text-brand-200">
              <p className="font-semibold">
                {previewDays} working day{previewDays === 1 ? "" : "s"} in this range
              </p>
              <p className="mt-1 text-[11px]">
                Sundays and school holidays are skipped. Actual cover is generated when the admin
                approves the request.
              </p>
            </div>

            {reason.trim().length > 0 && reason.trim().length < 3 ? (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                Add at least 3 characters for the reason.
              </p>
            ) : null}
            {overlapping.length > 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                This range overlaps an existing request. Cancel or change that request first.
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={createMutation.isPending}
              disabled={
                reason.trim().length < 3 ||
                previewDays === 0 ||
                fromDateKey > toDateKey ||
                overlapping.length > 0
              }
              onClick={() => createMutation.mutate()}
              leftIcon={<Check className="h-4 w-4" />}
            >
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this leave request?</DialogTitle>
            <DialogDescription>
              {cancelTarget ? rangeLabel(cancelTarget) : ""} will be withdrawn. You can submit a new
              request for the same dates afterwards.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep request
            </Button>
            <Button
              variant="danger"
              loading={cancelMutation.isPending}
              onClick={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
            >
              Cancel request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
