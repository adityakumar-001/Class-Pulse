import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCheck,
  ClipboardList,
  RefreshCw,
  Shuffle,
  Sparkles,
  X,
} from "lucide-react";
import {
  PERIOD_TIMES,
  SUBSTITUTION_REASON_LABELS,
  addDaysToDateKey,
  dateKeyDayOfWeek,
  type SubstitutionItem,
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
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { formatDateKeyLabel, formatShortDate, todayDateKey } from "@/lib/attendance";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";
import { ScoreBreakdown } from "@/features/substitutions/ScoreBreakdown";
import { SubstitutionStatusBadge } from "@/features/substitutions/SubstitutionStatusBadge";
import { substitutionsApi } from "@/features/substitutions/api";

type Filter = "all" | "pending" | "accepted" | "completed" | "closed";

function weekStartOf(dateKey: string): string {
  const day = dateKeyDayOfWeek(dateKey);
  const offset = (day + 6) % 7;
  return addDaysToDateKey(dateKey, -offset);
}

function periodLabel(periodNo: number): string {
  const timing = PERIOD_TIMES[periodNo];
  return timing ? `P${periodNo} · ${timing.start}–${timing.end}` : `P${periodNo}`;
}

function matchesFilter(item: SubstitutionItem, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "closed") {
    return ["cancelled", "uncovered", "missed", "self_study", "combined"].includes(item.status);
  }
  return item.status === filter;
}

export function TeacherSubstitutionsPage() {
  const queryClient = useQueryClient();
  const today = todayDateKey();
  const [fromDateKey, setFromDateKey] = useState(weekStartOf(today));
  const [toDateKey, setToDateKey] = useState(addDaysToDateKey(weekStartOf(today), 13));
  const [filter, setFilter] = useState<Filter>("all");
  const [declineTarget, setDeclineTarget] = useState<SubstitutionItem | null>(null);
  const [declineReason, setDeclineReason] = useState("");

  const query = useQuery({
    queryKey: ["teacher", "substitutions", { from: fromDateKey, to: toDateKey }],
    queryFn: () => substitutionsApi.teacherList({ from: fromDateKey, to: toDateKey }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["teacher", "substitutions"] });
    void queryClient.invalidateQueries({ queryKey: ["teacher", "dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "substitutions"] });
  };

  const acceptMutation = useMutation({
    mutationFn: (id: string) => substitutionsApi.teacherAccept(id),
    onSuccess: (result) => {
      toast.success("Cover accepted", result.message);
      invalidate();
    },
    onError: (error) => toast.error("Could not accept cover", errorMessage(error)),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => substitutionsApi.teacherComplete(id),
    onSuccess: (result) => {
      toast.success("Cover completed", result.message);
      invalidate();
    },
    onError: (error) => toast.error("Could not complete cover", errorMessage(error)),
  });

  const declineMutation = useMutation({
    mutationFn: () => {
      if (!declineTarget) throw new Error("Choose a cover request first.");
      return substitutionsApi.teacherDecline(declineTarget.id, declineReason.trim());
    },
    onSuccess: (result) => {
      toast.success("Cover declined", result.message);
      setDeclineTarget(null);
      setDeclineReason("");
      invalidate();
    },
    onError: (error) => toast.error("Could not decline cover", errorMessage(error)),
  });

  const data = query.data;
  const items = useMemo(
    () => (data?.items ?? []).filter((item) => matchesFilter(item, filter)),
    [data?.items, filter],
  );
  const grouped = useMemo(() => {
    const map = new Map<string, SubstitutionItem[]>();
    for (const item of items) {
      const list = map.get(item.dateKey) ?? [];
      list.push(item);
      map.set(item.dateKey, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [items]);
  const pending = (data?.items ?? []).filter((item) => item.status === "pending");
  const accepted = (data?.items ?? []).filter((item) => item.status === "accepted");
  const completed = (data?.items ?? []).filter((item) => item.status === "completed");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My work · Phase 6"
        title="My substitutions"
        description="Cover requests assigned to you, with the exact fairness reasons behind each pick. Accept, decline, and mark cover complete."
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
          label="Awaiting you"
          value={data ? data.pendingAcceptance : <Skeleton className="h-7 w-8" />}
          hint="Accept or decline"
          icon={AlertCircle}
          tone="amber"
        />
        <StatCard
          label="Accepted"
          value={accepted.length}
          hint="Scheduled cover"
          icon={CalendarCheck}
          tone="brand"
        />
        <StatCard
          label="Completed"
          value={completed.length}
          hint="In this date range"
          icon={CheckCheck}
          tone="mint"
        />
        <StatCard
          label="Total requests"
          value={data?.items.length ?? <Skeleton className="h-7 w-8" />}
          hint={`${formatShortDate(fromDateKey)} – ${formatShortDate(toDateKey)}`}
          icon={Shuffle}
          tone="violet"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10">
          <div className="flex flex-wrap items-end gap-2">
            <Input
              label="From"
              type="date"
              value={fromDateKey}
              onChange={(event) => {
                const next = event.target.value || today;
                setFromDateKey(next);
                if (toDateKey < next) setToDateKey(next);
              }}
              className="h-9 w-40 text-xs"
            />
            <Input
              label="To"
              type="date"
              value={toDateKey}
              min={fromDateKey}
              onChange={(event) => setToDateKey(event.target.value || fromDateKey)}
              className="h-9 w-40 text-xs"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFromDateKey(weekStartOf(today));
                setToDateKey(addDaysToDateKey(weekStartOf(today), 13));
              }}
            >
              Reset range
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All"],
                ["pending", "Awaiting you"],
                ["accepted", "Accepted"],
                ["completed", "Completed"],
                ["closed", "Closed / other"],
              ] as Array<[Filter, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold transition",
                  filter === value
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/15",
                )}
              >
                {label}
                {value === "pending" && pending.length > 0 ? (
                  <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] text-white">
                    {pending.length}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {query.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-32 rounded-2xl" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="p-6">
            <EmptyState
              icon={RefreshCw}
              title="Could not load your cover requests"
              description={errorMessage(query.error)}
              action={<Button onClick={() => void query.refetch()}>Try again</Button>}
            />
          </div>
        ) : grouped.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Sparkles}
              title={filter === "pending" ? "Nothing waiting for you" : "No cover in this range"}
              description={
                filter === "pending"
                  ? "You are all caught up. New assignments arrive in realtime when an admin records an absence."
                  : "Try a wider date range or choose another filter."
              }
            />
          </div>
        ) : (
          <div className="space-y-5 p-4">
            {grouped.map(([dateKey, dayItems]) => (
              <div key={dateKey}>
                <div className="mb-2 flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-brand-500" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {formatDateKeyLabel(dateKey)}
                  </h3>
                  {dateKey === today ? <Badge variant="brand">Today</Badge> : null}
                  <span className="ml-auto text-[11px] text-slate-400">
                    {dayItems.length} period{dayItems.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="space-y-2">
                  {dayItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400">
                              {periodLabel(item.periodNo)}
                            </span>
                            <SubstitutionStatusBadge status={item.status} />
                            <Badge variant="outline">
                              {SUBSTITUTION_REASON_LABELS[item.reason]}
                            </Badge>
                          </div>
                          <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                            {item.className} {item.sectionName} · {item.subjectName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Covering for {item.absentTeacher.fullName}
                            {item.absentTeacher.employeeCode
                              ? ` (${item.absentTeacher.employeeCode})`
                              : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {item.status === "pending" ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setDeclineTarget(item);
                                  setDeclineReason("");
                                }}
                                leftIcon={<X className="h-3.5 w-3.5" />}
                              >
                                Decline
                              </Button>
                              <Button
                                size="sm"
                                loading={acceptMutation.isPending}
                                onClick={() => acceptMutation.mutate(item.id)}
                                leftIcon={<Check className="h-3.5 w-3.5" />}
                              >
                                Accept
                              </Button>
                            </>
                          ) : item.status === "accepted" ? (
                            <Button
                              size="sm"
                              loading={completeMutation.isPending}
                              onClick={() => completeMutation.mutate(item.id)}
                              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                            >
                              Mark complete
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <SubjectBadge
                          subject={{
                            name: item.subjectName,
                            shortName: item.subjectShortName,
                            color: item.subjectColor,
                          }}
                        />
                        {item.score !== null ? (
                          <Badge variant="brand">{item.score} fairness points</Badge>
                        ) : null}
                        {item.acceptedAt ? (
                          <span className="text-[10px] text-slate-400">
                            Accepted{" "}
                            {new Intl.DateTimeFormat("en-IN", {
                              day: "numeric",
                              month: "short",
                              hour: "numeric",
                              minute: "2-digit",
                            }).format(new Date(item.acceptedAt))}
                          </span>
                        ) : null}
                      </div>

                      {item.scoreBreakdown ? (
                        <details className="mt-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                          <summary className="cursor-pointer text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Why was I selected?
                          </summary>
                          <ScoreBreakdown breakdown={item.scoreBreakdown} className="mt-3" />
                        </details>
                      ) : null}
                      {item.notes ? (
                        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                          Note: {item.notes}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
            <ClipboardList className="h-4 w-4" />
          </span>
          <div className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              Cover is capped at 6 periods per week
            </p>
            <p className="mt-0.5">
              The engine prefers a subject match, more free periods, fewer prior covers, lower load,
              and teachers who have not been used recently. Declining sends the period back to the
              admin for reassignment.
            </p>
          </div>
        </div>
      </Card>

      <Dialog
        open={Boolean(declineTarget)}
        onOpenChange={(open) => {
          if (!open) setDeclineTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline this cover?</DialogTitle>
            <DialogDescription>
              {declineTarget
                ? `${declineTarget.className} ${declineTarget.sectionName} · ${declineTarget.subjectName} · P${declineTarget.periodNo}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              The period returns to the admin as uncovered. A short reason helps the office reassign
              fairly.
            </p>
            <Textarea
              label="Reason"
              value={declineReason}
              onChange={(event) => setDeclineReason(event.target.value)}
              placeholder="Already teaching P4, exam duty, medical appointment…"
              maxLength={300}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclineTarget(null)}>
              Keep request
            </Button>
            <Button
              variant="danger"
              loading={declineMutation.isPending}
              disabled={declineReason.trim().length < 3}
              onClick={() => declineMutation.mutate()}
            >
              Decline cover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
