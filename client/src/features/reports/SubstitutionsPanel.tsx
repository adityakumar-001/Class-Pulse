import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  Layers,
  RefreshCw,
  Shuffle,
  TriangleAlert,
  UserCheck,
} from "lucide-react";
import {
  SUBSTITUTION_REASON_LABELS,
  SUBSTITUTION_STATUS_LABELS,
  type SubstitutionStatus,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/Table";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatCard } from "@/components/shared/StatCard";
import { reportsApi, type ReportFilters } from "@/features/reports/api";
import { StackedBars, type BarSeries } from "@/features/reports/charts";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";

const statusTone: Record<SubstitutionStatus, string> = {
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
  accepted: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300",
  completed: "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300",
  missed: "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300",
  uncovered: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
  cancelled: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300",
  self_study: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300",
  combined: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300",
};

export function SubstitutionsPanel({ filters }: { filters: ReportFilters }) {
  const [exporting, setExporting] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "reports", "substitutions", filters],
    queryFn: () => reportsApi.substitutions(filters),
  });

  const data = query.data;
  const trendBars = useMemo<BarSeries[]>(
    () =>
      (data?.trend ?? [])
        .filter((point) => point.total > 0)
        .map((point) => ({
          label: point.dateKey.slice(5),
          segments: [
            {
              value: point.covered,
              color: "#10b981",
              name: "covered",
            },
            {
              value: point.uncovered,
              color: "#f43f5e",
              name: "uncovered",
            },
          ],
        })),
    [data?.trend],
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      await reportsApi.downloadCsv(
        "substitutions",
        filters,
        `substitutions-${data?.from ?? filters.from}-to-${data?.to ?? filters.to}.csv`,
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
        title="Could not load the substitution report"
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
            {data.from} → {data.to}
          </Badge>
          <Badge variant="brand">{data.summary.total} substitutions</Badge>
          <Badge variant={data.summary.uncovered > 0 ? "danger" : "success"}>
            {data.summary.uncovered} uncovered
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
          label="Cover rate"
          value={`${data.summary.coverRate}%`}
          hint={`${data.summary.covered} of ${data.summary.total} periods covered`}
          icon={CheckCircle2}
          tone="mint"
        />
        <StatCard
          label="Pending acceptance"
          value={data.summary.pending}
          hint={`${data.summary.accepted} accepted · ${data.summary.completed} completed`}
          icon={Shuffle}
          tone="amber"
        />
        <StatCard
          label="Uncovered"
          value={data.summary.uncovered}
          hint="Needs an admin override or fallback cover"
          icon={TriangleAlert}
          tone={data.summary.uncovered > 0 ? "rose" : "violet"}
        />
        <StatCard
          label="Teachers used"
          value={data.summary.teachersUsed}
          hint={`${data.summary.fallback} fallback periods`}
          icon={UserCheck}
          tone="brand"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Daily cover volume</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="mr-2 inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> covered
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> uncovered
              </span>
            </p>
          </CardHeader>
          <CardContent>
            <StackedBars bars={trendBars} ariaLabel="Daily covered and uncovered substitutions" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Status breakdown</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every substitution row in the range.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.statusBreakdown.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No substitutions in this range.
              </p>
            ) : (
              data.statusBreakdown.map((entry) => (
                <div
                  key={entry.status}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 dark:border-white/10"
                >
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      statusTone[entry.status],
                    )}
                  >
                    {SUBSTITUTION_STATUS_LABELS[entry.status]}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                    {entry.count}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Most cover taken</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Teachers who stepped in most often in this range.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.topTeachers.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No cover assignments yet.</p>
            ) : (
              data.topTeachers.map((teacher, index) => (
                <div
                  key={teacher.teacherId}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2 dark:border-white/10"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-[11px] font-bold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {teacher.teacherName}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {teacher.employeeCode ?? "No code"}
                    </span>
                  </span>
                  <span className="text-right text-xs text-slate-500 dark:text-slate-400">
                    <span className="block font-semibold text-slate-800 dark:text-slate-100">
                      {teacher.count} periods
                    </span>
                    <span className="block">{teacher.completed} completed</span>
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fallback cover</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Self-study and combined classes keep students supervised when no teacher is free.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-violet-50 px-4 py-3 dark:bg-violet-500/10">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300">
                <Layers className="h-4 w-4" /> Fallback periods
              </span>
              <span className="font-display text-2xl font-bold text-violet-700 dark:text-violet-300">
                {data.summary.fallback}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-white/5">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Cancelled rows
              </span>
              <span className="font-display text-2xl font-bold text-slate-700 dark:text-slate-200">
                {data.summary.cancelled}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Cancelled substitutions are excluded from the cover-rate denominator. Fallback cover
              still counts as supervised time for students.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Substitution log</CardTitle>
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH>Date</TH>
              <TH>Period</TH>
              <TH>Section</TH>
              <TH>Subject</TH>
              <TH>Absent</TH>
              <TH>Substitute</TH>
              <TH>Status</TH>
              <TH>Reason</TH>
            </TR>
          </THead>
          <TBody>
            {data.items.length === 0 ? (
              <TR>
                <TD colSpan={8} className="py-8 text-center text-sm text-slate-500">
                  No substitutions in this range.
                </TD>
              </TR>
            ) : (
              data.items.map((item) => (
                <TR key={item.id}>
                  <TD className="whitespace-nowrap text-xs">{item.dateKey}</TD>
                  <TD className="text-xs">P{item.periodNo}</TD>
                  <TD className="text-xs">{item.sectionCode}</TD>
                  <TD className="text-xs">{item.subjectName}</TD>
                  <TD className="text-xs">{item.absentTeacherName}</TD>
                  <TD className="text-xs">{item.substituteTeacherName ?? "—"}</TD>
                  <TD>
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                        statusTone[item.status],
                      )}
                    >
                      {SUBSTITUTION_STATUS_LABELS[item.status]}
                    </span>
                  </TD>
                  <TD className="text-xs text-slate-500 dark:text-slate-400">
                    {SUBSTITUTION_REASON_LABELS[item.reason]}
                  </TD>
                </TR>
              ))
            )}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
