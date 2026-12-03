import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Gauge, RefreshCw, Scale, SlidersHorizontal, Users } from "lucide-react";
import {
  FAIRNESS_WEIGHT_KEYS,
  FAIRNESS_WEIGHT_LABELS,
  type FairnessWeightKey,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/Table";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatCard } from "@/components/shared/StatCard";
import { reportsApi, type ReportFilters } from "@/features/reports/api";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";

const weightColors: Record<FairnessWeightKey, string> = {
  subjectMatch: "bg-brand-500",
  freePeriods: "bg-emerald-500",
  substitutionsTaken: "bg-amber-400",
  loadRatio: "bg-violet-500",
  recency: "bg-sky-500",
};

export function FairnessPanel({ filters }: { filters: ReportFilters }) {
  const [exporting, setExporting] = useState(false);
  const [sort, setSort] = useState<"score" | "load" | "name">("score");

  const query = useQuery({
    queryKey: ["admin", "reports", "fairness", filters],
    queryFn: () => reportsApi.fairness(filters),
  });

  const data = query.data;
  const rows = useMemo(() => {
    const list = [...(data?.items ?? [])];
    if (sort === "load")
      return list.sort((a, b) => b.effectiveTeachingLoad - a.effectiveTeachingLoad);
    if (sort === "name") return list.sort((a, b) => a.teacherName.localeCompare(b.teacherName));
    return list.sort((a, b) => b.fairnessScore - a.fairnessScore);
  }, [data?.items, sort]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await reportsApi.downloadCsv(
        "fairness",
        filters,
        `fairness-${data?.weekStartKey ?? filters.weekStart}.csv`,
      );
    } finally {
      setExporting(false);
    }
  };

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <EmptyState
        icon={RefreshCw}
        title="Could not load the fairness report"
        description={errorMessage(query.error)}
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  }

  if (!data) return null;

  const weightTotal = Object.values(data.weights).reduce((sum, weight) => sum + weight, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">
            {data.weekStartKey} → {data.weekEndKey}
          </Badge>
          <Badge variant="brand">{data.summary.teachers} teachers ranked</Badge>
          <Badge variant="outline">
            <SlidersHorizontal className="h-3 w-3" />
            {weightTotal}% weight
          </Badge>
        </div>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Download className="h-3.5 w-3.5" />}
          onClick={() => void handleExport()}
          loading={exporting}
        >
          Export CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Fairness score"
          value={`${data.summary.averageFairnessScore}/100`}
          hint="Average across all teachers this week"
          icon={Scale}
          tone="mint"
        />
        <StatCard
          label="Average load"
          value={data.summary.averageEffectiveLoad}
          hint={`Contracted target ${data.targetPeriods} periods`}
          icon={Gauge}
          tone="brand"
        />
        <StatCard
          label="Over target"
          value={data.summary.overloadedTeachers}
          hint="Teachers carrying more than the weekly target"
          icon={Users}
          tone={data.summary.overloadedTeachers > 0 ? "rose" : "violet"}
        />
        <StatCard
          label="Substitutions"
          value={data.summary.totalSubstitutions}
          hint="Cover periods counted this week"
          icon={Scale}
          tone="amber"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Scoring weights</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Used when ranking candidates for uncovered periods. Change these in Settings.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {FAIRNESS_WEIGHT_KEYS.map((key) => (
              <div key={key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {FAIRNESS_WEIGHT_LABELS[key]}
                  </span>
                  <span className="tabular-nums text-slate-500">{data.weights[key]}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                  <div
                    className={cn("h-full rounded-full", weightColors[key])}
                    style={{ width: `${data.weights[key]}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-white/5 dark:text-slate-400">
              A higher subject-match weight keeps cover in the teacher’s own subject. A higher free
              period weight protects teachers who are already fully booked.
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle>Most balanced teachers</CardTitle>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as typeof sort)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-ink-800 dark:text-slate-300"
              aria-label="Sort fairness table"
            >
              <option value="score">By score</option>
              <option value="load">By load</option>
              <option value="name">By name</option>
            </select>
          </CardHeader>
          <CardContent className="space-y-3">
            {rows.slice(0, 7).map((item) => (
              <div key={item.teacherId} className="flex items-center gap-3">
                <span className="w-28 truncate text-xs font-semibold text-slate-700 dark:text-slate-200 sm:w-40">
                  {item.teacherName}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      item.fairnessScore >= 80
                        ? "bg-emerald-500"
                        : item.fairnessScore >= 50
                          ? "bg-amber-400"
                          : "bg-rose-500",
                    )}
                    style={{ width: `${Math.max(2, item.fairnessScore)}%` }}
                  />
                </div>
                <span className="w-10 text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                  {item.fairnessScore}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Weekly fairness table</CardTitle>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Effective load = assigned periods + cover − missed periods. Free periods keep capacity
            for the next absence.
          </p>
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH>Teacher</TH>
              <TH className="text-right">Assigned</TH>
              <TH className="text-right">Cover</TH>
              <TH className="text-right">Effective</TH>
              <TH className="text-right">Free</TH>
              <TH className="text-right">Absent</TH>
              <TH className="text-right">Leave</TH>
              <TH className="text-right">Score</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((row) => (
              <TR key={row.teacherId}>
                <TD>
                  <span className="block font-semibold text-slate-900 dark:text-white">
                    {row.teacherName}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {row.employeeCode ?? "No code"}
                  </span>
                </TD>
                <TD className="text-right tabular-nums">{row.assignedPeriods}</TD>
                <TD className="text-right tabular-nums">{row.substitutionPeriods}</TD>
                <TD
                  className={cn(
                    "text-right font-semibold tabular-nums",
                    row.effectiveTeachingLoad > data.targetPeriods
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-900 dark:text-white",
                  )}
                >
                  {row.effectiveTeachingLoad}
                </TD>
                <TD className="text-right tabular-nums">{row.freePeriods}</TD>
                <TD className="text-right tabular-nums">{row.absentDays}</TD>
                <TD className="text-right tabular-nums">{row.leaveDays}</TD>
                <TD className="text-right">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                      row.fairnessScore >= 80
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : row.fairnessScore >= 50
                          ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                          : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
                    )}
                  >
                    {row.fairnessScore}
                  </span>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Period timings used for scoring</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {Object.entries(data.periodTimes).map(([periodNo, time]) => (
            <span
              key={periodNo}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
            >
              P{periodNo} · {time.start}–{time.end}
            </span>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
