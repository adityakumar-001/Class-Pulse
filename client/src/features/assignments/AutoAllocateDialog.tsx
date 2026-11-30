import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  ASSIGNMENT_SCOPES,
  ASSIGNMENT_SCOPE_LABELS,
  type AssignmentCoverage,
  type AssignmentScope,
  type AssignmentStrategy,
  type AutoAllocateAssignmentResult,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { assignmentsApi } from "@/features/assignments/api";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toastStore";

interface AutoAllocateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coverage: AssignmentCoverage;
  assignmentCount: number;
}

export function AutoAllocateDialog({
  open,
  onOpenChange,
  coverage,
  assignmentCount,
}: AutoAllocateDialogProps) {
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<AssignmentScope>("all");
  const [strategy, setStrategy] = useState<AssignmentStrategy>("fill_gaps");
  const [preview, setPreview] = useState<AutoAllocateAssignmentResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setScope("all");
    setStrategy(assignmentCount > 0 ? "fill_gaps" : "replace");
    setPreview(null);
  }, [open, assignmentCount]);

  const previewMutation = useMutation({
    mutationFn: () =>
      assignmentsApi.autoAllocate({ scope, strategy, apply: false }),
    onSuccess: (result) => setPreview(result),
    onError: (error) => toast.error("Could not build the preview", errorMessage(error)),
  });

  const applyMutation = useMutation({
    mutationFn: () => assignmentsApi.autoAllocate({ scope, strategy, apply: true }),
    onSuccess: (result) => {
      toast.success(
        "Assignments applied",
        `${result.counts.created} created, ${result.counts.updated} updated, ${result.counts.unchanged} unchanged.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      onOpenChange(false);
    },
    onError: (error) => toast.error("Could not apply the allocation", errorMessage(error)),
  });

  const changed = useMemo(
    () => preview?.assignments.filter((item) => item.action !== "unchanged") ?? [],
    [preview],
  );
  const changeCount = preview ? preview.counts.created + preview.counts.updated : 0;

  const updateScope = (value: string) => {
    setScope(value as AssignmentScope);
    setPreview(null);
  };

  const updateStrategy = (value: AssignmentStrategy) => {
    setStrategy(value);
    setPreview(null);
  };

  const pending = previewMutation.isPending || applyMutation.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!applyMutation.isPending) onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-500" />
            Auto-allocate assignments
          </DialogTitle>
          <DialogDescription>
            A deterministic dry run balances weekly load, respects subject eligibility, avoids
            section conflicts, and never crosses the 36-period (6 classes/day) cap. Review before applying.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Scope
            </p>
            <Tabs value={scope} onValueChange={updateScope}>
              <TabsList className="w-full">
                {ASSIGNMENT_SCOPES.map((item) => (
                  <TabsTrigger key={item} value={item} className="flex-1 text-xs">
                    {item === "main" ? "Main" : item === "extra" ? "Activity" : "All"}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {ASSIGNMENT_SCOPE_LABELS[scope]}
            </p>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Strategy
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(["replace", "fill_gaps"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => updateStrategy(option)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all",
                    strategy === option
                      ? "border-brand-400 bg-brand-50 text-brand-700 ring-2 ring-brand-500/15 dark:border-brand-500/50 dark:bg-brand-500/10 dark:text-brand-200"
                      : "border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-slate-300",
                  )}
                >
                  {option === "replace" ? "Rebalance all" : "Fill gaps only"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {strategy === "replace" ? (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Rebalancing replaces manual overrides inside the selected scope. Choose “Fill gaps
            only” to keep existing assignments.
          </p>
        ) : null}

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Current coverage
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                {coverage.covered}/{coverage.required} pairs
                <span className="ml-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
                  {coverage.coverageRate}%
                </span>
              </p>
            </div>
            <div className="flex gap-2">
              <Badge variant={coverage.gaps > 0 ? "danger" : "success"}>
                {coverage.gaps} gaps
              </Badge>
              <Badge variant={coverage.teachersOverCap > 0 ? "danger" : "success"}>
                {coverage.teachersOverCap} over cap
              </Badge>
            </div>
          </div>
        </div>

        {preview ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Proposed", value: preview.counts.proposed },
                { label: "Create", value: preview.counts.created },
                { label: "Update", value: preview.counts.updated },
                { label: "Unchanged", value: preview.counts.unchanged },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {item.label}
                  </p>
                  <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant={preview.coverage.gaps === 0 ? "success" : "danger"}>
                {preview.coverage.covered}/{preview.coverage.required} covered
              </Badge>
              <Badge variant={preview.coverage.unassignedPeriods === 0 ? "success" : "warning"}>
                {preview.coverage.unassignedPeriods} periods unassigned
              </Badge>
              <Badge variant={preview.coverage.teachersOverCap > 0 ? "danger" : "success"}>
                {preview.coverage.teachersOverCap} over cap
              </Badge>
            </div>

            {preview.warnings.length > 0 ? (
              <div className="space-y-1.5">
                {preview.warnings.map((warning, index) => (
                  <p
                    key={`${warning.code}-${index}`}
                    className={cn(
                      "flex items-start gap-2 rounded-lg px-3 py-2 text-[11px]",
                      warning.severity === "danger"
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                        : warning.severity === "warning"
                          ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
                          : "bg-slate-50 text-slate-600 dark:bg-white/5 dark:text-slate-300",
                    )}
                  >
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    {warning.message}
                  </p>
                ))}
              </div>
            ) : null}

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {changed.length === 0
                  ? "No changes needed — every pair is already covered."
                  : `${changed.length} change${changed.length === 1 ? "" : "s"} in this plan`}
              </p>
              {changed.length > 0 ? (
                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10">
                  {changed.slice(0, 60).map((item, index) => (
                    <div
                      key={`${item.sectionId}-${item.subjectId}-${index}`}
                      className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 text-xs last:border-0 dark:border-white/5"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.subjectColor }}
                      />
                      <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {item.className} {item.sectionName}
                        </span>{" "}
                        · {item.subjectShortName}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {item.action === "update" && item.previousTeacherName ? (
                          <span className="mr-1 line-through">{item.previousTeacherName}</span>
                        ) : null}
                        <ArrowRight className="mr-1 inline h-3 w-3" />
                        {item.teacherName}
                      </span>
                      <Badge
                        variant={item.action === "create" ? "success" : "warning"}
                        className="shrink-0 text-[9px]"
                      >
                        {item.action}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 px-5 py-8 text-center dark:border-white/15">
            <Wand2 className="mx-auto h-6 w-6 text-brand-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
              No preview yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Choose a scope and strategy, then build a dry run. Nothing is saved until you apply.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={applyMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="outline"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            loading={previewMutation.isPending}
            disabled={pending}
            onClick={() => previewMutation.mutate()}
          >
            {preview ? "Rebuild preview" : "Build preview"}
          </Button>
          <Button
            disabled={!preview || changeCount === 0 || pending}
            loading={applyMutation.isPending}
            leftIcon={<CheckCircle2 className="h-4 w-4" />}
            onClick={() => applyMutation.mutate()}
          >
            {preview
              ? changeCount === 0
                ? "No changes to apply"
                : `Apply ${changeCount} change${changeCount === 1 ? "" : "s"}`
              : "Apply allocation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
