import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpenCheck,
  CalendarDays,
  CalendarRange,
  Clock3,
  Coffee,
  Printer,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  TIMETABLE_DAY_LABELS,
  TIMETABLE_DAY_SHORT_LABELS,
  TIMETABLE_PERIOD_LABELS,
  TIMETABLE_SLOT_TYPE_LABELS,
  type TimetableSlotItem,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { TimetableGrid } from "@/features/timetables/TimetableGrid";
import { timetablesApi } from "@/features/timetables/api";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatLongDate } from "@/lib/format";
import { useAuthStore } from "@/stores/authStore";

const WEEKLY_SLOTS = 48;

function slotTitle(slot: TimetableSlotItem): string {
  const label = slot.label || slot.subjectName;
  return slot.slotType === "special" || slot.slotType === "activity" ? label : slot.subjectName;
}

export function TeacherTimetablePage() {
  const user = useAuthStore((state) => state.user);
  const query = useQuery({
    queryKey: ["teacher", "timetable"],
    queryFn: () => timetablesApi.mine(),
  });
  const todayQuery = useQuery({
    queryKey: ["teacher", "timetable", "today"],
    queryFn: () => timetablesApi.today(),
    enabled: query.isSuccess,
  });

  const data = query.data;
  const slots = data?.slots ?? [];

  const sectionCount = useMemo(() => new Set(slots.map((slot) => slot.sectionId)).size, [slots]);
  const teachingSlots = useMemo(() => slots.filter((slot) => !slot.isFixed), [slots]);
  const subjectCount = useMemo(
    () => new Set(teachingSlots.map((slot) => slot.subjectId)).size,
    [teachingSlots],
  );
  const subjectLegend = useMemo(() => {
    const map = new Map<string, { name: string; shortName: string; color: string }>();
    for (const slot of slots) {
      map.set(slot.subjectId, {
        name: slot.subjectName,
        shortName: slot.subjectShortName,
        color: slot.subjectColor,
      });
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [slots]);
  const dayLoads = useMemo(() => {
    const counts = new Map<number, number>();
    for (const slot of teachingSlots) {
      counts.set(slot.dayOfWeek, (counts.get(slot.dayOfWeek) ?? 0) + 1);
    }
    return counts;
  }, [teachingSlots]);

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="My work · Phase 5"
          title="My timetable"
          description="Loading your published weekly grid…"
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

  if (query.isError) {
    const notPublished =
      query.error instanceof ApiError && query.error.code === "TIMETABLE_NOT_PUBLISHED";
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="My work · Phase 5"
          title="My timetable"
          description="Your personal weekly periods, sections, and rooms."
        />
        <EmptyState
          icon={notPublished ? CalendarRange : RefreshCw}
          title={
            notPublished ? "Your timetable is not published yet" : "Could not load your timetable"
          }
          description={
            notPublished
              ? "The admin is still drafting the academic-year grid. Your timetable appears here automatically as soon as it is published."
              : errorMessage(query.error)
          }
          action={
            <Button onClick={() => void query.refetch()} loading={query.isFetching}>
              {notPublished ? "Check again" : "Try again"}
            </Button>
          }
        />
      </div>
    );
  }

  if (!data) return null;

  const today = todayQuery.data;
  const freePeriods = Math.max(0, WEEKLY_SLOTS - teachingSlots.length);
  const todaySlots = [...(today?.slots ?? [])].sort((a, b) => a.periodNo - b.periodNo);

  return (
    <>
      <div className="print-only space-y-3">
        <div className="flex items-end justify-between border-b-2 border-slate-800 pb-2">
          <div>
            <p className="font-display text-xl font-bold text-slate-900">
              ClassPulse Public School
            </p>
            <p className="text-sm text-slate-600">
              Weekly timetable · {data.timetable.academicYear} · v{data.timetable.version}
            </p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold text-slate-900">{user?.fullName}</p>
            <p className="text-slate-600">
              {teachingSlots.length} teaching periods · {sectionCount} sections
            </p>
            <p className="text-[11px] text-slate-500">
              Printed {formatLongDate()} · effective {formatDate(data.timetable.effectiveFrom)}
            </p>
          </div>
        </div>
        <TimetableGrid slots={slots} mode="teacher" />
        <p className="text-[10px] text-slate-500">
          Free periods are available for preparation, duty, and fair substitution cover. Fixed
          Saturday specials are marked in the grid.
        </p>
      </div>

      <div className="space-y-6 print:hidden">
        <PageHeader
          eyebrow="My work · Phase 5"
          title="My timetable"
          description="Your published weekly grid. Free periods are kept open for preparation, duty, and fair substitution cover."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Published v{data.timetable.version}</Badge>
              <Badge variant="neutral">{data.timetable.academicYear}</Badge>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Printer className="h-3.5 w-3.5" />}
                onClick={() => window.print()}
              >
                Print
              </Button>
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
            value={`${teachingSlots.length}/${WEEKLY_SLOTS}`}
            hint={`${freePeriods} free periods for prep and cover`}
            icon={Clock3}
            tone="brand"
            badge={<Badge variant="success">On target</Badge>}
          />
          <StatCard
            label="Sections"
            value={sectionCount}
            hint="Classes you teach this week"
            icon={Users}
            tone="violet"
          />
          <StatCard
            label="Subjects"
            value={subjectCount}
            hint="Distinct subjects across the week"
            icon={BookOpenCheck}
            tone="mint"
          />
          <StatCard
            label="Today"
            value={todaySlots.length}
            hint={
              today?.dayOfWeek
                ? `${TIMETABLE_DAY_LABELS[today.dayOfWeek]} · ${todaySlots.length} periods`
                : "No school day"
            }
            icon={CalendarDays}
            tone="amber"
            badge={
              today?.dayOfWeek ? (
                <Badge variant="neutral">{TIMETABLE_DAY_SHORT_LABELS[today.dayOfWeek]}</Badge>
              ) : undefined
            }
          />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-brand-500" />
                Today’s schedule
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">{formatLongDate()}</p>
            </CardHeader>
            <CardContent>
              {todayQuery.isLoading ? (
                <Skeleton className="h-28 rounded-xl" />
              ) : todaySlots.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-white/10">
                  <Coffee className="mx-auto h-5 w-5 text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {today?.dayOfWeek ? "No classes scheduled today" : "No school day today"}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {today?.dayOfWeek
                      ? "Enjoy the free day — check the weekly grid for the rest of the week."
                      : "The school week runs Monday to Saturday."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {todaySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border px-3 py-2.5",
                        slot.isFixed
                          ? "border-amber-100 bg-amber-50/60 dark:border-amber-500/15 dark:bg-amber-500/[0.06]"
                          : "border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.02]",
                      )}
                    >
                      <span className="flex h-9 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        {TIMETABLE_PERIOD_LABELS[slot.periodNo]}
                      </span>
                      <span
                        className="h-8 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: slot.subjectColor }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {slotTitle(slot)}
                          {slot.isFixed ? (
                            <Badge variant="warning" className="ml-1.5 text-[9px]">
                              {TIMETABLE_SLOT_TYPE_LABELS[slot.slotType]}
                            </Badge>
                          ) : null}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {slot.className} {slot.sectionName} · {slot.sectionCode}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="block font-semibold text-slate-700 dark:text-slate-200">
                          {slot.room || "No room"}
                        </span>
                        <span className="block">{slot.subjectShortName}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Week at a glance</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Teaching periods per day. Saturday carries Yoga and activities.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {[1, 2, 3, 4, 5, 6].map((day) => {
                const load = dayLoads.get(day) ?? 0;
                return (
                  <div key={day}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {TIMETABLE_DAY_LABELS[day]}
                      </span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {load} period{load === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          day === 6 ? "bg-amber-400" : "bg-brand-500",
                        )}
                        style={{ width: `${(load / 7) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-white/5 dark:text-slate-400">
                Published{" "}
                {data.timetable.publishedAt ? formatDate(data.timetable.publishedAt) : "—"} ·
                effective {formatDate(data.timetable.effectiveFrom)}.
                {data.timetable.publishedByName
                  ? ` ${data.timetable.publishedByName} published this version.`
                  : ""}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarRange className="h-4 w-4 text-brand-500" />
                Weekly grid
              </CardTitle>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {teachingSlots.length} teaching periods across {sectionCount} sections. Locked cells
                are fixed Saturday specials.
              </p>
            </div>
            <Badge variant="brand" className="shrink-0">
              {data.timetable.academicYear}
            </Badge>
          </CardHeader>
          <div className="flex flex-wrap gap-1.5 px-5 pb-3 sm:px-6">
            {subjectLegend.map((subject) => (
              <span
                key={subject.name}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: subject.color }}
                />
                {subject.shortName}
              </span>
            ))}
          </div>
          <div className="p-3 sm:p-4">
            <TimetableGrid slots={slots} mode="teacher" />
          </div>
        </Card>
      </div>
    </>
  );
}
