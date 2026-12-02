import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarDays,
  CalendarX2,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  ATTENDANCE_POLICY,
  ATTENDANCE_SOURCE_LABELS,
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_LABELS,
  formatMinutes,
  type AttendanceBoardItem,
  type AttendanceCounts,
  type AttendanceStatus,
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
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { Textarea } from "@/components/ui/Textarea";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import {
  downloadBlob,
  formatDateKeyLabel,
  formatTimeOfDay,
  fromDateTimeLocal,
  toDateTimeLocal,
  todayDateKey,
} from "@/lib/attendance";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";
import { attendanceApi } from "./api";

type StatusFilter = "all" | AttendanceStatus;
type DraftEntry = { status: AttendanceStatus; fullName: string };

const emptySummary: AttendanceCounts = {
  total: 0,
  present: 0,
  absent: 0,
  late: 0,
  halfDay: 0,
  leave: 0,
  notMarked: 0,
  shortDuty: 0,
  checkedIn: 0,
  checkedOut: 0,
};

const summaryItems: Array<{
  status: AttendanceStatus;
  label: string;
  valueKey: keyof AttendanceCounts;
  dot: string;
}> = [
  { status: "present", label: "Present", valueKey: "present", dot: "bg-emerald-500" },
  { status: "absent", label: "Absent", valueKey: "absent", dot: "bg-rose-500" },
  { status: "late", label: "Late", valueKey: "late", dot: "bg-amber-500" },
  { status: "leave", label: "On leave", valueKey: "leave", dot: "bg-teal-500" },
  { status: "half_day", label: "Half day", valueKey: "halfDay", dot: "bg-brand-500" },
  { status: "not_marked", label: "Not marked", valueKey: "notMarked", dot: "bg-slate-400" },
];

function DutyMeter({ item, status }: { item: AttendanceBoardItem; status: AttendanceStatus }) {
  if (status === "not_marked" || status === "absent" || status === "leave") {
    return <span className="text-xs text-slate-400">—</span>;
  }

  const percent = Math.min(
    100,
    Math.round((item.dutyMinutes / ATTENDANCE_POLICY.requiredDutyMinutes) * 100),
  );

  return (
    <div className="w-32">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {formatMinutes(item.dutyMinutes)}
        </span>
        {item.shortDuty ? (
          <Badge variant="warning">Short</Badge>
        ) : (
          <span className="text-[10px] text-slate-400">6h target</span>
        )}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            item.shortDuty ? "bg-amber-400" : "bg-emerald-500",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function AdminAttendancePage() {
  const queryClient = useQueryClient();
  const [dateKey, setDateKey] = useState(todayDateKey());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>({});
  const [editTarget, setEditTarget] = useState<AttendanceBoardItem | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("present");
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [editDuty, setEditDuty] = useState("");
  const [editNote, setEditNote] = useState("");
  const [markAllOpen, setMarkAllOpen] = useState(false);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [dateKey, statusFilter, debouncedSearch]);

  useEffect(() => {
    setDrafts({});
  }, [dateKey]);

  const boardQuery = useQuery({
    queryKey: [
      "admin",
      "attendance",
      "board",
      { dateKey, status: statusFilter, search: debouncedSearch, page },
    ],
    queryFn: () =>
      attendanceApi.adminBoard({
        dateKey,
        status: statusFilter,
        search: debouncedSearch || undefined,
        page,
        limit: 15,
      }),
    placeholderData: keepPreviousData,
  });

  const board = boardQuery.data;
  const summary = board?.summary ?? emptySummary;
  const items = board?.items ?? [];
  const dirtyCount = Object.keys(drafts).length;
  const riskyDrafts = Object.values(drafts).filter(
    (draft) => draft.status === "absent" || draft.status === "leave",
  );
  const hasFilters = statusFilter !== "all" || debouncedSearch.length > 0;

  const invalidateAttendance = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "attendance"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    void queryClient.invalidateQueries({ queryKey: ["teacher", "attendance"] });
  };

  const bulkMutation = useMutation({
    mutationFn: () =>
      attendanceApi.adminBulk({
        dateKey,
        entries: Object.entries(drafts).map(([teacherId, entry]) => ({
          teacherId,
          status: entry.status,
        })),
        autoCover: false,
      }),
    onSuccess: (result) => {
      toast.success(
        "Attendance saved",
        result.substitutionsCreated > 0
          ? `${result.message} ${result.substitutionsCreated} cover assignment${result.substitutionsCreated === 1 ? "" : "s"} generated.`
          : result.message,
      );
      setDrafts({});
      setBulkConfirmOpen(false);
      invalidateAttendance();
    },
    onError: (error) => toast.error("Could not save attendance", errorMessage(error)),
  });

  const editMutation = useMutation({
    mutationFn: () => {
      if (!editTarget) throw new Error("Choose a teacher first.");
      const clearing = ["absent", "leave", "not_marked"].includes(editStatus);
      const duty = editDuty.trim() === "" ? undefined : Number(editDuty);
      return attendanceApi.adminUpsert(editTarget.teacherId, {
        dateKey,
        status: editStatus,
        note: editNote.trim() || undefined,
        checkInAt: clearing ? null : fromDateTimeLocal(editCheckIn),
        checkOutAt: clearing ? null : fromDateTimeLocal(editCheckOut),
        dutyMinutes: duty !== undefined && Number.isFinite(duty) ? duty : undefined,
        autoCover: false,
      });
    },
    onSuccess: (result) => {
      toast.success(
        "Attendance updated",
        result.substitutionsCreated > 0
          ? `${result.message} ${result.substitutionsCreated} cover assignment${result.substitutionsCreated === 1 ? "" : "s"} generated.`
          : result.message,
      );
      setEditTarget(null);
      setDrafts((current) => {
        if (!editTarget) return current;
        const next = { ...current };
        delete next[editTarget.teacherId];
        return next;
      });
      invalidateAttendance();
    },
    onError: (error) => toast.error("Could not update attendance", errorMessage(error)),
  });

  const recalcMutation = useMutation({
    mutationFn: (item: AttendanceBoardItem) =>
      attendanceApi.adminRecalculate(item.teacherId, dateKey),
    onSuccess: (result) => {
      toast.success("Duty recalculated", result.message);
      invalidateAttendance();
    },
    onError: (error) => toast.error("Could not recalculate duty", errorMessage(error)),
  });

  const exportMutation = useMutation({
    mutationFn: () => attendanceApi.exportCsv(dateKey, dateKey),
    onSuccess: ({ blob, filename }) => {
      downloadBlob(blob, filename ?? `classpulse-attendance-${dateKey}.csv`);
      toast.success("Export ready", `Attendance CSV downloaded for ${dateKey}.`);
    },
    onError: (error) => toast.error("Could not export attendance", errorMessage(error)),
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      const all = await attendanceApi.adminBoard({
        dateKey,
        status: "all",
        page: 1,
        limit: 100,
      });
      return attendanceApi.adminBulk({
        dateKey,
        entries: all.items.map((item) => ({
          teacherId: item.teacherId,
          status: "present" as const,
        })),
        autoCover: false,
      });
    },
    onSuccess: (result) => {
      toast.success("All teachers marked present", result.message);
      setDrafts({});
      setMarkAllOpen(false);
      invalidateAttendance();
    },
    onError: (error) => toast.error("Could not update the board", errorMessage(error)),
  });

  const openEdit = (item: AttendanceBoardItem) => {
    setEditTarget(item);
    setEditStatus(item.status);
    setEditCheckIn(toDateTimeLocal(item.checkInAt));
    setEditCheckOut(toDateTimeLocal(item.checkOutAt));
    setEditDuty(item.dutyMinutes > 0 ? String(item.dutyMinutes) : "");
    setEditNote(item.note);
  };

  const setDraft = (item: AttendanceBoardItem, nextStatus: AttendanceStatus) => {
    setDrafts((current) => {
      const next = { ...current };
      if (nextStatus === item.status) {
        delete next[item.teacherId];
      } else {
        next[item.teacherId] = { status: nextStatus, fullName: item.fullName };
      }
      return next;
    });
  };

  const dirtyNames = useMemo(
    () =>
      Object.values(drafts)
        .map((draft) => draft.fullName.split(" ")[0])
        .slice(0, 3)
        .join(", "),
    [drafts],
  );

  const clearingTimes = ["absent", "leave", "not_marked"].includes(editStatus);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations · Phase 3"
        title="Attendance board"
        description="One record per teacher per day. Self check-ins land here live; admins can override, correct duty, and export the register."
        actions={
          <>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={dateKey}
                max={todayDateKey()}
                onChange={(event) => setDateKey(event.target.value || todayDateKey())}
                className="h-9 w-40 text-xs"
                aria-label="Attendance date"
              />
              <Button
                variant="outline"
                size="sm"
                disabled={dateKey === todayDateKey()}
                onClick={() => setDateKey(todayDateKey())}
                leftIcon={<CalendarDays className="h-3.5 w-3.5" />}
              >
                Today
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              loading={boardQuery.isFetching}
              onClick={() => void boardQuery.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={exportMutation.isPending}
              onClick={() => exportMutation.mutate()}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Export
            </Button>
            <Button
              size="sm"
              onClick={() => setMarkAllOpen(true)}
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
            >
              Mark all present
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
          <CalendarDays className="h-3.5 w-3.5 text-brand-500" />
          {formatDateKeyLabel(dateKey)}
        </span>
        <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
        <span>
          Campus {ATTENDANCE_POLICY.dayStart}–{ATTENDANCE_POLICY.dayEnd}
        </span>
        <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
        <span>{formatMinutes(ATTENDANCE_POLICY.requiredDutyMinutes)} active duty target</span>
        <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
        <span>Late after {ATTENDANCE_POLICY.cutoff}</span>
        {summary.shortDuty > 0 ? (
          <Badge variant="warning" className="ml-auto">
            <AlertTriangle className="h-3 w-3" />
            {summary.shortDuty} short duty
          </Badge>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {summaryItems.map((item) => {
          const active = statusFilter === item.status;
          return (
            <button
              key={item.status}
              type="button"
              onClick={() => setStatusFilter(active ? "all" : item.status)}
              className={cn(
                "surface p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow",
                active ? "ring-2 ring-brand-500 ring-offset-2 dark:ring-offset-ink-950" : undefined,
              )}
              aria-pressed={active}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span className={cn("h-1.5 w-1.5 rounded-full", item.dot)} />
                  {item.label}
                </span>
                {active ? <X className="h-3 w-3 text-brand-500" /> : null}
              </div>
              <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
                {summary[item.valueKey]}
              </p>
              <p className="text-[10px] text-slate-400">
                of {summary.total} active teacher{summary.total === 1 ? "" : "s"}
              </p>
            </button>
          );
        })}
      </div>

      {board?.isHoliday ? (
        <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-800 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-200">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Holiday: {board.holiday?.name}</p>
            <p className="mt-0.5 text-xs">
              Self check-in is disabled. Admin entries are still allowed for special events.
            </p>
          </div>
        </div>
      ) : board && !board.isWorkingDay ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
          <CalendarX2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Sunday is not a working day</p>
            <p className="mt-0.5 text-xs">
              The board is read-only for self check-ins, but admins can still record special duty.
            </p>
          </div>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, employee ID…"
              leftIcon={<Search className="h-4 w-4" />}
              className="h-9 w-full text-xs sm:w-72"
              aria-label="Search attendance"
            />
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setSearch("");
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                <X className="h-3 w-3" />
                Clear filters
              </button>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-white">
              {board?.total ?? 0}
            </span>{" "}
            teacher{board?.total === 1 ? "" : "s"}
            {hasFilters ? " matching" : ""} · {summary.checkedIn} checked in · {summary.checkedOut}{" "}
            checked out
          </p>
        </div>

        {boardQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="ml-auto h-8 w-28" />
                <Skeleton className="h-8 w-32" />
              </div>
            ))}
          </div>
        ) : boardQuery.isError ? (
          <div className="p-6">
            <EmptyState
              icon={RefreshCw}
              title="Could not load the attendance board"
              description={errorMessage(boardQuery.error)}
              action={
                <Button
                  onClick={() => void boardQuery.refetch()}
                  leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                  Try again
                </Button>
              }
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarDays}
              title="No teachers match this view"
              description="Clear the status or search filter to see the full daily board."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setStatusFilter("all");
                    setSearch("");
                  }}
                >
                  Reset filters
                </Button>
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
                    <TH>Status</TH>
                    <TH>Campus in / out</TH>
                    <TH>Active duty</TH>
                    <TH>Source</TH>
                    <TH>Note</TH>
                    <TH className="text-right">Actions</TH>
                  </TR>
                </THead>
                <TBody>
                  {items.map((item) => {
                    const draft = drafts[item.teacherId]?.status;
                    const shownStatus = draft ?? item.status;
                    return (
                      <TR
                        key={item.teacherId}
                        className={cn(
                          draft ? "bg-amber-50/50 dark:bg-amber-500/[0.04]" : undefined,
                        )}
                      >
                        <TD>
                          <div className="flex items-center gap-3">
                            <Avatar name={item.fullName} size="sm" src={item.avatarUrl} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {item.fullName}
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
                          <div className="space-y-1">
                            <Select
                              value={shownStatus}
                              onChange={(event) =>
                                setDraft(item, event.target.value as AttendanceStatus)
                              }
                              className={cn(
                                "h-8 w-32 text-xs",
                                draft ? "border-amber-400 dark:border-amber-500/60" : undefined,
                              )}
                              aria-label={`Status for ${item.fullName}`}
                            >
                              {ATTENDANCE_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {ATTENDANCE_STATUS_LABELS[status]}
                                </option>
                              ))}
                            </Select>
                            {draft ? (
                              <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                Unsaved
                              </p>
                            ) : null}
                          </div>
                        </TD>
                        <TD>
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {formatTimeOfDay(item.checkInAt)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            → {formatTimeOfDay(item.checkOutAt)}
                          </p>
                        </TD>
                        <TD>
                          <DutyMeter item={item} status={shownStatus} />
                        </TD>
                        <TD>
                          <Badge variant="outline">{ATTENDANCE_SOURCE_LABELS[item.source]}</Badge>
                          {item.markedByName ? (
                            <p className="mt-1 max-w-[110px] truncate text-[10px] text-slate-400">
                              by {item.markedByName}
                            </p>
                          ) : null}
                        </TD>
                        <TD>
                          {item.note ? (
                            <p
                              className="max-w-[150px] truncate text-xs text-slate-500 dark:text-slate-400"
                              title={item.note}
                            >
                              {item.note}
                            </p>
                          ) : (
                            <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
                          )}
                        </TD>
                        <TD>
                          <div className="flex items-center justify-end gap-1">
                            {item.checkInAt && item.checkOutAt ? (
                              <button
                                type="button"
                                onClick={() => recalcMutation.mutate(item)}
                                disabled={recalcMutation.isPending}
                                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-brand-600 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-brand-300"
                                title="Recalculate duty from timestamps"
                                aria-label={`Recalculate duty for ${item.fullName}`}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-white/10 dark:hover:text-brand-300"
                              title="Edit attendance"
                              aria-label={`Edit attendance for ${item.fullName}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/5 lg:hidden">
              {items.map((item) => {
                const draft = drafts[item.teacherId]?.status;
                const shownStatus = draft ?? item.status;
                return (
                  <div
                    key={item.teacherId}
                    className={cn(
                      "p-4",
                      draft ? "bg-amber-50/50 dark:bg-amber-500/[0.04]" : undefined,
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={item.fullName} size="sm" src={item.avatarUrl} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {item.fullName}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {item.employeeCode ?? item.email}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <SubjectBadge subject={item.mainSubject} />
                          <AttendanceStatusBadge status={shownStatus} />
                          {draft ? <Badge variant="warning">Unsaved</Badge> : null}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="surface-muted p-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Campus
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {formatTimeOfDay(item.checkInAt)} → {formatTimeOfDay(item.checkOutAt)}
                        </p>
                      </div>
                      <div className="surface-muted p-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Active duty
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {shownStatus === "absent" ||
                          shownStatus === "leave" ||
                          shownStatus === "not_marked"
                            ? "—"
                            : `${formatMinutes(item.dutyMinutes)}${item.shortDuty ? " · short" : ""}`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <Select
                        value={shownStatus}
                        onChange={(event) => setDraft(item, event.target.value as AttendanceStatus)}
                        className="h-9 flex-1 text-xs"
                        aria-label={`Status for ${item.fullName}`}
                      >
                        {ATTENDANCE_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {ATTENDANCE_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </Select>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(item)}
                        leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      >
                        Edit
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 p-4 dark:border-white/10 sm:flex-row">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Page {board?.page ?? 1} of {board?.totalPages ?? 1} · {board?.total ?? 0} teachers
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(board?.page ?? 1) <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(board?.page ?? 1) >= (board?.totalPages ?? 1)}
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

      {dirtyCount > 0 ? (
        <div className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-white/95 p-3.5 shadow-2xl backdrop-blur dark:border-amber-500/25 dark:bg-ink-800/95 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {dirtyCount} unsaved attendance change{dirtyCount === 1 ? "" : "s"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {dirtyNames}
                {dirtyCount > 3 ? ` and ${dirtyCount - 3} more` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDrafts({})}>
              Discard
            </Button>
            <Button
              size="sm"
              loading={bulkMutation.isPending}
              onClick={() => {
                if (riskyDrafts.length > 0) {
                  setBulkConfirmOpen(true);
                } else {
                  bulkMutation.mutate();
                }
              }}
              leftIcon={<Check className="h-4 w-4" />}
            >
              Save changes
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit attendance</DialogTitle>
            <DialogDescription>
              {editTarget?.fullName} · {formatDateKeyLabel(dateKey)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Status"
                value={editStatus}
                onChange={(event) => setEditStatus(event.target.value as AttendanceStatus)}
              >
                {ATTENDANCE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {ATTENDANCE_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
              <Input
                label="Duty override (minutes)"
                type="number"
                min={0}
                max={720}
                value={editDuty}
                onChange={(event) => setEditDuty(event.target.value)}
                placeholder="Auto-calculated"
                hint="Leave blank to use campus time minus breaks."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Check-in"
                type="datetime-local"
                value={editCheckIn}
                onChange={(event) => setEditCheckIn(event.target.value)}
                disabled={clearingTimes}
              />
              <Input
                label="Check-out"
                type="datetime-local"
                value={editCheckOut}
                onChange={(event) => setEditCheckOut(event.target.value)}
                disabled={clearingTimes}
              />
            </div>

            <Textarea
              label="Note"
              value={editNote}
              onChange={(event) => setEditNote(event.target.value)}
              placeholder="Reason for the override, missing checkout, or office note…"
              maxLength={300}
            />

            {clearingTimes ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Check-in and check-out will be cleared for this status. Absent and leave records
                automatically generate cover for the remaining periods.
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                If times are left blank for present, late, or half day, the server fills the
                standard campus window so duty can still be calculated.
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={editMutation.isPending}
              onClick={() => editMutation.mutate()}
              leftIcon={<Check className="h-4 w-4" />}
            >
              Save attendance
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={markAllOpen} onOpenChange={setMarkAllOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark every teacher present?</DialogTitle>
            <DialogDescription>
              This sets all {summary.total} active teachers to present for{" "}
              {formatDateKeyLabel(dateKey)}.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
            Existing absent, leave, late, and half-day records will be overwritten. Use this only
            after confirming the day was a normal full-attendance day.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkAllOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              Mark all present
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Save {dirtyCount} attendance change{dirtyCount === 1 ? "" : "s"}?
            </DialogTitle>
            <DialogDescription>
              These records will be written for {formatDateKeyLabel(dateKey)}. Absent and leave
              entries generate fair cover for the remaining periods automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-semibold">
              {riskyDrafts.filter((draft) => draft.status === "absent").length} absent ·{" "}
              {riskyDrafts.filter((draft) => draft.status === "leave").length} on leave
            </p>
            <p className="mt-1">
              You can still correct any record afterwards from this board or the audit log.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkConfirmOpen(false)}>
              Review again
            </Button>
            <Button
              loading={bulkMutation.isPending}
              onClick={() => bulkMutation.mutate()}
              leftIcon={<Check className="h-4 w-4" />}
            >
              Save attendance
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
