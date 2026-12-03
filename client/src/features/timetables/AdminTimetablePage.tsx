import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock3,
  GitBranch,
  Layers,
  Printer,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  TIMETABLE_STATUS_LABELS,
  type TimetableListItem,
  type TimetableSlotItem,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { GenerateTimetableDialog } from "@/features/timetables/GenerateTimetableDialog";
import { PublishTimetableDialog } from "@/features/timetables/PublishTimetableDialog";
import { SlotEditorDialog } from "@/features/timetables/SlotEditorDialog";
import { TimetableGrid } from "@/features/timetables/TimetableGrid";
import { TimetableValidationPanel } from "@/features/timetables/TimetableValidationPanel";
import { timetablesApi } from "@/features/timetables/api";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { formatDate, timeAgo } from "@/lib/format";
import { toast } from "@/stores/toastStore";

type TimetableTab = "sections" | "teachers" | "checks";

function statusVariant(status: TimetableListItem["status"]) {
  return status === "published" ? "success" : status === "draft" ? "brand" : "neutral";
}

export function AdminTimetablePage() {
  const queryClient = useQueryClient();
  const [rawSelectedId, setRawSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<TimetableTab>("sections");
  const [sectionId, setSectionId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [generateOpen, setGenerateOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TimetableListItem | null>(null);
  const [editingSlot, setEditingSlot] = useState<TimetableSlotItem | null>(null);

  const listQuery = useQuery({
    queryKey: ["admin", "timetables"],
    queryFn: () => timetablesApi.list(),
  });
  const list = listQuery.data;

  const selectedId = useMemo(() => {
    if (!list) return null;
    if (rawSelectedId && list.items.some((item) => item.id === rawSelectedId)) {
      return rawSelectedId;
    }
    return list.draftId ?? list.publishedId ?? list.items[0]?.id ?? null;
  }, [list, rawSelectedId]);

  const detailQuery = useQuery({
    queryKey: ["admin", "timetables", selectedId],
    queryFn: () => timetablesApi.detail(selectedId ?? ""),
    enabled: Boolean(selectedId),
  });
  const slotsQuery = useQuery({
    queryKey: ["admin", "timetables", selectedId, "slots"],
    queryFn: () => timetablesApi.slots(selectedId ?? ""),
    enabled: Boolean(selectedId),
  });

  const detail = detailQuery.data;
  const slots = slotsQuery.data?.slots ?? [];
  const sections = detail?.sections ?? [];
  const subjects = detail?.subjects ?? [];
  const teachers = detail?.teachers ?? [];
  const isDraft = detail?.timetable.status === "draft";
  const summary = detail?.validation.summary;
  const currentDraft = list?.items.find((item) => item.status === "draft") ?? null;
  const nextVersion = Math.max(0, ...(list?.items.map((item) => item.version) ?? [])) + 1;

  const sortedSections = useMemo(
    () => [...sections].sort((a, b) => a.classOrder - b.classOrder || a.code.localeCompare(b.code)),
    [sections],
  );
  const sortedTeachers = useMemo(
    () => [...teachers].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [teachers],
  );

  useEffect(() => {
    if (!detail) return;
    if (!detail.sections.some((section) => section.id === sectionId)) {
      setSectionId(detail.sections[0]?.id ?? "");
    }
    if (!detail.teachers.some((teacher) => teacher.id === teacherId)) {
      setTeacherId(detail.teachers[0]?.id ?? "");
    }
  }, [detail, sectionId, teacherId]);

  const sectionSlots = useMemo(
    () => slots.filter((slot) => slot.sectionId === sectionId),
    [slots, sectionId],
  );
  const teacherSlots = useMemo(
    () => slots.filter((slot) => slot.teacherId === teacherId),
    [slots, teacherId],
  );
  const selectedSection = sections.find((section) => section.id === sectionId) ?? null;
  const selectedTeacher = teachers.find((teacher) => teacher.id === teacherId) ?? null;
  const selectedListItem = list?.items.find((item) => item.id === detail?.timetable.id) ?? null;
  const printSlots = tab === "teachers" ? teacherSlots : sectionSlots;
  const printTitle =
    tab === "teachers"
      ? (selectedTeacher?.fullName ?? "Teacher timetable")
      : `${selectedSection?.className ?? ""} ${selectedSection?.name ?? ""}`.trim() ||
        "Section timetable";

  const deleteMutation = useMutation({
    mutationFn: (id: string) => timetablesApi.deleteDraft(id),
    onSuccess: () => {
      toast.success("Draft deleted", "The published version, if any, is unchanged.");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "timetables"] });
    },
    onError: (error) => toast.error("Could not delete the draft", errorMessage(error)),
  });

  if (listQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Academics · Phase 5"
          title="Timetable studio"
          description="Loading versions, grids, and validation…"
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-[34rem] rounded-2xl" />
      </div>
    );
  }

  if (listQuery.isError || !list) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Academics · Phase 5"
          title="Timetable studio"
          description="The timetable workspace could not be loaded."
        />
        <EmptyState
          icon={RefreshCw}
          title="Could not load timetables"
          description={errorMessage(listQuery.error)}
          action={<Button onClick={() => void listQuery.refetch()}>Try again</Button>}
        />
      </div>
    );
  }

  return (
    <>
      {detail ? (
        <div className="print-only space-y-3">
          <div className="flex items-end justify-between border-b-2 border-slate-800 pb-2">
            <div>
              <p className="font-display text-xl font-bold text-slate-900">
                ClassPulse Public School
              </p>
              <p className="text-sm text-slate-600">
                Weekly timetable · {detail.timetable.academicYear} · v{detail.timetable.version} ·{" "}
                {printTitle}
              </p>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              <p className="text-sm font-semibold text-slate-900">
                {tab === "teachers"
                  ? (selectedTeacher?.employeeCode ?? "Teacher")
                  : (selectedSection?.code ?? "Section")}
              </p>
              <p>
                {detail.timetable.status === "published" ? "Published" : "Draft"} · effective{" "}
                {formatDate(detail.timetable.effectiveFrom)}
              </p>
              <p>Printed {formatDate(new Date())}</p>
            </div>
          </div>
          <TimetableGrid slots={printSlots} mode={tab === "teachers" ? "teacher" : "section"} />
          <p className="text-[10px] text-slate-500">
            Generated by ClassPulse. Published versions are immutable; this sheet reflects the
            selected version at print time.
          </p>
        </div>
      ) : null}

      <div className="space-y-6 print:hidden">
        <PageHeader
          eyebrow="Academics · Phase 5"
          title="Timetable studio"
          description="Generate the weekly grid for all 48 sections, repair periods in a draft, validate every hard rule, and publish the version teachers will see."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{list.academicYear}</Badge>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Printer className="h-3.5 w-3.5" />}
                onClick={() => window.print()}
                disabled={!detail}
              >
                Print
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => void listQuery.refetch()}
                loading={listQuery.isFetching}
              >
                Refresh
              </Button>
              <Button
                size="sm"
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => setGenerateOpen(true)}
              >
                Generate draft
              </Button>
            </div>
          }
        />

        {list.items.length === 0 ? (
          <EmptyState
            icon={CalendarRange}
            title="No timetable has been generated yet"
            description="The assignment workspace is complete, so the scheduler can lay out every section. Generate the first draft, review the checks, then publish it."
            action={
              <Button
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => setGenerateOpen(true)}
              >
                Generate first draft
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Selected version"
                value={detail ? `v${detail.timetable.version}` : "—"}
                hint={
                  detail ? `Effective ${formatDate(detail.timetable.effectiveFrom)}` : undefined
                }
                icon={GitBranch}
                tone="brand"
                badge={
                  detail ? (
                    <Badge variant={statusVariant(detail.timetable.status)}>
                      {TIMETABLE_STATUS_LABELS[detail.timetable.status]}
                    </Badge>
                  ) : undefined
                }
              />
              <StatCard
                label="Hard conflicts"
                value={summary?.hardConflicts ?? "—"}
                hint={
                  summary
                    ? summary.hardConflicts === 0
                      ? "All hard rules pass"
                      : "Fix before publishing"
                    : undefined
                }
                icon={summary && summary.hardConflicts > 0 ? TriangleAlert : ShieldCheck}
                tone={summary && summary.hardConflicts > 0 ? "rose" : "mint"}
                badge={
                  summary ? (
                    <Badge variant={summary.hardConflicts === 0 ? "success" : "danger"}>
                      {summary.hardConflicts === 0 ? "Clear" : "Blocked"}
                    </Badge>
                  ) : undefined
                }
              />
              <StatCard
                label="Soft warnings"
                value={summary?.softWarnings ?? "—"}
                hint={summary ? `${summary.teacherLoadWarnings} teacher-load flags` : undefined}
                icon={Clock3}
                tone={summary && summary.softWarnings > 0 ? "amber" : "mint"}
                badge={
                  summary ? (
                    <Badge variant={summary.softWarnings === 0 ? "success" : "warning"}>
                      {summary.softWarnings === 0 ? "None" : "Review"}
                    </Badge>
                  ) : undefined
                }
              />
              <StatCard
                label="Grid coverage"
                value={summary ? `${summary.coveredSections}/${summary.totalSections}` : "—"}
                hint={
                  summary
                    ? `${summary.placedSlots.toLocaleString("en-IN")} placed · ${summary.teacherCount} teachers`
                    : undefined
                }
                icon={Layers}
                tone="violet"
                badge={
                  summary ? (
                    <Badge
                      variant={
                        summary.coveredSections === summary.totalSections ? "success" : "warning"
                      }
                    >
                      Sections
                    </Badge>
                  ) : undefined
                }
              />
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-4">
              <Card className="overflow-hidden lg:col-span-1">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-brand-500" />
                    Versions
                  </CardTitle>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {list.items.length} version{list.items.length === 1 ? "" : "s"} for{" "}
                    {list.academicYear}. Drafts can be edited; published grids are read-only.
                  </p>
                </CardHeader>
                <div className="divide-y divide-slate-100 dark:divide-white/5">
                  {list.items.map((item) => {
                    const active = item.id === selectedId;
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "group flex items-stretch gap-1 px-2 transition-colors",
                          active
                            ? "bg-brand-50/80 dark:bg-brand-500/10"
                            : "hover:bg-slate-50 dark:hover:bg-white/[0.03]",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setRawSelectedId(item.id)}
                          className="min-w-0 flex-1 px-2 py-3 text-left"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                              Version {item.version}
                            </span>
                            <Badge variant={statusVariant(item.status)} className="text-[9px]">
                              {TIMETABLE_STATUS_LABELS[item.status]}
                            </Badge>
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            {item.name}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400">
                            <span>From {formatDate(item.effectiveFrom)}</span>
                            <span>·</span>
                            <span>{item.slotCount.toLocaleString("en-IN")} slots</span>
                            {item.generationMeta ? (
                              <>
                                <span>·</span>
                                <span>seed {item.generationMeta.seed}</span>
                              </>
                            ) : null}
                          </span>
                        </button>
                        {item.status === "draft" ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="my-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                            title={`Delete draft v${item.version}`}
                            aria-label={`Delete draft v${item.version}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="w-2" />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="border-t border-slate-100 p-3 dark:border-white/10">
                  <p className="text-[10px] leading-relaxed text-slate-400">
                    Published{" "}
                    {detail?.timetable.publishedAt ? timeAgo(detail.timetable.publishedAt) : "—"}
                    {detail?.timetable.publishedByName
                      ? ` by ${detail.timetable.publishedByName}`
                      : ""}
                    . Generating a new draft never changes a published version.
                  </p>
                </div>
              </Card>

              <div className="space-y-4 lg:col-span-3">
                {isDraft && summary && summary.hardConflicts > 0 ? (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      This draft has {summary.hardConflicts} hard conflict
                      {summary.hardConflicts === 1 ? "" : "s"}. Open the Checks tab, switch to a
                      draft, and repair the listed periods before publishing.
                    </span>
                  </div>
                ) : null}

                {detail?.timetable.status === "published" ? (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      This version is published and read-only. It is the grid teachers see. Generate
                      a new draft to make changes; the published grid stays live until the draft is
                      published.
                    </span>
                  </div>
                ) : null}

                {detail?.timetable.status === "archived" ? (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                    <Clock3 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      This version is archived for history. Select the published or draft version to
                      work with the live grid.
                    </span>
                  </div>
                ) : null}

                <Card className="overflow-hidden">
                  <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10 sm:p-5">
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                      <Tabs value={tab} onValueChange={(value) => setTab(value as TimetableTab)}>
                        <TabsList className="w-full overflow-x-auto xl:w-auto">
                          <TabsTrigger
                            value="sections"
                            className="flex-1 whitespace-nowrap xl:flex-none"
                          >
                            Section grid
                          </TabsTrigger>
                          <TabsTrigger
                            value="teachers"
                            className="flex-1 whitespace-nowrap xl:flex-none"
                          >
                            Teacher grid
                          </TabsTrigger>
                          <TabsTrigger
                            value="checks"
                            className="flex-1 whitespace-nowrap xl:flex-none"
                          >
                            Checks
                            {summary && summary.hardConflicts > 0 ? (
                              <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">
                                {summary.hardConflicts}
                              </span>
                            ) : null}
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>

                      {tab === "sections" ? (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Select
                            value={sectionId}
                            onChange={(event) => setSectionId(event.target.value)}
                            className="h-9 w-full text-xs sm:w-64"
                            aria-label="Choose a section"
                          >
                            {sortedSections.map((section) => (
                              <option key={section.id} value={section.id}>
                                {section.code} · {section.className} {section.name}
                              </option>
                            ))}
                          </Select>
                          {isDraft ? (
                            <Badge variant="brand" className="shrink-0">
                              Editable
                            </Badge>
                          ) : (
                            <Badge variant="neutral" className="shrink-0">
                              Read-only
                            </Badge>
                          )}
                        </div>
                      ) : null}

                      {tab === "teachers" ? (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Select
                            value={teacherId}
                            onChange={(event) => setTeacherId(event.target.value)}
                            className="h-9 w-full text-xs sm:w-64"
                            aria-label="Choose a teacher"
                          >
                            {sortedTeachers.map((teacher) => (
                              <option key={teacher.id} value={teacher.id}>
                                {teacher.fullName}
                                {teacher.employeeCode ? ` · ${teacher.employeeCode}` : ""}
                              </option>
                            ))}
                          </Select>
                          <Badge variant="neutral" className="shrink-0">
                            Weekly view
                          </Badge>
                        </div>
                      ) : null}

                      {tab === "checks" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={detail?.validation.publishable ? "success" : "danger"}>
                            {detail?.validation.publishable ? "Publishable" : "Blocked"}
                          </Badge>
                          <Badge variant="neutral">{summary?.teacherCount ?? 0} teachers</Badge>
                        </div>
                      ) : null}
                    </div>

                    {tab !== "checks" ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <p>
                          <span className="font-semibold text-slate-800 dark:text-white">
                            {tab === "sections"
                              ? selectedSection
                                ? `${selectedSection.className} ${selectedSection.name}`
                                : "No section"
                              : (selectedTeacher?.fullName ?? "No teacher")}
                          </span>
                          {tab === "sections" && selectedSection
                            ? ` · ${selectedSection.code} · room ${selectedSection.room || "—"}`
                            : tab === "teachers" && selectedTeacher
                              ? ` · ${selectedTeacher.employeeCode ?? "No employee code"} · ${
                                  teacherSlots.filter((slot) => !slot.isFixed).length
                                } teaching periods`
                              : ""}
                        </p>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                            Subject
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                            Saturday special
                          </span>
                          {isDraft ? <span>Click a period to edit or swap</span> : null}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {detailQuery.isError ? (
                    <div className="p-6">
                      <EmptyState
                        icon={RefreshCw}
                        title="Could not load this version"
                        description={errorMessage(detailQuery.error)}
                        action={
                          <Button onClick={() => void detailQuery.refetch()}>Try again</Button>
                        }
                      />
                    </div>
                  ) : !detail ? (
                    <div className="p-4">
                      <Skeleton className="h-96 rounded-2xl" />
                    </div>
                  ) : tab === "checks" ? (
                    <div className="p-4 sm:p-5">
                      <TimetableValidationPanel validation={detail.validation} />
                    </div>
                  ) : slotsQuery.isLoading ? (
                    <div className="p-4">
                      <Skeleton className="h-96 rounded-2xl" />
                    </div>
                  ) : tab === "sections" ? (
                    <div className="p-3 sm:p-4">
                      <TimetableGrid
                        slots={sectionSlots}
                        mode="section"
                        editable={Boolean(isDraft)}
                        onSelectSlot={setEditingSlot}
                      />
                      <p className="mt-2 px-1 text-[10px] text-slate-400">
                        {sectionSlots.length} of 48 weekly slots placed for this section. Fixed
                        Saturday specials are locked.
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 sm:p-4">
                      <TimetableGrid
                        slots={teacherSlots}
                        mode="teacher"
                        editable={Boolean(isDraft)}
                        onSelectSlot={setEditingSlot}
                      />
                      <p className="mt-2 px-1 text-[10px] text-slate-400">
                        {teacherSlots.filter((slot) => !slot.isFixed).length} teaching periods ·{" "}
                        {teacherSlots.filter((slot) => !slot.isFixed).length === 0
                          ? "free week"
                          : "daily targets balanced against the 36-period load"}
                      </p>
                    </div>
                  )}

                  {isDraft && detail ? (
                    <div className="flex flex-col gap-3 border-t border-slate-100 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Draft v{detail.timetable.version} · {summary?.hardConflicts ?? 0} hard
                        conflict
                        {summary?.hardConflicts === 1 ? "" : "s"} · {summary?.softWarnings ?? 0}{" "}
                        soft warning
                        {summary?.softWarnings === 1 ? "" : "s"}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => selectedListItem && setDeleteTarget(selectedListItem)}
                          className="text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                        >
                          Delete draft
                        </Button>
                        <Button
                          size="sm"
                          leftIcon={<Rocket className="h-3.5 w-3.5" />}
                          onClick={() => setPublishOpen(true)}
                          disabled={(summary?.hardConflicts ?? 0) > 0}
                        >
                          Publish v{detail.timetable.version}
                        </Button>
                      </div>
                    </div>
                  ) : detail ? (
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 p-4 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        {detail.timetable.status === "published"
                          ? "Live for teachers"
                          : "Archived for history"}
                      </span>
                      <span>
                        {detail.timetable.publishedByName
                          ? `Published by ${detail.timetable.publishedByName}`
                          : "Never published"}
                      </span>
                    </div>
                  ) : null}
                </Card>

                {detail?.timetable.generationMeta ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[10px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" />
                      Generated with seed {detail.timetable.generationMeta.seed}
                    </span>
                    <span>
                      {detail.timetable.generationMeta.durationMs.toLocaleString("en-IN")} ms ·{" "}
                      {detail.timetable.generationMeta.attempts} attempt
                      {detail.timetable.generationMeta.attempts === 1 ? "" : "s"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {detail.validation.summary.teacherCount} teachers ·{" "}
                      {detail.validation.summary.coveredSections} sections
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            <Card className="border-dashed bg-slate-50/60 dark:bg-white/[0.02]">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    How the studio works
                  </p>
                  <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Generate → repair → validate → publish. A new draft replaces the latest
                    unpublished draft; published versions stay immutable. Teachers only ever see the
                    published grid.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() => setGenerateOpen(true)}
                  >
                    New draft
                  </Button>
                  {detail?.timetable.status === "draft" ? (
                    <Button
                      size="sm"
                      leftIcon={<Rocket className="h-3.5 w-3.5" />}
                      onClick={() => setPublishOpen(true)}
                      disabled={(summary?.hardConflicts ?? 0) > 0}
                    >
                      Publish
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </>
        )}

        <GenerateTimetableDialog
          open={generateOpen}
          onOpenChange={setGenerateOpen}
          academicYear={list.academicYear}
          nextVersion={nextVersion}
          currentDraft={currentDraft}
          onGenerated={(result) => {
            setRawSelectedId(result.timetable.id);
            setTab("checks");
          }}
        />

        {detail ? (
          <PublishTimetableDialog
            open={publishOpen}
            onOpenChange={setPublishOpen}
            timetable={detail.timetable}
            validation={detail.validation}
            onPublished={(result) => {
              setRawSelectedId(result.timetable.id);
              setTab("sections");
            }}
          />
        ) : null}

        <SlotEditorDialog
          open={Boolean(editingSlot)}
          onOpenChange={(open) => {
            if (!open) setEditingSlot(null);
          }}
          timetableId={selectedId ?? ""}
          slot={editingSlot}
          slots={slots}
          subjects={subjects}
          teachers={teachers}
        />

        <Dialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open && !deleteMutation.isPending) setDeleteTarget(null);
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Delete draft v{deleteTarget?.version}?</DialogTitle>
              <DialogDescription>
                This removes the draft and all {deleteTarget?.slotCount.toLocaleString("en-IN")}{" "}
                generated periods. The published version, if any, is not changed. This cannot be
                undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
              >
                Keep draft
              </Button>
              <Button
                variant="danger"
                loading={deleteMutation.isPending}
                leftIcon={<Trash2 className="h-4 w-4" />}
                onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              >
                Delete draft
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
