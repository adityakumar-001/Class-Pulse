import { useQuery } from "@tanstack/react-query";
import {
  BookOpenCheck,
  Clock3,
  Layers,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import {
  ASSIGNMENT_SOURCE_LABELS,
  SUBJECT_TYPE_LABELS,
  type TeacherAssignmentSummary,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Skeleton } from "@/components/ui/Skeleton";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { assignmentsApi } from "@/features/assignments/api";
import { errorMessage } from "@/lib/errors";

function byClass(assignments: TeacherAssignmentSummary[]): Array<{
  className: string;
  classOrder: number;
  items: TeacherAssignmentSummary[];
}> {
  const groups = new Map<string, { className: string; classOrder: number; items: TeacherAssignmentSummary[] }>();
  for (const assignment of assignments) {
    const key = `${assignment.classOrder}:${assignment.className}`;
    const group = groups.get(key) ?? {
      className: assignment.className,
      classOrder: assignment.classOrder,
      items: [],
    };
    group.items.push(assignment);
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) => a.classOrder - b.classOrder || a.className.localeCompare(b.className),
  );
}

export function TeacherAssignmentsPage() {
  const query = useQuery({
    queryKey: ["teacher", "assignments"],
    queryFn: () => assignmentsApi.mine(),
  });
  const data = query.data;

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="My work · Phase 4"
          title="My subject assignments"
          description="Loading your sections, subjects, and weekly load…"
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (query.isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="My work · Phase 4"
          title="My subject assignments"
          description="Your allocation could not be loaded."
        />
        <EmptyState
          icon={RefreshCw}
          title="Could not load your assignments"
          description={errorMessage(query.error)}
          action={<Button onClick={() => void query.refetch()}>Try again</Button>}
        />
      </div>
    );
  }

  const { assignments, weeklyLoad, subjectBreakdown } = data;
  const classGroups = byClass(assignments);
  const maxBreakdown = Math.max(1, ...subjectBreakdown.map((item) => item.periods));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My work · Phase 4"
        title="My subject assignments"
        description="Your sections and subjects for the academic year, with the exact weekly period load. Admin manages changes from the assignment workspace."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{data.academicYear}</Badge>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void query.refetch()}
              loading={query.isFetching}
            >
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Weekly teaching"
          value={`${weeklyLoad.assignedPeriods}/${weeklyLoad.weeklyCapacity}`}
          hint={`${weeklyLoad.freePeriods} free periods for prep and cover`}
          icon={Clock3}
          tone="brand"
          badge={
            <Badge
              variant={
                weeklyLoad.assignedPeriods > weeklyLoad.maxPeriodsPerWeek ? "danger" : "success"
              }
            >
              Cap {weeklyLoad.maxPeriodsPerWeek}
            </Badge>
          }
        />
        <StatCard
          label="Main subjects"
          value={weeklyLoad.mainPeriods}
          hint="Core teaching periods per week"
          icon={BookOpenCheck}
          tone="violet"
        />
        <StatCard
          label="Activity subjects"
          value={weeklyLoad.extraPeriods}
          hint="Game, Moral, Computer, Library"
          icon={Sparkles}
          tone="mint"
        />
        <StatCard
          label="Sections"
          value={weeklyLoad.sectionCount}
          hint={`${weeklyLoad.subjectCount} distinct subjects`}
          icon={Users}
          tone="amber"
        />
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="No subject assignments yet"
          description="The admin has not allocated your subjects for this academic year. Check back after the timetable plan is published."
        />
      ) : (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-3">
            <Card className="flex flex-col items-center justify-center p-6">
              <ProgressRing
                value={weeklyLoad.assignedPeriods}
                max={weeklyLoad.maxPeriodsPerWeek}
                label={`${weeklyLoad.assignedPeriods}`}
                sublabel={`of ${weeklyLoad.maxPeriodsPerWeek} teaching cap`}
              />
              <p className="mt-4 max-w-[15rem] text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                You have {weeklyLoad.freePeriods} free slots out of{" "}
                {weeklyLoad.weeklyCapacity} each week. Free periods are used for prep and fair
                substitution cover.
              </p>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-brand-500" />
                  Subject breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {subjectBreakdown.map((subject) => (
                  <div key={subject.subjectId}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subject.subjectColor }}
                        />
                        <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                          {subject.subjectName}
                        </span>
                        <Badge variant={subject.subjectType === "main" ? "brand" : "mint"}>
                          {subject.subjectType === "main" ? "Main" : "Activity"}
                        </Badge>
                      </span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                        {subject.periods} periods
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(subject.periods / maxBreakdown) * 100}%`,
                          backgroundColor: subject.subjectColor,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {subject.sectionCount} section{subject.sectionCount === 1 ? "" : "s"}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>All assignments</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {assignments.length} section-subject pairs across {classGroups.length} class
                {classGroups.length === 1 ? "" : "es"}.
              </p>
            </CardHeader>
            <Table>
              <THead>
                <TR>
                  <TH>Class & section</TH>
                  <TH>Subject</TH>
                  <TH>Type</TH>
                  <TH>Room</TH>
                  <TH className="text-right">Periods / week</TH>
                  <TH>Source</TH>
                </TR>
              </THead>
              <TBody>
                {assignments.map((assignment) => (
                  <TR key={assignment.id}>
                    <TD>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {assignment.className} {assignment.sectionName}
                      </p>
                      <p className="text-[11px] text-slate-400">{assignment.sectionCode}</p>
                    </TD>
                    <TD>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: assignment.subjectColor }}
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {assignment.subjectName}
                        </span>
                      </span>
                    </TD>
                    <TD>
                      <Badge variant={assignment.subjectType === "main" ? "brand" : "mint"}>
                        {SUBJECT_TYPE_LABELS[assignment.subjectType]}
                      </Badge>
                    </TD>
                    <TD className="text-slate-500 dark:text-slate-400">
                      {assignment.room || "—"}
                    </TD>
                    <TD className="text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                      {assignment.weeklyPeriods}
                    </TD>
                    <TD>
                      <Badge
                        variant={assignment.source === "manual" ? "warning" : "neutral"}
                        className="text-[10px]"
                      >
                        {ASSIGNMENT_SOURCE_LABELS[assignment.source]}
                      </Badge>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
