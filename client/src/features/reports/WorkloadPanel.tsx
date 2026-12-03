import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download, RefreshCw, Scale, TrendingUp, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/Table";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatCard } from "@/components/shared/StatCard";
import { reportsApi, type ReportFilters } from "@/features/reports/api";
import { MeterRow } from "@/features/reports/charts";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";

export function WorkloadPanel({ filters }: { filters: ReportFilters }) {
  const [exporting, setExporting] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "reports", "workload", filters],
    queryFn: () => reportsApi.workload(filters),
  });

  const data = query.data;
  const rows = useMemo(
    () =>
      [...(data?.items ?? [])].sort(
        (a, b) => b.effectiveTeachingLoad - a.effectiveTeachingLoad,
      ),
    [data?.items],
  );
  const busiest = rows.slice(0, 8);

  const handleExport = async () => {
    setExporting(true);
    try {
      await reportsApi.downloadCsv(
        "workload",
        filters,
        `workload-${data?.weekStartKey ?? filters.weekStart}.csv`,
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
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <EmptyState
        icon={RefreshCw}
        title="Could not load the workload report"
        description={errorMessage(query.error)}
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">
            {data.weekStartKey} → {data.weekEndKey}
          </Badge>
          <Badge variant="brand">{data.summary.teachers} teachers</Badge>
          <Badge variant="mint">Target {data.targetPeriods} periods/week</Badge>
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
          label="Average load"
          value={data.summary.averageEffectiveLoad}
          hint={`Target ${data.targetPeriods} periods per teacher`}
          icon={BarChart3}
          tone="brand"
        />
        <StatCard
          label="Fairness score"
          value={`${data.summary.averageFairnessScore}/100`}
          hint="Higher means cover is spread more evenly"
          icon={Scale}
          tone="mint"
        />
        <StatCard
          label="Over cap"
          value={data.summary.overloadedTeachers}
          hint={`${data.summary.underloadedTeachers} teachers below target`}
          icon={TrendingUp}
          tone={data.summary.overloadedTeachers > 0 ? "rose" : "violet"}
        />
        <StatCard
          label="Cover periods"
          value={data.summary.totalSubstitutions}
          hint="Substitutions counted this week"
          icon={Users}
          tone="amber"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Highest effective load</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Assigned periods plus cover, against the weekly target.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {busiest.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No workload data yet.</p>
            ) : (
              busiest.map((item) => (
                <MeterRow
                  key={item.teacherId}
                  label={item.teacherName}
                  value={item.effectiveTeachingLoad}
                  max={Math.max(data.targetPeriods, item.effectiveTeachingLoad)}
                  hint={`${item.effectiveTeachingLoad} · ${item.substitutionPeriods} cover`}
                  tone={item.effectiveTeachingLoad > data.targetPeriods ? "rose" : "brand"}
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Load bands</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribution of teachers around the weekly target.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              {
                label: "Over target",
                tone: "rose" as const,
                items: rows.filter((item) => item.effectiveTeachingLoad > data.targetPeriods),
              },
              {
                label: "At target",
                tone: "mint" as const,
                items: rows.filter((item) => item.effectiveTeachingLoad === data.targetPeriods),
              },
              {
                label: "Below target",
                tone: "amber" as const,
                items: rows.filter((item) => item.effectiveTeachingLoad < data.targetPeriods),
              },
            ].map((band) => (
              <div key={band.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {band.label}
                  </span>
                  <span className="tabular-nums text-slate-500">{band.items.length}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      band.tone === "rose"
                        ? "bg-rose-500"
                        : band.tone === "mint"
                          ? "bg-emerald-500"
                          : "bg-amber-400",
                    )}
                    style={{
                      width: `${rows.length === 0 ? 0 : (band.items.length / rows.length) * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-white/5 dark:text-slate-400">
              Every teacher is contracted for {data.targetPeriods} periods. Cover above the target
              should be balanced with free periods the following week.
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Full workload table</CardTitle>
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
              <TH className="text-right">Fairness</TH>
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
                <TD className="text-right tabular-nums">
                  {row.substitutionPeriods}
                  {row.completedSubstitutions > 0 ? (
                    <span className="ml-1 text-[10px] text-emerald-600">
                      ({row.completedSubstitutions} done)
                    </span>
                  ) : null}
                </TD>
                <TD className="text-right font-semibold tabular-nums">
                  <span
                    className={cn(
                      row.effectiveTeachingLoad > data.targetPeriods
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-900 dark:text-white",
                    )}
                  >
                    {row.effectiveTeachingLoad}
                  </span>
                </TD>
                <TD className="text-right tabular-nums">{row.freePeriods}</TD>
                <TD className="text-right tabular-nums">{row.absentDays}</TD>
                <TD className="text-right tabular-nums">{row.leaveDays}</TD>
                <TD className="text-right tabular-nums">{row.fairnessScore}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
