import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CheckCircle2,
  Layers,
  Palette,
  Pencil,
  RefreshCw,
  Sparkles,
  Table2,
} from "lucide-react";
import {
  STAGES,
  STAGE_LABELS,
  type ClassLevelSummary,
  type CurriculumRuleSummary,
  type Stage,
  type SubjectSummary,
  type SubjectType,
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
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { adminApi } from "@/features/admin/api";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toastStore";

const typeLabels: Record<SubjectType, string> = {
  main: "Main subjects",
  extra: "Activity subjects",
  special: "Saturday specials",
};

const typeDescriptions: Record<SubjectType, string> = {
  main: "Five core subjects. Each class receives 37 periods across them every week.",
  extra: "Game, Moral Classes, Computer, and Library — two periods each per section.",
  special: "Fixed Saturday slots: Yoga/PT in P1 and Extra Curriculum Activity in P7–P8.",
};

interface SubjectFormState {
  name: string;
  shortName: string;
  color: string;
  active: boolean;
  applicableStages: Stage[];
}

export function SubjectsPage() {
  const queryClient = useQueryClient();
  const [subjectTarget, setSubjectTarget] = useState<SubjectSummary | null>(null);
  const [subjectForm, setSubjectForm] = useState<SubjectFormState>({
    name: "",
    shortName: "",
    color: "#6366f1",
    active: true,
    applicableStages: [...STAGES],
  });
  const [quotaTarget, setQuotaTarget] = useState<ClassLevelSummary | null>(null);
  const [quotaValues, setQuotaValues] = useState<Record<string, number>>({});
  const [quotaFlags, setQuotaFlags] = useState<Record<string, boolean>>({});

  const catalogQuery = useQuery({
    queryKey: ["admin", "catalog"],
    queryFn: () => adminApi.catalog(),
  });

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminApi.overview(),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  const subjectMutation = useMutation({
    mutationFn: () =>
      adminApi.updateSubject(subjectTarget?.id ?? "", {
        name: subjectForm.name,
        shortName: subjectForm.shortName,
        color: subjectForm.color,
        active: subjectForm.active,
        applicableStages: subjectForm.applicableStages,
      }),
    onSuccess: (subject) => {
      toast.success("Subject saved", `${subject.name} was updated.`);
      invalidate();
      setSubjectTarget(null);
    },
    onError: (error) => toast.error("Could not save the subject", errorMessage(error)),
  });

  const quotaMutation = useMutation({
    mutationFn: async () => {
      if (!quotaTarget) return;
      const rules =
        catalogQuery.data?.curriculumRules.filter((rule) => rule.classLevelId === quotaTarget.id) ??
        [];
      const changed = rules.filter(
        (rule) =>
          (quotaValues[rule.id] ?? rule.weeklyPeriods) !== rule.weeklyPeriods ||
          (quotaFlags[rule.id] ?? rule.firstPeriodEligible) !== rule.firstPeriodEligible,
      );
      await Promise.all(
        changed.map((rule) =>
          adminApi.updateCurriculumRule(rule.id, {
            weeklyPeriods: quotaValues[rule.id] ?? rule.weeklyPeriods,
            firstPeriodEligible: quotaFlags[rule.id] ?? rule.firstPeriodEligible,
          }),
        ),
      );
    },
    onSuccess: () => {
      toast.success("Weekly quotas saved", "The 48-period plan was updated for this class level.");
      invalidate();
      setQuotaTarget(null);
    },
    onError: (error) => toast.error("Could not save the quotas", errorMessage(error)),
  });

  const subjects = catalogQuery.data?.subjects ?? [];
  const levels = catalogQuery.data?.classLevels ?? [];
  const rules = catalogQuery.data?.curriculumRules ?? [];

  const grouped = useMemo(() => {
    const map: Record<SubjectType, SubjectSummary[]> = { main: [], extra: [], special: [] };
    for (const subject of subjects) map[subject.type].push(subject);
    return map;
  }, [subjects]);

  const orderedSubjects = useMemo(
    () => [...grouped.main, ...grouped.extra, ...grouped.special],
    [grouped],
  );

  const rulesByClass = useMemo(() => {
    const map = new Map<string, Map<string, CurriculumRuleSummary>>();
    for (const rule of rules) {
      const existing = map.get(rule.classLevelId) ?? new Map();
      existing.set(rule.subjectId, rule);
      map.set(rule.classLevelId, existing);
    }
    return map;
  }, [rules]);

  const teacherCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of overviewQuery.data?.bySubject ?? []) {
      map.set(item.subjectId, item.teacherCount);
    }
    return map;
  }, [overviewQuery.data]);

  const openSubject = (subject: SubjectSummary) => {
    setSubjectTarget(subject);
    setSubjectForm({
      name: subject.name,
      shortName: subject.shortName,
      color: subject.color,
      active: subject.active,
      applicableStages: subject.applicableStages,
    });
  };

  const openQuota = (level: ClassLevelSummary) => {
    setQuotaTarget(level);
    const classRules = rules.filter((rule) => rule.classLevelId === level.id);
    setQuotaValues(Object.fromEntries(classRules.map((rule) => [rule.id, rule.weeklyPeriods])));
    setQuotaFlags(
      Object.fromEntries(classRules.map((rule) => [rule.id, rule.firstPeriodEligible])),
    );
  };

  const quotaRules = quotaTarget
    ? rules.filter((rule) => rule.classLevelId === quotaTarget.id)
    : [];
  const quotaTotal = quotaRules.reduce(
    (total, rule) => total + (quotaValues[rule.id] ?? rule.weeklyPeriods),
    0,
  );
  const mainTotal = quotaRules
    .filter((rule) => rule.subjectType === "main")
    .reduce((total, rule) => total + (quotaValues[rule.id] ?? rule.weeklyPeriods), 0);
  const extraTotal = quotaRules
    .filter((rule) => rule.subjectType === "extra")
    .reduce((total, rule) => total + (quotaValues[rule.id] ?? rule.weeklyPeriods), 0);
  const specialTotal = quotaRules
    .filter((rule) => rule.subjectType === "special")
    .reduce((total, rule) => total + (quotaValues[rule.id] ?? rule.weeklyPeriods), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master data · Phase 2"
        title="Subjects & curriculum"
        description="The 5 main subjects, 4 activity subjects, and 2 Saturday specials — with the exact weekly quota plan for all 13 class levels."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void catalogQuery.refetch()}
            loading={catalogQuery.isFetching}
          >
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {subjects.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Subjects in the catalogue</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {rules.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Weekly quota rules</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">48</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Periods per section / week</p>
          </div>
        </Card>
      </div>

      {catalogQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : catalogQuery.isError ? (
        <EmptyState
          icon={RefreshCw}
          title="Could not load the subject catalogue"
          description={errorMessage(catalogQuery.error)}
          action={<Button onClick={() => void catalogQuery.refetch()}>Try again</Button>}
        />
      ) : (
        <>
          {(["main", "extra", "special"] as SubjectType[]).map((type) => (
            <section key={type} className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {typeLabels[type]}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {typeDescriptions[type]}
                  </p>
                </div>
                <Badge variant={type === "main" ? "brand" : type === "extra" ? "mint" : "warning"}>
                  {grouped[type].length} subjects
                </Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {grouped[type].map((subject) => (
                  <Card key={subject.id} className="group p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                        style={{ backgroundColor: subject.color }}
                      >
                        <BookOpen className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">
                            {subject.name}
                          </p>
                          {!subject.active ? <Badge variant="danger">Off</Badge> : null}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {subject.code} · {subject.shortName}
                        </p>
                        {type === "main" ? (
                          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              {teacherCounts.get(subject.id) ?? 0}
                            </span>{" "}
                            active teachers
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-1">
                          {subject.applicableStages.map((stage) => (
                            <span
                              key={stage}
                              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-white/10 dark:text-slate-400"
                            >
                              {STAGE_LABELS[stage]}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSubject(subject)}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-white/10 dark:hover:text-brand-300"
                        title={`Edit ${subject.name}`}
                        aria-label={`Edit ${subject.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}

          <Card className="overflow-hidden">
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Table2 className="h-4 w-4 text-brand-500" />
                  Weekly quota matrix
                </CardTitle>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Every row must total 48 periods. Click a class row to adjust its quotas.
                </p>
              </div>
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" />
                Validated
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.03]">
                      <th className="sticky left-0 z-10 bg-slate-50/95 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 backdrop-blur dark:bg-ink-900/95 dark:text-slate-400">
                        Class
                      </th>
                      {orderedSubjects.map((subject) => (
                        <th
                          key={subject.id}
                          className="px-2 py-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                          title={subject.name}
                        >
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: subject.color }}
                            />
                            {subject.shortName}
                          </span>
                        </th>
                      ))}
                      <th className="px-3 py-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Total
                      </th>
                      <th className="px-3 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {levels.map((level) => {
                      const classRules = rulesByClass.get(level.id);
                      const total = orderedSubjects.reduce(
                        (sum, subject) => sum + (classRules?.get(subject.id)?.weeklyPeriods ?? 0),
                        0,
                      );
                      return (
                        <tr
                          key={level.id}
                          className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                        >
                          <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-semibold text-slate-800 dark:bg-ink-900 dark:text-slate-100">
                            {level.name}
                          </td>
                          {orderedSubjects.map((subject) => {
                            const rule = classRules?.get(subject.id);
                            return (
                              <td key={subject.id} className="px-2 py-2.5 text-center">
                                {rule ? (
                                  <span
                                    className={cn(
                                      "inline-flex h-7 min-w-8 items-center justify-center rounded-lg px-1.5 text-xs font-semibold",
                                      subject.type === "main"
                                        ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200"
                                        : subject.type === "extra"
                                          ? "bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-200"
                                          : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-200",
                                    )}
                                  >
                                    {rule.weeklyPeriods}
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={cn(
                                "inline-flex h-7 min-w-9 items-center justify-center rounded-lg px-1.5 text-xs font-bold",
                                total === 48
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                                  : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
                              )}
                            >
                              {total}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openQuota(level)}
                              className="h-8 px-2 text-xs"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Quotas
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog
        open={Boolean(subjectTarget)}
        onOpenChange={(open) => {
          if (!open) setSubjectTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {subjectTarget?.name}</DialogTitle>
            <DialogDescription>
              The subject code is stable. Name, short label, colour, stages, and availability are
              editable.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Subject name"
                value={subjectForm.name}
                onChange={(event) =>
                  setSubjectForm((current) => ({ ...current, name: event.target.value }))
                }
              />
              <Input
                label="Short label"
                value={subjectForm.shortName}
                onChange={(event) =>
                  setSubjectForm((current) => ({ ...current, shortName: event.target.value }))
                }
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="subject-color"
                  className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  Colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="subject-color"
                    type="color"
                    value={subjectForm.color}
                    onChange={(event) =>
                      setSubjectForm((current) => ({ ...current, color: event.target.value }))
                    }
                    className="h-11 w-14 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-white/15 dark:bg-white/5"
                  />
                  <span className="font-mono text-xs text-slate-500">{subjectForm.color}</span>
                </div>
              </div>
              <div className="flex items-end">
                <label className="flex cursor-pointer items-center gap-2 pb-3 text-sm text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={subjectForm.active}
                    onChange={(event) =>
                      setSubjectForm((current) => ({ ...current, active: event.target.checked }))
                    }
                    className="h-4 w-4 accent-brand-600"
                  />
                  Subject is active
                </label>
              </div>
            </div>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                <Palette className="h-3.5 w-3.5" />
                Applicable stages
              </p>
              <div className="flex flex-wrap gap-2">
                {STAGES.map((stage) => {
                  const checked = subjectForm.applicableStages.includes(stage);
                  return (
                    <label
                      key={stage}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition",
                        checked
                          ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200"
                          : "border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) =>
                          setSubjectForm((current) => ({
                            ...current,
                            applicableStages: event.target.checked
                              ? [...current.applicableStages, stage]
                              : current.applicableStages.filter((item) => item !== stage),
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      {STAGE_LABELS[stage]}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubjectTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={subjectMutation.isPending}
              disabled={subjectForm.applicableStages.length === 0}
              onClick={() => subjectMutation.mutate()}
            >
              Save subject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(quotaTarget)}
        onOpenChange={(open) => {
          if (!open) setQuotaTarget(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Weekly quotas · {quotaTarget?.name}</DialogTitle>
            <DialogDescription>
              Adjust the 48-period week. Main subjects must total 37, activity subjects 8, and
              Saturday specials 3.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "Main", value: mainTotal, target: 37 },
              { label: "Activity", value: extraTotal, target: 8 },
              { label: "Specials", value: specialTotal, target: 3 },
              { label: "Total", value: quotaTotal, target: 48 },
            ].map((item) => (
              <div
                key={item.label}
                className={cn(
                  "rounded-xl p-3 text-center",
                  item.value === item.target
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
                )}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                  {item.label}
                </p>
                <p className="mt-1 font-display text-xl font-bold">
                  {item.value}
                  <span className="text-xs font-medium opacity-60">/{item.target}</span>
                </p>
              </div>
            ))}
          </div>

          <div className="max-h-[46vh] space-y-2 overflow-y-auto pr-1">
            {quotaRules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: rule.subjectColor }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                    {rule.subjectName}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    {rule.subjectType}
                  </p>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={quotaFlags[rule.id] ?? rule.firstPeriodEligible}
                    onChange={(event) =>
                      setQuotaFlags((current) => ({
                        ...current,
                        [rule.id]: event.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  P1
                </label>
                <input
                  type="number"
                  min={0}
                  max={48}
                  value={quotaValues[rule.id] ?? rule.weeklyPeriods}
                  onChange={(event) =>
                    setQuotaValues((current) => ({
                      ...current,
                      [rule.id]: Math.max(0, Math.min(48, Number(event.target.value) || 0)),
                    }))
                  }
                  className="h-9 w-16 rounded-lg border border-slate-200 bg-white text-center text-sm font-semibold outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-white/15 dark:bg-white/5 dark:text-white"
                  aria-label={`${rule.subjectName} weekly periods`}
                />
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setQuotaTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={quotaMutation.isPending}
              disabled={quotaTotal !== 48}
              onClick={() => quotaMutation.mutate()}
            >
              Save quotas
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
