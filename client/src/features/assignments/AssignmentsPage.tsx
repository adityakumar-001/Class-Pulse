import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  Info,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  STAGES,
  STAGE_LABELS,
  type AssignmentSectionRow,
  type AssignmentSubjectColumn,
  type AssignmentWarning,
  type Stage,
  type TeachingAssignmentItem,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { AssignmentMatrix } from "@/features/assignments/AssignmentMatrix";
import { AutoAllocateDialog } from "@/features/assignments/AutoAllocateDialog";
import { TeacherLoadPanel } from "@/features/assignments/TeacherLoadPanel";
import { TeacherPickerDialog } from "@/features/assignments/TeacherPickerDialog";
import { assignmentsApi } from "@/features/assignments/api";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";

type StageFilter = "all" | Stage;

interface PickerState {
  section: AssignmentSectionRow;
  subject: AssignmentSubjectColumn;
  assignment: TeachingAssignmentItem | null;
}

const warningTitles: Record<string, string> = {
  COVERAGE_GAP: "Coverage gap",
  TEACHER_LOAD_OVER_CAP: "Teacher load",
  SECTION_TEACHER_CONFLICT: "Section overlap",
  STALE_ASSIGNMENTS: "Stale records",
  EXTRA_FALLBACK: "Activity fallback",
  RETAINED_ASSIGNMENT: "Retained assignment",
};

function WarningRow({ warning }: { warning: AssignmentWarning }) {
  const tone =
    warning.severity === "danger"
      ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
      : warning.severity === "warning"
        ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
        : "bg-slate-50 text-slate-600 dark:bg-white/5 dark:text-slate-300";

  return (
    <div className={cn("flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-xs", tone)}>
      {warning.severity === "info" ? (
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      ) : (
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      )}
      <div>
        <p className="font-semibold">{warningTitles[warning.code] ?? "Check"}</p>
        <p className="mt-0.5 leading-relaxed opacity-90">{warning.message}</p>
      </div>
    </div>
  );
}

export function AssignmentsPage() {
  const [stage, setStage] = useState<StageFilter>("all");
  const [search, setSearch] = useState("");
  const [gapsOnly, setGapsOnly] = useState(false);
  const [picker, setPicker] = useState<PickerState | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);

  const query = useQuery({
    queryKey: ["admin", "assignments"],
    queryFn: () => assignmentsApi.workspace(),
  });
  const data = query.data;

  const gappedSections = useMemo(
    () => new Set(data?.gaps.map((gap) => gap.sectionId) ?? []),
    [data?.gaps],
  );

  const sections = useMemo(() => {
    if (!data) return [];
    const needle = search.trim().toLowerCase();
    return data.sections.filter((section) => {
      if (stage !== "all" && section.stage !== stage) return false;
      if (gapsOnly && !gappedSections.has(section.id)) return false;
      if (!needle) return true;
      return [section.className, section.name, section.code, section.room]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(needle));
    });
  }, [data, stage, search, gapsOnly, gappedSections]);

  const sectionById = useMemo(
    () => new Map(data?.sections.map((section) => [section.id, section]) ?? []),
    [data?.sections],
  );
  const subjectById = useMemo(
    () => new Map(data?.subjects.map((subject) => [subject.id, subject]) ?? []),
    [data?.subjects],
  );

  const pickerWeeklyPeriods = useMemo(() => {
    if (!picker) return 0;
    if (picker.assignment) return picker.assignment.weeklyPeriods;
    const gap = data?.gaps.find(
      (item) => item.sectionId === picker.section.id && item.subjectId === picker.subject.id,
    );
    if (gap) return gap.weeklyPeriods;
    const firstNumber = picker.subject.weeklyPeriodsLabel.match(/\d+/)?.[0];
    return firstNumber ? Number(firstNumber) : 0;
  }, [picker, data?.gaps]);

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Academics · Phase 4"
          title="Subject assignments"
          description="Loading the coverage matrix and teacher loads…"
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (query.isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Academics · Phase 4"
          title="Subject assignments"
          description="The coverage matrix could not be loaded."
        />
        <EmptyState
          icon={RefreshCw}
          title="Could not load the assignment workspace"
          description={errorMessage(query.error)}
          action={<Button onClick={() => void query.refetch()}>Try again</Button>}
        />
      </div>
    );
  }

  const { coverage, warnings } = data;

  const openGap = (sectionId: string, subjectId: string) => {
    const section = sectionById.get(sectionId);
    const subject = subjectById.get(subjectId);
    if (!section || !subject) return;
    setPicker({ section, subject, assignment: null });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics · Phase 4"
        title="Subject assignments"
        description="Every section needs its five main subjects and four activity subjects. Click any cell to assign a teacher, preview the load, or clear it."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={coverage.gaps === 0 ? "success" : "danger"}>
              {coverage.coverageRate}% covered
            </Badge>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void query.refetch()}
              loading={query.isFetching}
            >
              Refresh
            </Button>
            <Button
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => setAutoOpen(true)}
            >
              Auto-allocate
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Coverage"
          value={`${coverage.coverageRate}%`}
          hint={`${coverage.covered} of ${coverage.required} section-subject pairs`}
          icon={CheckCircle2}
          tone={coverage.gaps === 0 ? "mint" : "brand"}
          badge={
            <Badge variant={coverage.gaps === 0 ? "success" : "danger"}>
              {coverage.gaps === 0 ? "Complete" : `${coverage.gaps} gaps`}
            </Badge>
          }
        />
        <StatCard
          label="Weekly periods"
          value={coverage.periodsCovered}
          hint={`${coverage.unassignedPeriods} unassigned of ${coverage.periodsRequired}`}
          icon={Clock3}
          tone="violet"
          badge={
            <Badge variant={coverage.unassignedPeriods === 0 ? "success" : "warning"}>
              {coverage.unassignedPeriods === 0 ? "All placed" : "Needs attention"}
            </Badge>
          }
        />
        <StatCard
          label="Main vs activity"
          value={`${coverage.mainCovered}/${coverage.mainRequired}`}
          hint={`${coverage.extraCovered}/${coverage.extraRequired} activity pairs covered`}
          icon={BookOpenCheck}
          tone="brand"
        />
        <StatCard
          label="Teacher load"
          value={coverage.teachersOverCap}
          hint={`${coverage.teachersAtCap} teacher${coverage.teachersAtCap === 1 ? "" : "s"} at the ${data.maxWeeklyPeriods}-period cap`}
          icon={Users}
          tone={coverage.teachersOverCap > 0 ? "rose" : "mint"}
          badge={
            <Badge variant={coverage.teachersOverCap > 0 ? "danger" : "success"}>
              {coverage.teachersOverCap > 0 ? "Over cap" : "Within cap"}
            </Badge>
          }
        />
      </div>

      {data.gaps.length > 0 ? (
        <Card className="border-rose-200 bg-rose-50/60 dark:border-rose-500/20 dark:bg-rose-500/[0.06]">
          <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                <TriangleAlert className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-semibold text-rose-900 dark:text-rose-100">
                  {data.gaps.length} subject assignment{data.gaps.length === 1 ? "" : "s"} still
                  missing
                </p>
                <p className="mt-0.5 text-xs text-rose-700/90 dark:text-rose-200/80">
                  Publishing the timetable will stay blocked until every section-subject pair is
                  covered. Resolve a gap below or auto-allocate.
                </p>
              </div>
              <Button
                size="sm"
                variant="danger"
                className="shrink-0"
                onClick={() => setAutoOpen(true)}
              >
                Fix with auto-allocate
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.gaps.slice(0, 8).map((gap) => (
                <button
                  key={`${gap.sectionId}-${gap.subjectId}`}
                  type="button"
                  onClick={() => openGap(gap.sectionId, gap.subjectId)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-white dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: gap.subjectColor }}
                  />
                  {gap.className} {gap.sectionName} · {gap.subjectShortName}
                  <ArrowRight className="h-3 w-3" />
                </button>
              ))}
              {data.gaps.length > 8 ? (
                <span className="inline-flex items-center rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-200">
                  +{data.gaps.length - 8} more
                </span>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Coverage is complete across all {data.sections.length} sections. Phase 5 can build the
          timetable on top of this plan.
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={stage}
              onValueChange={(value) => setStage(value as StageFilter)}
              className="w-full lg:w-auto"
            >
              <TabsList className="w-full overflow-x-auto lg:w-auto">
                <TabsTrigger value="all">All stages</TabsTrigger>
                {STAGES.map((item) => (
                  <TabsTrigger key={item} value={item} className="whitespace-nowrap">
                    {STAGE_LABELS[item]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search class, section, room…"
                leftIcon={<Search className="h-4 w-4" />}
                className="h-9 w-full text-xs sm:w-60"
                aria-label="Search sections"
              />
              <button
                type="button"
                aria-pressed={gapsOnly}
                onClick={() => setGapsOnly((value) => !value)}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                  gapsOnly
                    ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10",
                )}
              >
                <TriangleAlert className="h-3.5 w-3.5" />
                Gaps only
                {data.gaps.length > 0 ? (
                  <span className="rounded-full bg-rose-100 px-1.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">
                    {data.gaps.length}
                  </span>
                ) : null}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <p>
              <span className="font-semibold text-slate-800 dark:text-white">
                {sections.length}
              </span>{" "}
              of {data.sections.length} sections shown · {data.assignments.length} assignments
            </p>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Manual override
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                Auto-allocated
              </span>
            </div>
          </div>
        </div>

        <div className="p-3 sm:p-4">
          <AssignmentMatrix
            sections={sections}
            subjects={data.subjects}
            assignments={data.assignments}
            onSelect={(section, subject, assignment) => setPicker({ section, subject, assignment })}
          />
        </div>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TeacherLoadPanel teachers={data.teachers} maxWeeklyPeriods={data.maxWeeklyPeriods} />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Checks & warnings</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              These checks run on every save and block publishing later.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {warnings.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 px-3 py-4 text-center dark:bg-emerald-500/10">
                <ShieldCheck className="mx-auto h-5 w-5 text-emerald-500" />
                <p className="mt-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                  No warnings
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  Coverage, load caps, and section conflicts all look good.
                </p>
              </div>
            ) : (
              warnings.map((warning, index) => (
                <WarningRow key={`${warning.code}-${index}`} warning={warning} />
              ))
            )}

            <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-3 text-[11px] leading-relaxed text-slate-500 dark:border-white/15 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-200">How the caps work</p>
              <p className="mt-1">
                Each teacher has 48 weekly slots, but allocations stop at {data.maxWeeklyPeriods}{" "}
                teaching periods. The remaining slots stay free for prep, duty, and substitution
                cover.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <TeacherPickerDialog
        open={Boolean(picker)}
        onOpenChange={(open) => {
          if (!open) setPicker(null);
        }}
        section={picker?.section ?? null}
        subject={picker?.subject ?? null}
        assignment={picker?.assignment ?? null}
        weeklyPeriods={pickerWeeklyPeriods}
        teachers={data.teachers}
        maxWeeklyPeriods={data.maxWeeklyPeriods}
      />

      <AutoAllocateDialog
        open={autoOpen}
        onOpenChange={setAutoOpen}
        coverage={coverage}
        assignmentCount={data.assignments.length}
      />
    </div>
  );
}
