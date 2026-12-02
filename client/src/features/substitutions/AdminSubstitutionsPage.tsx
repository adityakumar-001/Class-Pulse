import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronRight,
  Download,
  RefreshCw,
  Scale,
  Shuffle,
  Sparkles,
  Users,
  Wand2,
  X,
} from "lucide-react";
import {
  FAIRNESS_POLICY,
  PERIOD_TIMES,
  SUBSTITUTION_REASON_LABELS,
  SUBSTITUTION_STATUSES,
  SUBSTITUTION_STATUS_LABELS,
  type SubstitutionStatus,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/Drawer";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Textarea";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { downloadBlob, formatDateKeyLabel, todayDateKey } from "@/lib/attendance";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";
import { ScoreBreakdown } from "./ScoreBreakdown";
import { SubstitutionStatusBadge } from "./SubstitutionStatusBadge";
import { substitutionsApi } from "./api";

type StatusFilter = "all" | SubstitutionStatus;

function periodLabel(periodNo: number): string {
  const timing = PERIOD_TIMES[periodNo];
  return timing ? `P${periodNo} · ${timing.start}` : `P${periodNo}`;
}

function scoreTone(score: number | null): string {
  if (score === null) return "text-slate-400";
  if (score >= 75) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 50) return "text-brand-600 dark:text-brand-400";
  if (score >= 30) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function blockedLabel(reason: string): string {
  return reason.replaceAll("_", " ");
}

export function AdminSubstitutionsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("board");
  const [dateKey, setDateKey] = useState(todayDateKey());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [allowOverload, setAllowOverload] = useState(false);
  const [overrideNotes, setOverrideNotes] = useState("Handled by the school office.");
  const [weekStart, setWeekStart] = useState(todayDateKey());

  const boardQuery = useQuery({
    queryKey: ["admin", "substitutions", "board", { dateKey, status: statusFilter }],
    queryFn: () =>
      substitutionsApi.adminList({
        dateKey,
        status: statusFilter === "all" ? undefined : statusFilter,
      }),
  });

  const fairnessQuery = useQuery({
    queryKey: ["admin", "substitutions", "fairness", { weekStart }],
    queryFn: () => substitutionsApi.adminFairness(weekStart),
  });

  const selectedStatus = boardQuery.data?.items.find((item) => item.id === selectedId)?.status;

  const candidatesQuery = useQuery({
    queryKey: ["admin", "substitutions", "candidates", { selectedId, allowOverload }],
    queryFn: () => substitutionsApi.adminCandidates(selectedId ?? "", allowOverload),
    enabled: Boolean(selectedId) && selectedStatus !== "completed",
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "substitutions"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "attendance"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    void queryClient.invalidateQueries({ queryKey: ["teacher", "substitutions"] });
  };

  const generateMutation = useMutation({
    mutationFn: (force: boolean) => substitutionsApi.adminGenerate({ dateKey, force }),
    onSuccess: (result) => {
      toast.success("Cover generated", result.message);
      invalidate();
    },
    onError: (error) => toast.error("Could not generate cover", errorMessage(error)),
  });

  const assignMutation = useMutation({
    mutationFn: (input: { id: string; substituteTeacherId?: string; status?: string }) =>
      substitutionsApi.adminUpdate(input.id, {
        substituteTeacherId: input.substituteTeacherId,
        status: input.status as "cancelled" | "self_study" | "combined" | undefined,
        allowOverload,
        notes: overrideNotes.trim() || "Admin override",
      }),
    onSuccess: (result) => {
      toast.success("Cover updated", result.message);
      setSelectedId(null);
      invalidate();
    },
    onError: (error) => toast.error("Could not update cover", errorMessage(error)),
  });

  const exportMutation = useMutation({
    mutationFn: () => substitutionsApi.adminExport(dateKey),
    onSuccess: ({ blob, filename }) => {
      downloadBlob(blob, filename ?? `classpulse-cover-${dateKey}.csv`);
      toast.success("Export ready", `Cover CSV downloaded for ${dateKey}.`);
    },
    onError: (error) => toast.error("Could not export cover", errorMessage(error)),
  });

  const board = boardQuery.data;
  const summary = board?.summary;
  const items = useMemo(() => {
    const list = board?.items ?? [];
    const query = search.trim().toLowerCase();
    if (!query) return list;
    return list.filter((item) =>
      [
        item.sectionCode,
        item.className,
        item.subjectName,
        item.absentTeacher.fullName,
        item.substituteTeacher?.fullName ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [board?.items, search]);
  const selected = board?.items.find((item) => item.id === selectedId) ?? null;
  const fairness = fairnessQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations · Phase 6"
        title="Substitution board"
        description="Fair, subject-aware cover for absent teachers. Only remaining periods are filled, and every ranking is explainable."
        actions={
          <>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={dateKey}
                onChange={(event) => setDateKey(event.target.value || todayDateKey())}
                className="h-9 w-40 text-xs"
                aria-label="Cover date"
              />
              <Button
                variant="outline"
                size="sm"
                disabled={dateKey === todayDateKey()}
                onClick={() => setDateKey(todayDateKey())}
                leftIcon={<CalendarDays className="h-3.5 w-3.5" />}
              >
                Today
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              loading={exportMutation.isPending}
              onClick={() => exportMutation.mutate()}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Export
            </Button>
            <Button
              size="sm"
              loading={generateMutation.isPending}
              onClick={() => generateMutation.mutate(true)}
              leftIcon={<Wand2 className="h-3.5 w-3.5" />}
            >
              Generate cover
            </Button>
          </>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="board">Cover board</TabsTrigger>
            <TabsTrigger value="fairness">Fairness</TabsTrigger>
          </TabsList>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formatDateKeyLabel(dateKey)} · max {FAIRNESS_POLICY.maxWeeklySubstitutions} covers per
            teacher per week
          </p>
        </div>

        <TabsContent value="board" className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <StatCard
              label="Absent teachers"
              value={summary?.absentTeachers ?? <Skeleton className="h-7 w-8" />}
              hint="Recorded for this date"
              icon={Users}
              tone="amber"
            />
            <StatCard
              label="Covered"
              value={summary ? summary.covered : <Skeleton className="h-7 w-8" />}
              hint={
                summary
                  ? `${summary.pending} awaiting · ${summary.accepted} accepted · ${summary.completed} done`
                  : "Loading"
              }
              icon={Shuffle}
              tone="brand"
            />
            <StatCard
              label="Uncovered"
              value={summary?.uncovered ?? <Skeleton className="h-7 w-8" />}
              hint="Needs an admin decision"
              icon={AlertTriangle}
              tone="rose"
            />
            <StatCard
              label="Self study"
              value={summary?.selfStudy ?? <Skeleton className="h-7 w-8" />}
              hint="No teacher available"
              icon={CalendarDays}
              tone="violet"
            />
            <StatCard
              label="Combined"
              value={summary?.combined ?? <Skeleton className="h-7 w-8" />}
              hint="Merged with another class"
              icon={Scale}
              tone="mint"
            />
          </div>

          {board && board.items.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={Sparkles}
                title="No cover needed yet"
                description="Mark absence on the attendance board, or run generation for this date. Cover only fills periods that have not started."
                action={
                  <Button
                    loading={generateMutation.isPending}
                    onClick={() => generateMutation.mutate(false)}
                    leftIcon={<Wand2 className="h-4 w-4" />}
                  >
                    Generate for this date
                  </Button>
                }
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search section, subject, teacher…"
                    className="h-9 w-full text-xs sm:w-72"
                    aria-label="Search cover board"
                  />
                  <Select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                    className="h-9 w-full text-xs sm:w-44"
                    aria-label="Cover status"
                  >
                    <option value="all">All statuses</option>
                    {SUBSTITUTION_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {SUBSTITUTION_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </Select>
                  {search || statusFilter !== "all" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setStatusFilter("all");
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                    >
                      <X className="h-3 w-3" />
                      Clear
                    </button>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-white">
                    {items.length}
                  </span>{" "}
                  period{items.length === 1 ? "" : "s"} shown
                </p>
              </div>

              {boardQuery.isLoading ? (
                <div className="space-y-3 p-5">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Skeleton key={index} className="h-12 rounded-xl" />
                  ))}
                </div>
              ) : boardQuery.isError ? (
                <div className="p-6">
                  <EmptyState
                    icon={RefreshCw}
                    title="Could not load the cover board"
                    description={errorMessage(boardQuery.error)}
                    action={<Button onClick={() => void boardQuery.refetch()}>Try again</Button>}
                  />
                </div>
              ) : items.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Shuffle}
                    title="No periods match this filter"
                    description="Clear the search or status filter to see the full board."
                    action={
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSearch("");
                          setStatusFilter("all");
                        }}
                      >
                        Reset filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="hidden lg:block">
                    <Table>
                      <THead>
                        <TR>
                          <TH>Period</TH>
                          <TH>Class</TH>
                          <TH>Subject</TH>
                          <TH>Absent teacher</TH>
                          <TH>Cover</TH>
                          <TH>Score</TH>
                          <TH>Status</TH>
                          <TH className="text-right">Action</TH>
                        </TR>
                      </THead>
                      <TBody>
                        {items.map((item) => (
                          <TR key={item.id}>
                            <TD>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {periodLabel(item.periodNo)}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {SUBSTITUTION_REASON_LABELS[item.reason]}
                              </p>
                            </TD>
                            <TD>
                              <p className="font-semibold text-slate-800 dark:text-slate-100">
                                {item.className} {item.sectionName}
                              </p>
                              <p className="text-[10px] font-mono text-slate-400">
                                {item.sectionCode}
                              </p>
                            </TD>
                            <TD>
                              <SubjectBadge
                                subject={{
                                  name: item.subjectName,
                                  shortName: item.subjectShortName,
                                  color: item.subjectColor,
                                }}
                              />
                            </TD>
                            <TD>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                                {item.absentTeacher.fullName}
                              </p>
                              <p className="text-[10px] font-mono text-slate-400">
                                {item.absentTeacher.employeeCode ?? "—"}
                              </p>
                            </TD>
                            <TD>
                              {item.substituteTeacher ? (
                                <>
                                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                                    {item.substituteTeacher.fullName}
                                  </p>
                                  <p className="text-[10px] font-mono text-slate-400">
                                    {item.substituteTeacher.employeeCode ?? "—"}
                                  </p>
                                </>
                              ) : (
                                <span className="text-xs text-slate-400">Not assigned</span>
                              )}
                            </TD>
                            <TD>
                              <span
                                className={cn(
                                  "font-display text-lg font-bold",
                                  scoreTone(item.score),
                                )}
                              >
                                {item.score ?? "—"}
                              </span>
                              {item.candidateCount !== null ? (
                                <p className="text-[10px] text-slate-400">
                                  {item.candidateCount} eligible
                                </p>
                              ) : null}
                            </TD>
                            <TD>
                              <SubstitutionStatusBadge status={item.status} />
                            </TD>
                            <TD>
                              <div className="flex justify-end">
                                <Button
                                  size="sm"
                                  variant={item.status === "uncovered" ? "primary" : "outline"}
                                  onClick={() => {
                                    setOverrideNotes("Handled by the school office.");
                                    setSelectedId(item.id);
                                  }}
                                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                                >
                                  {item.status === "uncovered" ? "Find cover" : "Manage"}
                                </Button>
                              </div>
                            </TD>
                          </TR>
                        ))}
                      </TBody>
                    </Table>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-white/5 lg:hidden">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setOverrideNotes("Handled by the school office.");
                          setSelectedId(item.id);
                        }}
                        className="block w-full p-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {item.className} {item.sectionName} · P{item.periodNo}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {item.subjectName} · {item.absentTeacher.fullName}
                            </p>
                          </div>
                          <SubstitutionStatusBadge status={item.status} />
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            {item.substituteTeacher?.fullName ?? "Awaiting cover"}
                          </span>
                          <span className={cn("font-bold", scoreTone(item.score))}>
                            {item.score !== null ? `${item.score} pts` : "No score"}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </Card>
          )}
        </TabsContent>

        <TabsContent value="fairness" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Week of{" "}
              <span className="font-semibold text-slate-800 dark:text-white">
                {fairness?.weekStartKey ?? weekStart}
              </span>{" "}
              to {fairness?.weekEndKey ?? "—"}
            </p>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={weekStart}
                onChange={(event) => setWeekStart(event.target.value || todayDateKey())}
                className="h-9 w-40 text-xs"
                aria-label="Fairness week start"
              />
              <Button
                variant="outline"
                size="sm"
                loading={fairnessQuery.isFetching}
                onClick={() => void fairnessQuery.refetch()}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Rebuild
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Teachers"
              value={fairness?.summary.teachers ?? <Skeleton className="h-7 w-8" />}
              hint="Active staff in this week"
              icon={Users}
              tone="brand"
            />
            <StatCard
              label="Average load"
              value={fairness?.summary.averageEffectiveLoad ?? <Skeleton className="h-7 w-8" />}
              hint={`Assigned + cover, target ${FAIRNESS_POLICY.targetWeeklyPeriods}`}
              icon={Scale}
              tone="mint"
            />
            <StatCard
              label="Average fairness"
              value={fairness?.summary.averageFairnessScore ?? <Skeleton className="h-7 w-8" />}
              hint="Higher means more headroom"
              icon={Sparkles}
              tone="violet"
            />
            <StatCard
              label="Cover this week"
              value={fairness?.summary.totalSubstitutions ?? <Skeleton className="h-7 w-8" />}
              hint={`${fairness?.summary.overloadedTeachers ?? 0} above target load`}
              icon={Shuffle}
              tone="amber"
            />
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 p-4 dark:border-white/10">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Fairness distribution
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Fairness score is headroom: fewer covers and less load rank higher. Lowest first.
              </p>
            </div>
            {fairnessQuery.isLoading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-12 rounded-xl" />
                ))}
              </div>
            ) : fairness && fairness.items.length > 0 ? (
              <div className="hidden lg:block">
                <Table>
                  <THead>
                    <TR>
                      <TH>Teacher</TH>
                      <TH>Assigned</TH>
                      <TH>Cover</TH>
                      <TH>Effective load</TH>
                      <TH>Free</TH>
                      <TH>Absent / leave</TH>
                      <TH className="w-48">Fairness</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {fairness.items.map((item) => (
                      <TR key={item.teacherId}>
                        <TD>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {item.teacherName}
                          </p>
                          <p className="text-[10px] font-mono text-slate-400">
                            {item.employeeCode ?? "—"}
                          </p>
                        </TD>
                        <TD>{item.assignedPeriods}</TD>
                        <TD>
                          {item.substitutionPeriods}
                          {item.completedSubstitutions > 0 ? (
                            <span className="ml-1 text-[10px] text-emerald-500">
                              {item.completedSubstitutions} done
                            </span>
                          ) : null}
                        </TD>
                        <TD>
                          <span
                            className={cn(
                              "font-semibold",
                              item.effectiveTeachingLoad > FAIRNESS_POLICY.targetWeeklyPeriods
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-slate-800 dark:text-slate-100",
                            )}
                          >
                            {item.effectiveTeachingLoad}
                          </span>
                        </TD>
                        <TD>{item.freePeriods}</TD>
                        <TD>
                          {item.absentDays} / {item.leaveDays}
                        </TD>
                        <TD>
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  item.fairnessScore >= 65
                                    ? "bg-emerald-500"
                                    : item.fairnessScore >= 40
                                      ? "bg-amber-400"
                                      : "bg-rose-500",
                                )}
                                style={{ width: `${Math.max(4, item.fairnessScore)}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-xs font-bold text-slate-700 dark:text-slate-200">
                              {item.fairnessScore}
                            </span>
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            ) : (
              <div className="p-6">
                <EmptyState
                  icon={Scale}
                  title="No weekly stats yet"
                  description="Mark attendance or generate cover to build the weekly fairness snapshot."
                  action={
                    <Button onClick={() => void fairnessQuery.refetch()}>Rebuild stats</Button>
                  }
                />
              </div>
            )}
            {fairness && fairness.items.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-white/5 lg:hidden">
                {fairness.items.map((item) => (
                  <div key={item.teacherId} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.teacherName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.assignedPeriods} assigned · {item.substitutionPeriods} cover ·{" "}
                          {item.freePeriods} free
                        </p>
                      </div>
                      <Badge variant={item.fairnessScore >= 50 ? "mint" : "warning"}>
                        {item.fairnessScore}
                      </Badge>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.max(4, item.fairnessScore)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </Card>
        </TabsContent>
      </Tabs>

      <Drawer
        open={Boolean(selectedId)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DrawerContent className="w-[min(94vw,500px)]">
          <DrawerTitle>Cover for {selected?.sectionCode ?? "period"}</DrawerTitle>
          <DrawerDescription>
            {selected
              ? `${selected.className} ${selected.sectionName} · ${selected.subjectName} · P${selected.periodNo}`
              : "Loading cover details…"}
          </DrawerDescription>

          {selected ? (
            <div className="mt-5 space-y-4">
              <div className="surface-muted p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Absent teacher</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {selected.absentTeacher.fullName}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Reason</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {SUBSTITUTION_REASON_LABELS[selected.reason]}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Status</span>
                  <SubstitutionStatusBadge status={selected.status} />
                </div>
              </div>

              {selected.status === "completed" ? (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
                  This cover is completed and read-only. The fairness record is kept for weekly
                  reporting.
                </p>
              ) : null}

              {selected.status !== "completed" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Ranked candidates
                    </p>
                    <button
                      type="button"
                      onClick={() => setAllowOverload((value) => !value)}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset transition",
                        allowOverload
                          ? "bg-amber-50 text-amber-700 ring-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                          : "bg-slate-100 text-slate-500 ring-slate-400/20 dark:bg-white/10 dark:text-slate-300",
                      )}
                    >
                      {allowOverload ? "Caps overridden" : "Caps enforced"}
                    </button>
                  </div>

                  {candidatesQuery.isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="h-20 rounded-xl" />
                      ))}
                    </div>
                  ) : candidatesQuery.isError ? (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">
                      {errorMessage(candidatesQuery.error)}
                    </p>
                  ) : candidatesQuery.data && candidatesQuery.data.items.length > 0 ? (
                    <div className="max-h-[52vh] space-y-2 overflow-y-auto pr-1">
                      {candidatesQuery.data.items.map((candidate) => (
                        <div
                          key={candidate.teacher.id}
                          className={cn(
                            "rounded-xl border p-3",
                            candidate.eligible
                              ? "border-slate-200 dark:border-white/10"
                              : "border-dashed border-slate-200 opacity-80 dark:border-white/10",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {candidate.teacher.fullName}
                              </p>
                              <p className="text-[10px] font-mono text-slate-400">
                                {candidate.teacher.employeeCode ?? "—"}
                              </p>
                            </div>
                            <div className="text-right">
                              <p
                                className={cn(
                                  "font-display text-lg font-bold",
                                  scoreTone(candidate.score),
                                )}
                              >
                                {candidate.score}
                              </p>
                              <p className="text-[9px] uppercase tracking-wider text-slate-400">
                                score
                              </p>
                            </div>
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1">
                            <Badge variant="outline">
                              {candidate.effectiveLoad}/{FAIRNESS_POLICY.totalWeeklyPeriods} load
                            </Badge>
                            <Badge variant="outline">{candidate.remainingFreePeriods} free</Badge>
                            <Badge variant="outline">
                              {candidate.substitutionsTaken}/
                              {FAIRNESS_POLICY.maxWeeklySubstitutions} covers
                            </Badge>
                            <Badge
                              variant={
                                candidate.dayLoad >= candidate.dayCap ? "warning" : "outline"
                              }
                            >
                              day {candidate.dayLoad}/{candidate.dayCap}
                            </Badge>
                          </div>

                          <ScoreBreakdown
                            breakdown={candidate.breakdown}
                            reasons={candidate.reasons}
                            className="mt-2.5"
                          />

                          {candidate.eligible ? (
                            <Button
                              size="sm"
                              className="mt-3 w-full"
                              loading={assignMutation.isPending}
                              onClick={() =>
                                assignMutation.mutate({
                                  id: selected.id,
                                  substituteTeacherId: candidate.teacher.id,
                                })
                              }
                              leftIcon={<Check className="h-3.5 w-3.5" />}
                            >
                              Assign {candidate.teacher.fullName.split(" ")[0]}
                            </Button>
                          ) : (
                            <p className="mt-2 flex flex-wrap items-center gap-1 text-[10px] text-rose-500 dark:text-rose-300">
                              <AlertTriangle className="h-3 w-3" />
                              {candidate.blockedBy.map(blockedLabel).join(" · ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
                      No teacher is free in this period. Mark self study or combine the class.
                    </p>
                  )}

                  <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-white/10">
                    <Textarea
                      label="Override note"
                      value={overrideNotes}
                      onChange={(event) => setOverrideNotes(event.target.value)}
                      rows={2}
                      maxLength={300}
                      placeholder="Why is the office overriding this period?"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        loading={assignMutation.isPending}
                        onClick={() =>
                          assignMutation.mutate({ id: selected.id, status: "self_study" })
                        }
                      >
                        Self study
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={assignMutation.isPending}
                        onClick={() =>
                          assignMutation.mutate({ id: selected.id, status: "combined" })
                        }
                      >
                        Combined
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-300 dark:hover:bg-rose-500/10"
                        loading={assignMutation.isPending}
                        onClick={() =>
                          assignMutation.mutate({ id: selected.id, status: "cancelled" })
                        }
                      >
                        Cancel cover
                      </Button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-32 rounded-xl" />
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
