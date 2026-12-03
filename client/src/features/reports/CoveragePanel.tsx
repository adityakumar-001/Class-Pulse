import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Download, Layers, RefreshCw, TriangleAlert, Users } from "lucide-react";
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

export function CoveragePanel({ filters }: { filters: ReportFilters }) {
  const [exporting, setExporting] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "reports", "coverage", filters],
    queryFn: () => reportsApi.coverage(filters),
  });

  const data = query.data;
  const handleExport = async () => {
    setExporting(true);
    try {
      await reportsApi.downloadCsv(
        "coverage",
        filters,
        `coverage-${data?.academicYear ?? filters.academicYear ?? "current"}.csv`,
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
        title="Could not load the coverage report"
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
          <Badge variant="brand">{data.academicYear}</Badge>
          <Badge variant={data.coverage.gaps > 0 ? "danger" : "success"}>
            {data.coverage.coverageRate}% coverage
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
          label="Coverage"
          value={`${data.coverage.coverageRate}%`}
          hint={`${data.coverage.covered} of ${data.coverage.required} section-subjects assigned`}
          icon={BookOpenCheck}
          tone="mint"
        />
        <StatCard
          label="Gaps"
          value={data.coverage.gaps}
          hint={`${data.coverage.mainGaps} main · ${data.coverage.extraGaps} extra`}
          icon={TriangleAlert}
          tone={data.coverage.gaps > 0 ? "rose" : "violet"}
        />
        <StatCard
          label="Weekly periods"
          value={`${data.coverage.periodsCovered}/${data.coverage.periodsRequired}`}
          hint={`${data.coverage.unassignedPeriods} unassigned periods`}
          icon={Layers}
          tone="brand"
        />
        <StatCard
          label="At cap"
          value={data.coverage.teachersAtCap}
          hint={`${data.coverage.teachersOverCap} over cap`}
          icon={Users}
          tone={data.coverage.teachersOverCap > 0 ? "amber" : "mint"}
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Main vs extra subjects</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Main subjects carry the weekly academic load; extras fill the quota.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <MeterRow
              label="Main subjects"
              value={data.coverage.mainCovered}
              max={data.coverage.mainRequired}
              hint={`${data.coverage.mainCovered}/${data.coverage.mainRequired} · ${data.coverage.mainGaps} gaps`}
              tone="brand"
            />
            <MeterRow
              label="Extra subjects"
              value={data.coverage.extraCovered}
              max={data.coverage.extraRequired}
              hint={`${data.coverage.extraCovered}/${data.coverage.extraRequired} · ${data.coverage.extraGaps} gaps`}
              tone="violet"
            />
            <MeterRow
              label="Weekly periods assigned"
              value={data.coverage.periodsCovered}
              max={data.coverage.periodsRequired}
              hint={`${data.coverage.unassignedPeriods} unassigned`}
              tone="mint"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Coverage by stage</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Share of section-subject allocations assigned per stage.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.stages.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No stages configured yet.</p>
            ) : (
              data.stages.map((stage) => (
                <MeterRow
                  key={stage.stage}
                  label={stage.stage}
                  value={stage.coverageRate}
                  max={100}
                  hint={`${stage.coverageRate}% · ${stage.gaps} gaps`}
                  tone={stage.gaps === 0 ? "mint" : stage.coverageRate >= 90 ? "amber" : "rose"}
                />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Unassigned section-subjects</CardTitle>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add a teacher from Assignments to close each gap.
          </p>
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH>Section</TH>
              <TH>Class</TH>
              <TH>Subject</TH>
              <TH>Type</TH>
              <TH className="text-right">Weekly periods</TH>
            </TR>
          </THead>
          <TBody>
            {data.gaps.length === 0 ? (
              <TR>
                <TD colSpan={5} className="py-8 text-center text-sm text-slate-500">
                  Every section-subject has a teacher. Coverage is complete.
                </TD>
              </TR>
            ) : (
              data.gaps.map((gap) => (
                <TR key={`${gap.sectionId}-${gap.subjectId}`}>
                  <TD className="font-semibold text-slate-900 dark:text-white">
                    {gap.sectionName}
                    <span className="ml-1 text-[11px] font-normal text-slate-500">
                      {gap.sectionCode}
                    </span>
                  </TD>
                  <TD className="text-xs">{gap.className}</TD>
                  <TD className="text-xs">{gap.subjectName}</TD>
                  <TD>
                    <Badge variant={gap.subjectType === "main" ? "brand" : "mint"}>
                      {gap.subjectType}
                    </Badge>
                  </TD>
                  <TD className="text-right tabular-nums">{gap.weeklyPeriods}</TD>
                </TR>
              ))
            )}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
