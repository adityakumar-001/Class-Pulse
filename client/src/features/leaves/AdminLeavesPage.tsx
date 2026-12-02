import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  X,
} from "lucide-react";
import {
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  type LeaveRequestItem,
  type LeaveStatus,
} from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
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
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { Textarea } from "@/components/ui/Textarea";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { formatDateKeyLabel, formatShortDate } from "@/lib/attendance";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";
import { LeaveStatusBadge } from "./LeaveStatusBadge";
import { leavesApi } from "./api";

type StatusFilter = "all" | LeaveStatus;

function dateRange(item: LeaveRequestItem): string {
  if (item.fromDateKey === item.toDateKey) return formatDateKeyLabel(item.fromDateKey);
  return `${formatShortDate(item.fromDateKey)} → ${formatShortDate(item.toDateKey)}`;
}

export function AdminLeavesPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [page, setPage] = useState(1);
  const [reviewTarget, setReviewTarget] = useState<LeaveRequestItem | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved");
  const [reviewNote, setReviewNote] = useState("");

  const query = useQuery({
    queryKey: ["admin", "leaves", { status: statusFilter, page }],
    queryFn: () =>
      leavesApi.adminList({
        status: statusFilter === "all" ? undefined : statusFilter,
        page,
        limit: 15,
      }),
  });

  const reviewMutation = useMutation({
    mutationFn: () => {
      if (!reviewTarget) throw new Error("Choose a leave request first.");
      return leavesApi.adminReview(reviewTarget.id, {
        status: reviewStatus,
        reviewNote: reviewNote.trim() || undefined,
      });
    },
    onSuccess: (result) => {
      toast.success(
        reviewStatus === "approved" ? "Leave approved" : "Leave rejected",
        result.message,
      );
      setReviewTarget(null);
      setReviewNote("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "leaves"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "substitutions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "attendance"] });
      void queryClient.invalidateQueries({ queryKey: ["teacher", "leaves"] });
    },
    onError: (error) => toast.error("Could not review leave", errorMessage(error)),
  });

  const data = query.data;
  const counts = data?.counts;

  const openReview = (item: LeaveRequestItem, status: "approved" | "rejected") => {
    setReviewTarget(item);
    setReviewStatus(status);
    setReviewNote("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations · Phase 6"
        title="Leave requests"
        description="Approve planned leave, apply it to the attendance register, and generate fair cover for every working day in the range."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Pending"
          value={counts?.pending ?? <Skeleton className="h-7 w-8" />}
          hint="Waiting for a decision"
          icon={ClipboardList}
          tone="amber"
        />
        <StatCard
          label="Approved"
          value={counts?.approved ?? <Skeleton className="h-7 w-8" />}
          hint="Applied to attendance"
          icon={CalendarCheck}
          tone="mint"
        />
        <StatCard
          label="Rejected"
          value={counts?.rejected ?? <Skeleton className="h-7 w-8" />}
          hint="Kept for the record"
          icon={X}
          tone="rose"
        />
        <StatCard
          label="Cancelled"
          value={counts?.cancelled ?? <Skeleton className="h-7 w-8" />}
          hint="Withdrawn by the teacher"
          icon={CalendarDays}
          tone="violet"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as StatusFilter);
                setPage(1);
              }}
              className="h-9 w-44 text-xs"
              aria-label="Leave status"
            >
              <option value="all">All statuses</option>
              {(["pending", "approved", "rejected", "cancelled"] as LeaveStatus[]).map(
                (status) => (
                  <option key={status} value={status}>
                    {LEAVE_STATUS_LABELS[status]}
                  </option>
                ),
              )}
            </Select>
            {statusFilter !== "all" ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-white">{data?.total ?? 0}</span>{" "}
            request{(data?.total ?? 0) === 1 ? "" : "s"} in this view
          </p>
        </div>

        {query.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="p-6">
            <EmptyState
              icon={RefreshCw}
              title="Could not load leave requests"
              description={errorMessage(query.error)}
              action={<Button onClick={() => void query.refetch()}>Try again</Button>}
            />
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ClipboardList}
              title={statusFilter === "pending" ? "No pending requests" : "No leave requests here"}
              description={
                statusFilter === "pending"
                  ? "New teacher requests appear here and on the admin dashboard in realtime."
                  : "Change the status filter to see other requests."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden lg:block">
              <Table>
                <THead>
                  <TR>
                    <TH>Teacher</TH>
                    <TH>Type</TH>
                    <TH>Dates</TH>
                    <TH>Working days</TH>
                    <TH>Reason</TH>
                    <TH>Status</TH>
                    <TH>Reviewed by</TH>
                    <TH className="text-right">Action</TH>
                  </TR>
                </THead>
                <TBody>
                  {data.items.map((item) => (
                    <TR key={item.id}>
                      <TD>
                        <div className="flex items-center gap-3">
                          <Avatar name={item.teacherName} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-white">
                              {item.teacherName}
                            </p>
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="font-mono text-[10px] text-slate-400">
                                {item.employeeCode ?? "—"}
                              </span>
                              <SubjectBadge subject={item.mainSubject} />
                            </div>
                          </div>
                        </div>
                      </TD>
                      <TD>
                        <Badge variant="outline">{LEAVE_TYPE_LABELS[item.type]}</Badge>
                      </TD>
                      <TD>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {dateRange(item)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {item.calendarDays} calendar day{item.calendarDays === 1 ? "" : "s"}
                        </p>
                      </TD>
                      <TD>{item.workingDays}</TD>
                      <TD>
                        <p
                          className="max-w-[220px] truncate text-xs text-slate-500 dark:text-slate-400"
                          title={item.reason}
                        >
                          {item.reason}
                        </p>
                      </TD>
                      <TD>
                        <LeaveStatusBadge status={item.status} />
                      </TD>
                      <TD>
                        {item.reviewerName ? (
                          <>
                            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                              {item.reviewerName}
                            </p>
                            {item.reviewNote ? (
                              <p className="max-w-[140px] truncate text-[10px] text-slate-400">
                                {item.reviewNote}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TD>
                      <TD>
                        {item.status === "pending" ? (
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                              onClick={() => openReview(item, "rejected")}
                            >
                              Reject
                            </Button>
                            <Button size="sm" onClick={() => openReview(item, "approved")}>
                              Approve
                            </Button>
                          </div>
                        ) : (
                          <p className="text-right text-[10px] text-slate-400">
                            {item.reviewedAt
                              ? new Intl.DateTimeFormat("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                }).format(new Date(item.reviewedAt))
                              : "—"}
                          </p>
                        )}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/5 lg:hidden">
              {data.items.map((item) => (
                <div key={item.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={item.teacherName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {item.teacherName}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {dateRange(item)} · {item.workingDays} working day
                          {item.workingDays === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                    <LeaveStatusBadge status={item.status} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline">{LEAVE_TYPE_LABELS[item.type]}</Badge>
                    <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {item.reason}
                    </span>
                  </div>
                  {item.status === "pending" ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openReview(item, "rejected")}
                      >
                        Reject
                      </Button>
                      <Button size="sm" onClick={() => openReview(item, "approved")}>
                        Approve
                      </Button>
                    </div>
                  ) : item.reviewerName ? (
                    <p className="mt-2 text-[11px] text-slate-400">
                      Reviewed by {item.reviewerName}
                      {item.reviewNote ? ` · ${item.reviewNote}` : ""}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 p-4 dark:border-white/10 sm:flex-row">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Page {data.page} of {Math.max(1, Math.ceil(data.total / data.limit))} ·{" "}
                {data.total} requests
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= Math.ceil(data.total / data.limit)}
                  onClick={() => setPage((value) => value + 1)}
                  rightIcon={<ChevronRight className="h-4 w-4" />}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewStatus === "approved" ? "Approve" : "Reject"} leave request
            </DialogTitle>
            <DialogDescription>
              {reviewTarget?.teacherName} · {reviewTarget ? dateRange(reviewTarget) : ""} ·{" "}
              {reviewTarget ? LEAVE_TYPE_LABELS[reviewTarget.type] : ""}
            </DialogDescription>
          </DialogHeader>

          {reviewTarget ? (
            <div className="space-y-3">
              <div className="surface-muted space-y-1.5 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Working days</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {reviewTarget.workingDays}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Calendar days</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {reviewTarget.calendarDays}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-slate-500 dark:text-slate-400">Reason</span>
                  <span className="text-right font-medium text-slate-800 dark:text-slate-100">
                    {reviewTarget.reason}
                  </span>
                </div>
              </div>

              {reviewStatus === "approved" ? (
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-[11px] text-teal-800 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-200">
                  Approval writes <span className="font-semibold">leave</span> attendance for each
                  working day, then generates cover for the remaining periods. The absent teacher
                  and other on-leave teachers are never selected.
                </div>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">
                  Rejection keeps the teacher available and leaves the attendance register
                  unchanged.
                </div>
              )}

              <Textarea
                label="Review note"
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
                placeholder="Optional note for the teacher and audit log…"
                maxLength={300}
              />
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={reviewStatus === "approved" ? "primary" : "danger"}
              loading={reviewMutation.isPending}
              onClick={() => reviewMutation.mutate()}
              leftIcon={
                reviewStatus === "approved" ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <X className="h-4 w-4" />
                )
              }
            >
              {reviewStatus === "approved" ? "Approve & generate cover" : "Reject request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
