import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { keepPreviousData } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, RefreshCw } from "lucide-react";
import { ATTENDANCE_POLICY, formatMinutes } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { formatDateKeyLabel, formatShortDate, formatTimeOfDay, monthKey } from "@/lib/attendance";
import { errorMessage } from "@/lib/errors";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";
import { MonthHeatmap } from "./MonthHeatmap";
import { TeacherDutyCard } from "./TeacherDutyCard";
import { attendanceApi } from "./api";

const PAGE_SIZE = 10;

export function TeacherAttendancePage() {
  const [month, setMonth] = useState(monthKey());
  const [page, setPage] = useState(1);

  const monthQuery = useQuery({
    queryKey: ["teacher", "attendance", "month", month],
    queryFn: () => attendanceApi.teacherMonth(month),
    placeholderData: keepPreviousData,
  });

  const historyQuery = useQuery({
    queryKey: ["teacher", "attendance", "history", page],
    queryFn: () => attendanceApi.teacherHistory({ page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  const monthData = monthQuery.data;
  const history = historyQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My work · Phase 3"
        title="My attendance"
        description="Check in when you reach campus, check out before you leave, and keep an eye on your 6-hour active-duty target. Official breaks are deducted automatically."
        actions={
          <Badge variant="mint">
            <Clock3 className="h-3 w-3" />
            {ATTENDANCE_POLICY.dayStart}–{ATTENDANCE_POLICY.dayEnd}
          </Badge>
        }
      />

      <TeacherDutyCard />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Days present"
          value={
            monthData ? (
              monthData.counts.present + monthData.counts.late
            ) : (
              <Skeleton className="h-8 w-10" />
            )
          }
          hint={monthData ? `In ${monthData.monthLabel}` : "Loading this month…"}
          icon={CalendarDays}
          tone="brand"
          badge={
            monthData ? (
              <Badge variant="success">{monthData.counts.compliantDays} on target</Badge>
            ) : undefined
          }
        />
        <StatCard
          label="Active duty"
          value={
            monthData ? (
              formatMinutes(monthData.totals.dutyMinutes)
            ) : (
              <Skeleton className="h-8 w-16" />
            )
          }
          hint={
            monthData
              ? `${formatMinutes(monthData.totals.campusMinutes)} on campus`
              : "Loading duty…"
          }
          icon={Clock3}
          tone="mint"
          badge={
            monthData ? (
              <Badge variant="neutral">{formatMinutes(monthData.totals.breakMinutes)} breaks</Badge>
            ) : undefined
          }
        />
        <StatCard
          label="Compliance"
          value={
            monthData ? `${monthData.totals.complianceRate}%` : <Skeleton className="h-8 w-12" />
          }
          hint="Days that met the 6-hour target"
          icon={CalendarDays}
          tone="violet"
          badge={
            monthData ? (
              <Badge
                variant={
                  monthData.totals.complianceRate >= 90
                    ? "success"
                    : monthData.totals.complianceRate >= 75
                      ? "warning"
                      : "danger"
                }
              >
                {monthData.counts.shortDutyDays} short
              </Badge>
            ) : undefined
          }
        />
        <StatCard
          label="Leave taken"
          value={monthData ? monthData.counts.leave : <Skeleton className="h-8 w-8" />}
          hint={monthData ? `${monthData.counts.absent} absent this month` : "Loading leave…"}
          icon={CalendarDays}
          tone="amber"
          badge={
            monthData ? (
              <Badge variant="mint">{monthData.counts.markedDays} marked</Badge>
            ) : undefined
          }
        />
      </div>

      {monthQuery.isError ? (
        <Card className="flex flex-col items-start justify-between gap-3 border-rose-200 p-4 dark:border-rose-500/20 sm:flex-row sm:items-center">
          <p className="text-sm text-rose-600 dark:text-rose-300">
            {errorMessage(monthQuery.error)}
          </p>
          <Button variant="outline" size="sm" onClick={() => void monthQuery.refetch()}>
            Try again
          </Button>
        </Card>
      ) : monthData ? (
        <MonthHeatmap
          data={monthData}
          onMonthChange={(next) => {
            setMonth(next);
            setPage(1);
          }}
          loading={monthQuery.isFetching}
        />
      ) : (
        <Skeleton className="h-96 w-full rounded-2xl" />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Recent records</CardTitle>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Your last {PAGE_SIZE} attendance entries, newest first.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              loading={historyQuery.isFetching}
              onClick={() => void historyQuery.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
          </CardHeader>

          {historyQuery.isLoading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : historyQuery.isError ? (
            <div className="p-6">
              <EmptyState
                icon={RefreshCw}
                title="Could not load your history"
                description={errorMessage(historyQuery.error)}
                action={<Button onClick={() => void historyQuery.refetch()}>Try again</Button>}
              />
            </div>
          ) : !history || history.items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CalendarDays}
                title="No attendance recorded yet"
                description="Your first check-in will appear here with campus times, duty hours, and a short-duty flag if you fall below target."
              />
            </div>
          ) : (
            <>
              <div className="hidden sm:block">
                <Table>
                  <THead>
                    <TR>
                      <TH>Date</TH>
                      <TH>Status</TH>
                      <TH>Campus</TH>
                      <TH>Active duty</TH>
                      <TH>Source</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {history.items.map((record) => (
                      <TR key={record.id}>
                        <TD>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {formatDateKeyLabel(record.dateKey)}
                          </p>
                        </TD>
                        <TD>
                          <AttendanceStatusBadge status={record.status} />
                        </TD>
                        <TD>
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {formatTimeOfDay(record.checkInAt)} →{" "}
                            {formatTimeOfDay(record.checkOutAt)}
                          </p>
                        </TD>
                        <TD>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                              {["present", "late", "half_day"].includes(record.status)
                                ? formatMinutes(record.dutyMinutes)
                                : "—"}
                            </span>
                            {record.shortDuty ? <Badge variant="warning">Short</Badge> : null}
                          </div>
                        </TD>
                        <TD>
                          <span className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
                            {record.source === "self"
                              ? "Self"
                              : record.source === "leave"
                                ? "Approved leave"
                                : "Admin"}
                          </span>
                          {record.note ? (
                            <p
                              className="max-w-[180px] truncate text-[10px] text-slate-400"
                              title={record.note}
                            >
                              {record.note}
                            </p>
                          ) : null}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-white/5 sm:hidden">
                {history.items.map((record) => (
                  <div key={record.id} className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {formatShortDate(record.dateKey)}
                      </p>
                      <AttendanceStatusBadge status={record.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {formatTimeOfDay(record.checkInAt)} → {formatTimeOfDay(record.checkOutAt)} ·{" "}
                      {["present", "late", "half_day"].includes(record.status)
                        ? formatMinutes(record.dutyMinutes)
                        : "No duty"}
                      {record.shortDuty ? " · short" : ""}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4 dark:border-white/10">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Page {history.page} of {history.totalPages} · {history.total} records
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={history.page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    leftIcon={<ChevronLeft className="h-4 w-4" />}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={history.page >= history.totalPages}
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

        <Card>
          <CardHeader>
            <CardTitle>How your duty is calculated</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-800 p-4 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-200">
                Daily target
              </p>
              <p className="mt-1 font-display text-3xl font-bold">
                {ATTENDANCE_POLICY.requiredDutyMinutes / 60}h
              </p>
              <p className="mt-1 text-[11px] text-brand-100">
                Active duty inside an 8-hour campus day
              </p>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Campus window</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {ATTENDANCE_POLICY.dayStart}–{ATTENDANCE_POLICY.dayEnd}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Late after</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {ATTENDANCE_POLICY.cutoff}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Check-in opens</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {ATTENDANCE_POLICY.checkInOpens}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Break deduction</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {formatMinutes(ATTENDANCE_POLICY.officialBreakMinutes)}
                </dd>
              </div>
            </dl>

            <div className="space-y-2 border-t border-slate-100 pt-4 text-[11px] leading-relaxed text-slate-500 dark:border-white/10 dark:text-slate-400">
              <p>
                Active duty = campus time minus the official lunch and prep windows. Free periods
                still count — you remain available for cover.
              </p>
              <p>
                If you forget to check out, the admin can correct the time and recalculate duty with
                a note. Every change appears in the audit log.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
