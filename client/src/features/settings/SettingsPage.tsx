import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Info,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Settings2,
  Shuffle,
  TriangleAlert,
} from "lucide-react";
import {
  FAIRNESS_WEIGHT_KEYS,
  FAIRNESS_WEIGHT_LABELS,
  SCHOOL_DAY,
  buildPeriodTimes,
  parseTimeToMinutes,
  type FairnessWeightKey,
  type SchoolSettingsData,
  type SchoolSettingsUpdateInput,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { settingsApi } from "@/features/settings/api";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { toast } from "@/stores/toastStore";

const DAY_LABELS: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

function numberValue(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function cloneSettings(settings: SchoolSettingsData): SchoolSettingsData {
  return {
    ...settings,
    workingDays: [...settings.workingDays],
    periods: settings.periods.map((period) => ({ ...period })),
    lunch: { ...settings.lunch },
    fairnessWeights: { ...settings.fairnessWeights },
    saturday: { ...settings.saturday, activityPeriods: [...settings.saturday.activityPeriods] },
    notificationToggles: { ...settings.notificationToggles },
    periodTimes: { ...settings.periodTimes },
  };
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => settingsApi.get(),
  });
  const [draft, setDraft] = useState<SchoolSettingsData | null>(null);

  useEffect(() => {
    if (query.data) setDraft(cloneSettings(query.data));
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: (input: SchoolSettingsUpdateInput) => settingsApi.update(input),
    onSuccess: (result) => {
      setDraft(cloneSettings(result.settings));
      queryClient.setQueryData(["admin", "settings"], result.settings);
      toast.success(
        result.regenerationRequired ? "Settings saved — timetable regen needed" : "Settings saved",
        result.message,
      );
    },
    onError: (error) => {
      toast.error("Could not save settings", errorMessage(error));
    },
  });

  const derived = useMemo(() => {
    if (!draft) return null;
    const dayStart = parseTimeToMinutes(draft.dayStart);
    const dayEnd = parseTimeToMinutes(draft.dayEnd);
    const campusMinutes = dayEnd - dayStart;
    const requiredDuty = campusMinutes - draft.officialBreakMinutes;
    const periodMinutes = draft.periods.reduce(
      (total, period) => total + period.durationMinutes,
      0,
    );
    const weightTotal = Object.values(draft.fairnessWeights).reduce(
      (total, weight) => total + weight,
      0,
    );
    const periodTimes = buildPeriodTimes(draft.firstPeriodStart, draft.periods, draft.lunch);
    const lastPeriod = periodTimes[draft.periods.length];
    return {
      campusMinutes,
      requiredDuty,
      periodMinutes,
      weightTotal,
      periodTimes,
      lastPeriodEnd: lastPeriod?.end ?? "—",
      windowValid: campusMinutes > 0,
      periodTotalValid: periodMinutes === SCHOOL_DAY.instructionMinutes,
      weightsValid: weightTotal === 100,
      lastPeriodValid: Boolean(lastPeriod) && parseTimeToMinutes(lastPeriod.end) <= dayEnd,
    };
  }, [draft]);

  if (query.isLoading || !draft || !derived) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="System · Phase 7"
          title="School settings"
          description="Loading the school policy…"
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="System · Phase 7" title="School settings" />
        <EmptyState
          icon={RefreshCw}
          title="Could not load school settings"
          description={errorMessage(query.error)}
          action={<Button onClick={() => void query.refetch()}>Try again</Button>}
        />
      </div>
    );
  }

  const update = <K extends keyof SchoolSettingsData>(key: K, value: SchoolSettingsData[K]) => {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  };

  const updatePeriod = (periodNo: number, durationMinutes: number) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            periods: current.periods.map((period) =>
              period.periodNo === periodNo ? { ...period, durationMinutes } : period,
            ),
          }
        : current,
    );
  };

  const updateWeight = (key: FairnessWeightKey, value: number) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            fairnessWeights: { ...current.fairnessWeights, [key]: value },
          }
        : current,
    );
  };

  const updateToggle = (
    key: keyof SchoolSettingsData["notificationToggles"],
    value: boolean,
  ) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            notificationToggles: { ...current.notificationToggles, [key]: value },
          }
        : current,
    );
  };

  const toggleWorkingDay = (day: number) => {
    setDraft((current) => {
      if (!current) return current;
      const has = current.workingDays.includes(day);
      const workingDays = has
        ? current.workingDays.filter((value) => value !== day)
        : [...current.workingDays, day].sort((a, b) => a - b);
      return { ...current, workingDays };
    });
  };

  const toggleActivityPeriod = (periodNo: number) => {
    setDraft((current) => {
      if (!current) return current;
      const has = current.saturday.activityPeriods.includes(periodNo);
      const activityPeriods = has
        ? current.saturday.activityPeriods.filter((value) => value !== periodNo)
        : [...current.saturday.activityPeriods, periodNo].sort((a, b) => a - b);
      return { ...current, saturday: { ...current.saturday, activityPeriods } };
    });
  };

  const balanceWeights = () => {
    setDraft((current) => {
      if (!current) return current;
      const total = Object.values(current.fairnessWeights).reduce(
        (sum, weight) => sum + weight,
        0,
      );
      const keys = FAIRNESS_WEIGHT_KEYS;
      const next = { ...current.fairnessWeights };
      let remaining = 100 - total;
      if (remaining === 0) return current;
      // Spread the remainder across the largest weights without going negative.
      const sorted = [...keys].sort((a, b) => next[b] - next[a]);
      for (const key of sorted) {
        if (remaining === 0) break;
        if (remaining > 0) {
          next[key] += remaining;
          remaining = 0;
        } else {
          const reduction = Math.min(next[key], -remaining);
          next[key] -= reduction;
          remaining += reduction;
        }
      }
      return { ...current, fairnessWeights: next };
    });
  };

  const save = () => {
    if (!derived.windowValid) {
      toast.error("Check the campus day", "The campus day must end after it starts.");
      return;
    }
    if (!derived.periodTotalValid) {
      toast.error(
        "Check the period timeline",
        `Period durations must total ${SCHOOL_DAY.instructionMinutes} minutes (currently ${derived.periodMinutes}).`,
      );
      return;
    }
    if (!derived.weightsValid) {
      toast.error("Check fairness weights", "Fairness weights must sum to 100%.");
      return;
    }
    if (!derived.lastPeriodValid) {
      toast.error("Check the bell schedule", "The last period must finish before the campus day ends.");
      return;
    }

    const input: SchoolSettingsUpdateInput = {
      schoolName: draft.schoolName,
      academicYear: draft.academicYear,
      timezone: draft.timezone,
      workingDays: draft.workingDays,
      dayStart: draft.dayStart,
      dayEnd: draft.dayEnd,
      campusMinutesPerDay: derived.campusMinutes,
      officialBreakMinutes: draft.officialBreakMinutes,
      assemblyMinutes: draft.assemblyMinutes,
      firstPeriodStart: draft.firstPeriodStart,
      periods: draft.periods,
      lunch: draft.lunch,
      attendanceCutoff: draft.attendanceCutoff,
      requiredDutyMinutes: derived.requiredDuty,
      maxPeriodsPerDay: draft.maxPeriodsPerDay,
      maxPeriodsPerWeek: draft.maxPeriodsPerWeek,
      allowOverloadForSubstitution: draft.allowOverloadForSubstitution,
      allowGeneralCover: draft.allowGeneralCover,
      fairnessWeights: draft.fairnessWeights,
      extraSubjectsPerWeek: draft.extraSubjectsPerWeek,
      mainSubjectsStartDay: draft.mainSubjectsStartDay,
      saturday: draft.saturday,
      autoCloseAttendance: draft.autoCloseAttendance,
      notificationToggles: draft.notificationToggles,
    };
    mutation.mutate(input);
  };

  const conflict =
    mutation.error instanceof ApiError && mutation.error.code === "TIMETABLE_REGEN_REQUIRED";

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        eyebrow="System · Phase 7"
        title="School settings"
        description="One audited source of truth for the campus day, bell schedule, duty target, substitution fairness, and in-app notifications."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {draft.publishedTimetableVersion ? (
              <Badge variant="warning">Timetable v{draft.publishedTimetableVersion} active</Badge>
            ) : (
              <Badge variant="neutral">No published timetable</Badge>
            )}
            <Badge variant="outline">
              Updated {draft.updatedByName ?? "by seed"} · {formatDateTime(draft.updatedAt)}
            </Badge>
          </div>
        }
      />

      {conflict ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Generate a new timetable draft first</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              {mutation.error instanceof Error ? mutation.error.message : ""}
            </p>
          </div>
        </div>
      ) : null}

      <Tabs defaultValue="general">
        <TabsList className="no-scrollbar max-w-full overflow-x-auto">
          <TabsTrigger value="general">
            <Settings2 className="mr-1.5 h-3.5 w-3.5" /> General
          </TabsTrigger>
          <TabsTrigger value="timetable">
            <CalendarClock className="mr-1.5 h-3.5 w-3.5" /> Day & periods
          </TabsTrigger>
          <TabsTrigger value="fairness">
            <Scale className="mr-1.5 h-3.5 w-3.5" /> Fairness
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <BellRing className="mr-1.5 h-3.5 w-3.5" /> Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-brand-500" />
                  School profile
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Shown across dashboards, exports, and printed timetable sheets.
                </p>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="School name"
                  value={draft.schoolName}
                  onChange={(event) => update("schoolName", event.target.value)}
                />
                <Input
                  label="Academic year"
                  value={draft.academicYear}
                  placeholder="2026-27"
                  onChange={(event) => update("academicYear", event.target.value)}
                />
                <Input
                  label="Timezone"
                  value={draft.timezone}
                  hint="IANA timezone used for attendance and notices."
                  onChange={(event) => update("timezone", event.target.value)}
                />
                <div>
                  <p className="mb-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Working days
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 3, 4, 5, 6].map((day) => {
                      const selected = draft.workingDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleWorkingDay(day)}
                          aria-pressed={selected}
                          className={cn(
                            "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                            selected
                              ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/40 dark:bg-brand-500/10 dark:text-brand-200"
                              : "border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400",
                          )}
                        >
                          {DAY_LABELS[day]?.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Saturday must stay a working day for the Yoga and activity schedule.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Operational targets</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Required duty (minutes)"
                  type="number"
                  value={derived.requiredDuty}
                  readOnly
                  hint="Campus day minus official breaks. Derived automatically."
                />
                <Input
                  label="Max periods / week"
                  type="number"
                  min={1}
                  max={60}
                  value={draft.maxPeriodsPerWeek}
                  onChange={(event) =>
                    update("maxPeriodsPerWeek", numberValue(event.target.value, 36))
                  }
                />
                <Input
                  label="Extra-subject periods / week"
                  type="number"
                  min={0}
                  max={12}
                  value={draft.extraSubjectsPerWeek}
                  onChange={(event) =>
                    update("extraSubjectsPerWeek", numberValue(event.target.value, 2))
                  }
                />
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
                  <input
                    type="checkbox"
                    checked={draft.mainSubjectsStartDay}
                    onChange={(event) => update("mainSubjectsStartDay", event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  <span>
                    <span className="block font-semibold text-slate-800 dark:text-slate-100">
                      Main subjects start the day
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Schedule Math, Science, English, Hindi, and Social Science in earlier periods.
                    </span>
                  </span>
                </label>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Saturday specials</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fixed periods on the last working day. Activity periods cannot overlap Yoga.
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Yoga period"
                value={draft.saturday.yogaPeriod}
                onChange={(event) => {
                  const yogaPeriod = Number(event.target.value);
                  const activityPeriods = draft.saturday.activityPeriods.filter(
                    (periodNo) => periodNo !== yogaPeriod,
                  );
                  update("saturday", {
                    yogaPeriod,
                    activityPeriods:
                      activityPeriods.length > 0
                        ? activityPeriods
                        : [
                            draft.periods.find((period) => period.periodNo !== yogaPeriod)
                              ?.periodNo ?? yogaPeriod,
                          ],
                  });
                }}
              >
                {draft.periods.map((period) => (
                  <option key={period.periodNo} value={period.periodNo}>
                    Period {period.periodNo}
                  </option>
                ))}
              </Select>
              <div>
                <p className="mb-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Activity periods
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {draft.periods.map((period) => {
                    const selected = draft.saturday.activityPeriods.includes(period.periodNo);
                    const isYoga = draft.saturday.yogaPeriod === period.periodNo;
                    return (
                      <button
                        key={period.periodNo}
                        type="button"
                        disabled={isYoga}
                        onClick={() => toggleActivityPeriod(period.periodNo)}
                        aria-pressed={selected}
                        className={cn(
                          "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                          selected
                            ? "border-violet-500 bg-violet-50 text-violet-700 dark:border-violet-400/40 dark:bg-violet-500/10 dark:text-violet-200"
                            : "border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400",
                        )}
                      >
                        P{period.periodNo}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timetable" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock3 className="h-4 w-4 text-brand-500" />
                  Campus day
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  The 8-hour window contains assembly, eight periods, and the lunch break.
                </p>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Day starts"
                  type="time"
                  value={draft.dayStart}
                  onChange={(event) => update("dayStart", event.target.value)}
                />
                <Input
                  label="Day ends"
                  type="time"
                  value={draft.dayEnd}
                  onChange={(event) => update("dayEnd", event.target.value)}
                  error={
                    derived.windowValid
                      ? undefined
                      : "The campus day must end after it starts."
                  }
                />
                <Input
                  label="First period starts"
                  type="time"
                  value={draft.firstPeriodStart}
                  onChange={(event) => update("firstPeriodStart", event.target.value)}
                />
                <Input
                  label="Attendance cutoff"
                  type="time"
                  value={draft.attendanceCutoff}
                  onChange={(event) => update("attendanceCutoff", event.target.value)}
                />
                <Input
                  label="Official break (minutes)"
                  type="number"
                  min={0}
                  max={600}
                  value={draft.officialBreakMinutes}
                  onChange={(event) =>
                    update("officialBreakMinutes", numberValue(event.target.value, 0))
                  }
                  hint="Excluded from duty minutes."
                />
                <Input
                  label="Assembly (minutes)"
                  type="number"
                  min={0}
                  max={120}
                  value={draft.assemblyMinutes}
                  onChange={(event) =>
                    update("assemblyMinutes", numberValue(event.target.value, 10))
                  }
                />
                <Input
                  label="Lunch after period"
                  type="number"
                  min={1}
                  max={12}
                  value={draft.lunch.afterPeriod}
                  onChange={(event) =>
                    update("lunch", {
                      ...draft.lunch,
                      afterPeriod: numberValue(event.target.value, 4),
                    })
                  }
                />
                <Input
                  label="Lunch duration (minutes)"
                  type="number"
                  min={0}
                  max={180}
                  value={draft.lunch.durationMinutes}
                  onChange={(event) =>
                    update("lunch", {
                      ...draft.lunch,
                      durationMinutes: numberValue(event.target.value, 30),
                    })
                  }
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Day totals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/5">
                  <span className="text-slate-600 dark:text-slate-300">Campus window</span>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {Math.floor(derived.campusMinutes / 60)}h {derived.campusMinutes % 60}m
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/5">
                  <span className="text-slate-600 dark:text-slate-300">Instruction time</span>
                  <span
                    className={cn(
                      "font-semibold tabular-nums",
                      derived.periodTotalValid
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400",
                    )}
                  >
                    {derived.periodMinutes}/{SCHOOL_DAY.instructionMinutes}m
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/5">
                  <span className="text-slate-600 dark:text-slate-300">Last period ends</span>
                  <span
                    className={cn(
                      "font-semibold tabular-nums",
                      derived.lastPeriodValid
                        ? "text-slate-900 dark:text-white"
                        : "text-rose-600 dark:text-rose-400",
                    )}
                  >
                    {derived.lastPeriodEnd}
                  </span>
                </div>
                {!derived.periodTotalValid ? (
                  <p className="flex gap-2 rounded-xl bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                    <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Period durations must total {SCHOOL_DAY.instructionMinutes} minutes before you
                    can save.
                  </p>
                ) : null}
                {draft.publishedTimetableVersion ? (
                  <p className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Changing periods or working days with published v
                    {draft.publishedTimetableVersion} requires generating a new timetable draft
                    first.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Period timeline</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Durations are editable. Start and end times are derived from the first period and
                lunch break.
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {draft.periods.map((period) => {
                  const time = derived.periodTimes[period.periodNo];
                  return (
                    <div
                      key={period.periodNo}
                      className="rounded-xl border border-slate-200 p-3 dark:border-white/10"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Period {period.periodNo}
                        </span>
                        <span className="text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                          {time ? `${time.start}–${time.end}` : "—"}
                        </span>
                      </div>
                      <Input
                        type="number"
                        min={5}
                        max={180}
                        value={period.durationMinutes}
                        onChange={(event) =>
                          updatePeriod(
                            period.periodNo,
                            numberValue(event.target.value, period.durationMinutes),
                          )
                        }
                        className="mt-2 h-9 text-xs"
                        aria-label={`Period ${period.periodNo} duration in minutes`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Lunch after P{draft.lunch.afterPeriod} · {draft.lunch.durationMinutes} minutes
                </span>
                <span>Assembly · {draft.assemblyMinutes} minutes before the first period</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shuffle className="h-4 w-4 text-brand-500" />
                Substitution policy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
                <input
                  type="checkbox"
                  checked={draft.allowOverloadForSubstitution}
                  onChange={(event) =>
                    update("allowOverloadForSubstitution", event.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                <span>
                  <span className="block font-semibold text-slate-800 dark:text-slate-100">
                    Allow overload when ranking candidates
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Off by default. Admins can still override a specific period manually.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
                <input
                  type="checkbox"
                  checked={draft.allowGeneralCover}
                  onChange={(event) => update("allowGeneralCover", event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                <span>
                  <span className="block font-semibold text-slate-800 dark:text-slate-100">
                    Allow any free teacher as general cover
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Subject match stays a preference, never a hard filter.
                  </span>
                </span>
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Max periods / day"
                  type="number"
                  min={1}
                  max={12}
                  value={draft.maxPeriodsPerDay}
                  onChange={(event) =>
                    update("maxPeriodsPerDay", numberValue(event.target.value, 7))
                  }
                />
                <Input
                  label="Auto-close attendance"
                  readOnly
                  value={draft.autoCloseAttendance ? "On" : "Off"}
                  hint="Toggle in Notifications to auto-mark unmarked teachers absent after the day."
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fairness" className="space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Fairness weights</CardTitle>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Weights feed the candidate score. They must total 100%.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={derived.weightsValid ? "success" : "danger"}>
                  {derived.weightTotal}% total
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Scale className="h-3.5 w-3.5" />}
                  onClick={balanceWeights}
                  disabled={derived.weightsValid}
                >
                  Balance to 100
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {FAIRNESS_WEIGHT_KEYS.map((key) => (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {FAIRNESS_WEIGHT_LABELS[key]}
                    </span>
                    <span className="w-12 rounded-md bg-slate-100 px-1.5 py-0.5 text-center font-bold tabular-nums text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {draft.fairnessWeights[key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={draft.fairnessWeights[key]}
                    onChange={(event) => updateWeight(key, Number(event.target.value))}
                    aria-label={`${FAIRNESS_WEIGHT_LABELS[key]} weight`}
                    className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-600 dark:bg-white/10"
                  />
                </div>
              ))}
              <div className="rounded-xl bg-slate-50 px-4 py-3 text-[11px] leading-relaxed text-slate-500 dark:bg-white/5 dark:text-slate-400">
                Candidate ranking adds a hard-eligibility check before scoring. Teachers who are
                absent, on leave, already teaching, or at their weekly cap are excluded unless an
                admin explicitly allows overload.
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-brand-500" />
                In-app notification categories
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Turning a category off stops new in-app notices for everyone. Account notices always
                send.
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              {(
                [
                  ["substitutions", "Substitutions", "Cover assigned, accepted, declined, and needed."],
                  ["leaves", "Leave requests", "New requests and admin decisions."],
                  ["attendance", "Attendance", "Short-duty warnings and attendance updates."],
                  ["timetables", "Timetables", "New published timetable versions."],
                ] as const
              ).map(([key, title, description]) => (
                <label
                  key={key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-white/10"
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {title}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {description}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.notificationToggles[key]}
                    onChange={(event) => updateToggle(key, event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                  />
                </label>
              ))}
              <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-white/10">
                <span>
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Auto-close attendance
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    The daily background job marks unmarked teachers absent after the campus day.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={draft.autoCloseAttendance}
                  onChange={(event) => update("autoCloseAttendance", event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                />
              </label>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-ink-950/90 lg:left-72">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {derived.weightsValid && derived.periodTotalValid && derived.lastPeriodValid ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Everything checks out.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <TriangleAlert className="h-3.5 w-3.5" /> Fix the highlighted values before saving.
              </span>
            )}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => query.data && setDraft(cloneSettings(query.data))}
            >
              Reset
            </Button>
            <Button
              size="sm"
              leftIcon={<Save className="h-3.5 w-3.5" />}
              onClick={save}
              loading={mutation.isPending}
              disabled={
                !derived.windowValid ||
                !derived.periodTotalValid ||
                !derived.weightsValid ||
                !derived.lastPeriodValid
              }
            >
              Save settings
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
