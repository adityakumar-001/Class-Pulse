import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarCheck, CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import type {
  TimetablePublishResult,
  TimetableSummary,
  TimetableValidationReport,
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
import { Input } from "@/components/ui/Input";
import { timetablesApi } from "@/features/timetables/api";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";

interface PublishTimetableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timetable: TimetableSummary;
  validation: TimetableValidationReport;
  onPublished: (result: TimetablePublishResult) => void;
}

export function PublishTimetableDialog({
  open,
  onOpenChange,
  timetable,
  validation,
  onPublished,
}: PublishTimetableDialogProps) {
  const queryClient = useQueryClient();
  const [effectiveFrom, setEffectiveFrom] = useState(timetable.effectiveFrom);
  const [confirmSoft, setConfirmSoft] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEffectiveFrom(timetable.effectiveFrom);
    setConfirmSoft(false);
  }, [open, timetable.effectiveFrom]);

  const hard = validation.summary.hardConflicts;
  const soft = validation.summary.softWarnings;
  const blocked = hard > 0;
  const needsSoftConfirmation = soft > 0 && !confirmSoft;

  const mutation = useMutation({
    mutationFn: () =>
      timetablesApi.publish(timetable.id, {
        effectiveFrom: effectiveFrom || undefined,
        confirmSoftWarnings: confirmSoft,
      }),
    onSuccess: (result) => {
      toast.success(
        `Timetable v${result.timetable.version} published`,
        result.archivedTimetableId
          ? "The previous published version has been archived."
          : "Teachers can now see this timetable.",
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "timetables"] });
      onPublished(result);
      onOpenChange(false);
    },
    onError: (error) => toast.error("Could not publish the timetable", errorMessage(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-brand-500" />
            Publish timetable v{timetable.version}
          </DialogTitle>
          <DialogDescription>
            Publishing makes this grid visible to every teacher and archives the previous published
            version. Published timetables are read-only; later changes need a new draft.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2">
          {[
            {
              label: "Hard conflicts",
              value: hard,
              tone: hard > 0 ? "danger" : "success",
            },
            {
              label: "Soft warnings",
              value: soft,
              tone: soft > 0 ? "warning" : "success",
            },
            {
              label: "Placed slots",
              value: validation.summary.placedSlots,
              tone: "neutral",
            },
          ].map((item) => (
            <div
              key={item.label}
              className={cn(
                "rounded-xl border px-3 py-2.5",
                item.tone === "danger"
                  ? "border-rose-200 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10"
                  : item.tone === "warning"
                    ? "border-amber-200 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10"
                    : "border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.03]",
              )}
            >
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                {item.value.toLocaleString("en-IN")}
              </p>
            </div>
          ))}
        </div>

        {blocked ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              This draft still has {hard} hard conflict{hard === 1 ? "" : "s"}. Resolve them from
              the Checks tab before publishing.
            </span>
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs leading-relaxed text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              All hard rules pass across {validation.summary.coveredSections} sections and{" "}
              {validation.summary.teacherCount} teachers.
            </span>
          </div>
        )}

        <div className="mt-4">
          <Input
            type="date"
            label="Effective from"
            value={effectiveFrom}
            onChange={(event) => setEffectiveFrom(event.target.value)}
            leftIcon={<CalendarCheck className="h-4 w-4" />}
            hint="Teachers see this version immediately; the date marks when it takes effect."
          />
        </div>

        {soft > 0 ? (
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
            <input
              type="checkbox"
              checked={confirmSoft}
              onChange={(event) => setConfirmSoft(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500/30"
            />
            <span>
              I reviewed the {soft} soft warning{soft === 1 ? "" : "s"} (heavy teaching days,
              activity repeats, or rooms) and want to publish anyway.
            </span>
          </label>
        ) : null}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={blocked || needsSoftConfirmation}
            leftIcon={<CheckCircle2 className="h-4 w-4" />}
            onClick={() => mutation.mutate()}
          >
            Publish v{timetable.version}
          </Button>
        </DialogFooter>

        <p className="mt-3 text-center text-[10px] text-slate-400">
          Current status:{" "}
          <Badge variant="neutral" className="text-[9px]">
            {timetable.status}
          </Badge>
        </p>
      </DialogContent>
    </Dialog>
  );
}
