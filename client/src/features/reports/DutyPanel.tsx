import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock3, Download, RefreshCw, ShieldCheck, TimerOff, Users } from "lucide-react";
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

export function DutyPanel({ filters }: { filters: ReportFilters }) {
  const [exporting, setExporting] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "reports", "duty", filters],
    queryFn: () => reportsApi.duty(filters),
  });

  const data = query.data;
  const handleExport = async () => {
    setExporting(true);
    try {
      await reportsApi.downloadCsv(
        "duty",
        filters,
        `duty-${data?.from ?? filters.from}-to-${data?.to ?? filters.to}.csv`,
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
        title="Could not load the duty report"
        description={errorMessage(query.error)}
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  }

  if (!data) return null;

  const targetHours = Math.floor(data.targetMinutes / 60);
  const targetRemainder = data.targetMinutes % 60;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">
            {data.from} → {data.to}
          </Badge>
          <Badge variant="brand">
            Target {targetHours}h{targetRemainder > 0 ? ` ${targetRemainder}m` : ""} duty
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
          label="Compliance"
          value={`${data.summary.complianceRate}%`}
          hint={`${data.summary.records} present-day records`}
          icon={ShieldCheck}
          tone={data.summary.complianceRate >= 90 ? "mint" : "amber"}
        />
        <StatCard
          label="Average duty"
          value={`${Math.floor(data.summary.averageDutyMinutes / 60)}h ${
            data.summary.averageDutyMinutes % 60
          }m`}
          hint={`Expected ${Math.floor(data.summary.expectedDutyMinutes / 60)}h total`}
          icon={Clock3}
          tone="brand"
        />
        <StatCard
          label="Short-duty days"
          value={data.summary.shortDutyDays}
          hint="Days below the required campus duty"
          icon={TimerOff}
          tone={data.summary.shortDutyDays > 0 ? "rose" : "violet"}
        />
        <StatCard
          label="Teachers"
          value={data.summary.teachers}
          hint="With at least one present-day record"
          icon={Users}
          tone="amber"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Lowest compliance first</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Average duty minutes against the configured target of {data.targetMinutes} minutes.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.items.slice(0, 8).map((row) => (
              <MeterRow
                key={row.teacherId}
                label={row.teacherName}
                value={row.averageDutyMinutes}
                max={data.targetMinutes}
                hint={`${row.averageDutyMinutes}m · ${row.complianceRate}%`}
                tone={row.averageDutyMinutes >= data.targetMinutes ? "mint" : "amber"}
              />
            ))}
            {data.items.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No present-day records in this range.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How duty is counted</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              Duty minutes count time between check-in and check-out, excluding the official lunch
              and break window.
            </p>
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/5">
              <p className="font-semibold text-slate-800 dark:text-slate-100">Required duty</p>
              <p className="mt-0.5">
                {targetHours}h {targetRemainder}m per present day
              </p>
            </div>
            <p>
              A day below the target is marked short duty. Teachers can check out early for approved
              reasons; admins can recalculate duty from the attendance board.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Teacher duty detail</CardTitle>
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH>Teacher</TH>
              <TH className="text-right">Days</TH>
              <TH className="text-right">Total duty</TH>
              <TH className="text-right">Average</TH>
              <TH className="text-right">Short days</TH>
              <TH className="text-right">Compliance</TH>
            </TR>
          </THead>
          <TBody>
            {data.items.map((row) => (
              <TR key={row.teacherId}>
                <TD>
                  <span className="block font-semibold text-slate-900 dark:text-white">
                    {row.teacherName}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {row.employeeCode ?? "No code"}
                  </span>
                </TD>
                <TD className="text-right tabular-nums">{row.presentDays}</TD>
                <TD className="text-right tabular-nums text-xs">
                  {Math.floor(row.dutyMinutes / 60)}h {row.dutyMinutes % 60}m
                </TD>
                <TD className="text-right tabular-nums">{row.averageDutyMinutes}m</TD>
                <TD className="text-right tabular-nums">{row.shortDutyDays}</TD>
                <TD className="text-right">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                      row.complianceRate >= 90
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
                    )}
                  >
                    {row.complianceRate}%
                  </span>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
