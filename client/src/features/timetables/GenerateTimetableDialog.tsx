import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Hash, Info, Sparkles, Wand2 } from "lucide-react";
import type { TimetableGenerateResult, TimetableListItem } from "@classpulse/shared";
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
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";

interface GenerateTimetableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  academicYear: string;
  nextVersion: number;
  currentDraft: TimetableListItem | null;
  onGenerated: (result: TimetableGenerateResult) => void;
}

function todayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function GenerateTimetableDialog({
  open,
  onOpenChange,
  academicYear,
  nextVersion,
  currentDraft,
  onGenerated,
}: GenerateTimetableDialogProps) {
  const queryClient = useQueryClient();
  const [effectiveFrom, setEffectiveFrom] = useState(todayKey);
  const [seed, setSeed] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    if (!open) return;
    setEffectiveFrom(todayKey());
    setSeed("");
    setName("");
  }, [open]);

  const mutation = useMutation({
    mutationFn: () =>
      timetablesApi.generate({
        academicYear,
        effectiveFrom,
        seed: seed.trim() ? Number(seed.trim()) : undefined,
        name: name.trim() || undefined,
      }),
    onSuccess: (result) => {
      toast.success(
        `Draft v${result.timetable.version} generated`,
        `${result.counts.slots.toLocaleString("en-IN")} slots across ${result.counts.sections} sections in ${(
          result.counts.durationMs / 1000
        ).toFixed(1)}s · seed ${result.counts.seed} · ${result.counts.attempts} attempt${
          result.counts.attempts === 1 ? "" : "s"
        }.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "timetables"] });
      onGenerated(result);
      onOpenChange(false);
    },
    onError: (error) => toast.error("Could not generate the timetable", errorMessage(error)),
  });

  const seedNumber = seed.trim() ? Number(seed.trim()) : null;
  const seedInvalid =
    seedNumber !== null &&
    (!Number.isFinite(seedNumber) || seedNumber < 0 || !Number.isInteger(seedNumber));
  const canSubmit = Boolean(effectiveFrom) && !seedInvalid && !mutation.isPending;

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
            <Sparkles className="h-5 w-5 text-brand-500" />
            Generate a timetable draft
          </DialogTitle>
          <DialogDescription>
            The engine lays out every section for {academicYear} across Monday–Saturday, honours the
            subject quotas, keeps Period 1 for main subjects, and never double-books a teacher. The
            finished grid is validated before anything is saved.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            type="date"
            label="Effective from"
            value={effectiveFrom}
            onChange={(event) => setEffectiveFrom(event.target.value)}
            leftIcon={<CalendarDays className="h-4 w-4" />}
            required
          />
          <Input
            type="number"
            min={0}
            step={1}
            label="Seed (optional)"
            value={seed}
            onChange={(event) => setSeed(event.target.value)}
            placeholder="Any whole number"
            leftIcon={<Hash className="h-4 w-4" />}
            hint={seedInvalid ? undefined : "Leave blank for a time-based seed."}
            error={seedInvalid ? "Use a whole number of 0 or more." : undefined}
          />
        </div>

        <div className="mt-4">
          <Input
            label="Version name (optional)"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={`Timetable v${nextVersion}`}
            maxLength={80}
          />
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-brand-50/70 px-3 py-2.5 text-xs leading-relaxed text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {currentDraft
              ? `Draft v${currentDraft.version} will be replaced once the new draft has been generated and validated. Published versions stay untouched.`
              : "This creates the next version for the academic year. You can repair individual periods before publishing."}
          </span>
        </div>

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
            disabled={!canSubmit}
            leftIcon={<Wand2 className="h-4 w-4" />}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "Generating…" : "Generate draft"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
