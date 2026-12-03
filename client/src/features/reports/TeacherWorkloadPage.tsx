import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CalendarCheck,
  CalendarRange,
  Clock3,
  Gauge,
  RefreshCw,
  Scale,
  Shuffle,
} from "lucide-react";
import { addDaysToDateKey, dateKeyDayOfWeek, toDateKey } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { reportsApi } from "@/features/reports/api";
import { LineChart, MeterRow } from "@/features/reports/charts";
import { errorMessage } from "@/lib/errors";

function mondayOf(dateKey: string): string {
  return addDaysToDateKey(dateKey, -((dateKeyDayOfWeek(dateKey) + 6) % 7));
}

export function TeacherWorkloadPage() {
  const today = toDateKey();
  const [weekStart, setWeekStart] = useState(mondayOf(today));
  const month = today.slice(0, 7);

  const workloadQuery = useQuery({
    queryKey: ["teacher", "workload", weekStart],
    queryFn: () => reportsApi.teacherWorkload(weekStart),
  });

  const attendanceQuery = useQuery({
    queryKey: ["teacher", "reports", "attendance", month],
    queryFn: () => reportsApi.teacherAttendance(month),
  });

  const workload = workloadQuery.data;
  const attendance = attendanceQuery.data;

  const trend = useMemo(
    () =>
      (attendance?.trend ?? [])
        .filter((point) => point.total > 0)
        .map((point) => ({
          label: point.dateKey.slice(5),
          value:
            Math.round(
              ((point.present + point.late + point.halfDay) / Math.max(1, point.total)) * 1000,
            ) / 10,
        })),
    [attendance?.trend],
  );

  if (workloadQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="My work · Phase 7"
          title="My workload"
          description="Loading this week…"
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (workloadQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="My work · Phase 7" title="My workload" />
        <EmptyState
          icon={RefreshCw}
          title="Could not load your workload"
          description={errorMessage(workloadQuery.error)}
          action={<Button onClick={() => void workloadQuery.refetch()}>Try again</Button>}
        />
      </div>
    );
  }

  if (!workload) return null;
  const item = workload.item;
  const remaining = Math.max(0, workload.targetPeriods - item.effectiveTeachingLoad);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My work · Phase 7"
        title="My workload"
        description="Your weekly teaching load, substitution cover, free periods, and how fairly cover has been shared."
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Week starting
              <Input
                type="date"
                value={weekStart}
                onChange={(event) => setWeekStart(event.target.value)}
                className="h-9 w-40 text-xs"
              />
            </label>
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              leftIcon={<CalendarRange className="h-3.5 w-3.5" />}
              onClick={() => setWeekStart(mondayOf(toDateKey()))}
            >
              This week
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">
          {workload.weekStartKey} → {workload.weekEndKey}
        </Badge>
        <Badge variant={item.effectiveTeachingLoad > workload.targetPeriods ? "danger" : "success"}>
          {item.effectiveTeachingLoad} / {workload.targetPeriods} periods
        </Badge>
        <Badge variant="outline">
          <Scale className="h-3 w-3" /> Fairness {item.fairnessScore}/100
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned periods"
          value={item.assignedPeriods}
          hint="From your published timetable"
          icon={CalendarCheck}
          tone="brand"
        />
        <StatCard
          label="Cover periods"
          value={item.substitutionPeriods}
          hint={`${item.completedSubstitutions} completed this week`}
          icon={Shuffle}
          tone="violet"
        />
        <StatCard
          label="Free periods"
          value={item.freePeriods}
          hint="Available for preparation and fair cover"
          icon={Clock3}
          tone="mint"
        />
        <StatCard
          label="Fairness score"
          value={`${item.fairnessScore}/100`}
          hint="Higher means cover is spread more evenly"
          icon={Scale}
          tone={item.fairnessScore >= 70 ? "mint" : "amber"}
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Card className="flex flex-col items-center justify-center p-6">
          <ProgressRing
            value={item.effectiveTeachingLoad}
            max={Math.max(workload.targetPeriods, item.effectiveTeachingLoad)}
            label={`${item.effectiveTeachingLoad}`}
            sublabel={`of ${workload.targetPeriods} periods`}
          />
          <p className="mt-4 text-center text-sm font-semibold text-slate-800 dark:text-slate-100">
            {item.effectiveTeachingLoad > workload.targetPeriods
              ? "Above the weekly target"
              : remaining === 0
                ? "Exactly at the weekly target"
                : `${remaining} periods below target`}
          </p>
          <p className="mt-1 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Effective load combines your timetable with accepted and completed cover, minus missed
            periods.
          </p>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Load breakdown</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every period is accounted for across teaching, cover, and free time.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <MeterRow
              label="Timetable teaching"
              value={item.assignedPeriods}
              max={Math.max(
                workload.targetPeriods,
                item.assignedPeriods + item.substitutionPeriods,
              )}
              hint={`${item.assignedPeriods}`}
              tone="brand"
            />
            <MeterRow
              label="Substitution cover"
              value={item.substitutionPeriods}
              max={Math.max(
                workload.targetPeriods,
                item.assignedPeriods + item.substitutionPeriods,
              )}
              hint={`${item.substitutionPeriods}`}
              tone="violet"
            />
            <MeterRow
              label="Free periods"
              value={item.freePeriods}
              max={workload.targetPeriods}
              hint={`${item.freePeriods}`}
              tone="mint"
            />
            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center dark:bg-white/5">
                <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {item.teachingMinutes}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Teaching minutes
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center dark:bg-white/5">
                <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {item.dutyMinutes}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Duty minutes
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center dark:bg-white/5">
                <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {item.absentDays + item.leaveDays}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Absent / leave days
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-brand-500" />
            This month’s attendance
          </CardTitle>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {attendanceQuery.isLoading
              ? "Loading attendance history…"
              : `${attendance?.from ?? ""} → ${attendance?.to ?? ""} · ${attendance?.summary.records ?? 0} records`}
          </p>
        </CardHeader>
        <CardContent>
          {attendanceQuery.isLoading ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : attendanceQuery.isError ? (
            <p className="py-6 text-center text-sm text-slate-500">
              {errorMessage(attendanceQuery.error)}
            </p>
          ) : (
            <div className="grid items-center gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <LineChart
                  points={trend}
                  suffix="%"
                  maxValue={100}
                  ariaLabel="Daily attendance this month"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Present", attendance?.summary.present ?? 0],
                  ["Late", attendance?.summary.late ?? 0],
                  ["Leave", attendance?.summary.leave ?? 0],
                  ["Absent", attendance?.summary.absent ?? 0],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-slate-100 px-3 py-2.5 dark:border-white/10"
                  >
                    <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {String(value)}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {String(label)}
                    </p>
                  </div>
                ))}
                <div className="col-span-2 flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2.5 dark:bg-emerald-500/10">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <Gauge className="h-3.5 w-3.5" /> Attendance rate
                  </span>
                  <span className="font-display text-lg font-bold text-emerald-700 dark:text-emerald-300">
                    {attendance?.summary.attendanceRate ?? 0}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
