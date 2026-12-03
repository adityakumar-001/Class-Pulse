import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck,
  CheckCircle2,
  Download,
  RefreshCw,
  Search,
  UserX,
  Clock3,
} from "lucide-react";
import { ATTENDANCE_STATUS_LABELS } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/Table";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatCard } from "@/components/shared/StatCard";
import { reportsApi, type ReportFilters } from "@/features/reports/api";
import { LineChart } from "@/features/reports/charts";
import { errorMessage } from "@/lib/errors";

export function AttendancePanel({ filters }: { filters: ReportFilters }) {
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["admin", "reports", "attendance", filters],
    queryFn: () => reportsApi.attendance(filters),
  });

  const data = query.data;
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = data?.teachers ?? [];
    if (!needle) return list;
    return list.filter(
      (row) =>
        row.teacherName.toLowerCase().includes(needle) ||
        (row.employeeCode ?? "").toLowerCase().includes(needle) ||
        (row.mainSubject ?? "").toLowerCase().includes(needle),
    );
  }, [data?.teachers, search]);

  const trendPoints = useMemo(
    () =>
      (data?.trend ?? [])
        .filter((point) => point.total > 0)
        .map((point) => ({
          label: point.dateKey.slice(5),
          value:
            point.total === 0
              ? 0
              : Math.round(
                  ((point.present + point.late + point.halfDay) / point.total) * 1000,
                ) / 10,
          detail: `${point.present} present · ${point.absent} absent`,
        })),
    [data?.trend],
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      await reportsApi.downloadCsv(
        "attendance",
        filters,
        `attendance-${data?.from ?? filters.from}-to-${data?.to ?? filters.to}.csv`,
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
        title="Could not load the attendance report"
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
          <Badge variant="brand">{data.summary.records} records</Badge>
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
          label="Attendance rate"
          value={`${data.summary.attendanceRate}%`}
          hint="Present, late, and half-day records"
          icon={CheckCircle2}
          tone="mint"
        />
        <StatCard
          label="Present"
          value={data.summary.present}
          hint={`${data.summary.late} late · ${data.summary.halfDay} half day`}
          icon={CalendarCheck}
          tone="brand"
        />
        <StatCard
          label="Absent"
          value={data.summary.absent + data.summary.leave}
          hint={`${data.summary.absent} absent · ${data.summary.leave} on leave`}
          icon={UserX}
          tone="rose"
        />
        <StatCard
          label="Avg duty"
          value={`${Math.floor(data.summary.averageDutyMinutes / 60)}h ${
            data.summary.averageDutyMinutes % 60
          }m`}
          hint={`${data.summary.shortDuty} short-duty days`}
          icon={Clock3}
          tone="amber"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Daily attendance rate</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Days with at least one marked record.
            </p>
          </CardHeader>
          <CardContent>
            <LineChart
              points={trendPoints}
              suffix="%"
              maxValue={100}
              ariaLabel="Daily attendance rate"
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Status mix</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Records by attendance status.
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {[
              ["present", data.summary.present, "bg-emerald-500"],
              ["late", data.summary.late, "bg-amber-400"],
              ["half_day", data.summary.halfDay, "bg-sky-500"],
              ["leave", data.summary.leave, "bg-violet-500"],
              ["absent", data.summary.absent, "bg-rose-500"],
            ].map(([status, count, color]) => {
              const total = Math.max(1, data.summary.records);
              const width = Math.round((Number(count) / total) * 100);
              return (
                <div key={status as string}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {ATTENDANCE_STATUS_LABELS[status as keyof typeof ATTENDANCE_STATUS_LABELS]}
                    </span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      {String(count)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div className={cnBar(String(color))} style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Teacher breakdown</CardTitle>
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search teacher or code…"
            leftIcon={<Search className="h-4 w-4" />}
            className="h-9 w-full text-xs sm:w-64"
            aria-label="Search teachers in the report"
          />
        </CardHeader>
        {rows.length === 0 ? (
          <CardContent>
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {search ? "No teachers match this search." : "No attendance records in this range."}
            </p>
          </CardContent>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Teacher</TH>
                <TH>Subject</TH>
                <TH className="text-right">Present</TH>
                <TH className="text-right">Absent</TH>
                <TH className="text-right">Late</TH>
                <TH className="text-right">Leave</TH>
                <TH className="text-right">Short duty</TH>
                <TH className="text-right">Avg duty</TH>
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
                  <TD className="text-xs text-slate-600 dark:text-slate-300">
                    {row.mainSubject ?? "—"}
                  </TD>
                  <TD className="text-right tabular-nums">{row.present}</TD>
                  <TD className="text-right tabular-nums">{row.absent}</TD>
                  <TD className="text-right tabular-nums">{row.late}</TD>
                  <TD className="text-right tabular-nums">{row.leave}</TD>
                  <TD className="text-right tabular-nums">{row.shortDuty}</TD>
                  <TD className="text-right tabular-nums text-xs text-slate-500">
                    {row.averageDutyMinutes}m
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function cnBar(color: string): string {
  return `h-full rounded-full ${color}`;
}
