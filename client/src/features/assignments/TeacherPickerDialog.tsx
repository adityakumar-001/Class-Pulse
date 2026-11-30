import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Search, Trash2, UserRound } from "lucide-react";
import type {
  AssignmentSectionRow,
  AssignmentSubjectColumn,
  AssignmentTeacherLoad,
  TeachingAssignmentItem,
} from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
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
import { assignmentsApi } from "@/features/assignments/api";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toastStore";

interface TeacherPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  section: AssignmentSectionRow | null;
  subject: AssignmentSubjectColumn | null;
  assignment: TeachingAssignmentItem | null;
  weeklyPeriods: number;
  teachers: AssignmentTeacherLoad[];
  maxWeeklyPeriods: number;
}

export function TeacherPickerDialog({
  open,
  onOpenChange,
  section,
  subject,
  assignment,
  weeklyPeriods,
  teachers,
  maxWeeklyPeriods,
}: TeacherPickerDialogProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setSelectedTeacherId(assignment?.teacherId ?? "");
  }, [open, assignment?.teacherId, section?.id, subject?.id]);

  const eligible = useMemo(() => {
    if (!subject) return [];
    return teachers.filter((teacher) =>
      subject.type === "main"
        ? teacher.mainSubjectId === subject.id
        : teacher.extraSubjectIds.includes(subject.id),
    );
  }, [teachers, subject]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = needle
      ? eligible.filter((teacher) =>
          [teacher.fullName, teacher.email, teacher.employeeCode, teacher.mainSubjectName]
            .filter(Boolean)
            .some((value) => value?.toLowerCase().includes(needle)),
        )
      : eligible;
    return [...list].sort((a, b) => {
      const aLoad = projectedLoad(a);
      const bLoad = projectedLoad(b);
      return aLoad - bLoad || a.fullName.localeCompare(b.fullName);
    });

    function projectedLoad(teacher: AssignmentTeacherLoad): number {
      const credit =
        assignment?.teacherId === teacher.teacherId ? assignment.weeklyPeriods : 0;
      return teacher.assignedPeriods - credit + weeklyPeriods;
    }
  }, [eligible, search, assignment, weeklyPeriods]);

  const selected = eligible.find((teacher) => teacher.teacherId === selectedTeacherId) ?? null;
  const selectedProjected = selected
    ? selected.assignedPeriods -
      (assignment?.teacherId === selected.teacherId ? assignment.weeklyPeriods : 0) +
      weeklyPeriods
    : 0;
  const selectedOverCap = selectedProjected > maxWeeklyPeriods;

  const saveMutation = useMutation({
    mutationFn: () =>
      assignmentsApi.upsert(section?.id ?? "", subject?.id ?? "", {
        teacherId: selectedTeacherId,
      }),
    onSuccess: (result) => {
      toast.success("Assignment saved", result.message);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      onOpenChange(false);
    },
    onError: (error) => toast.error("Could not save the assignment", errorMessage(error)),
  });

  const clearMutation = useMutation({
    mutationFn: () =>
      assignmentsApi.upsert(section?.id ?? "", subject?.id ?? "", { teacherId: null }),
    onSuccess: (result) => {
      toast.success("Assignment cleared", result.message);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      onOpenChange(false);
    },
    onError: (error) => toast.error("Could not clear the assignment", errorMessage(error)),
  });

  const pending = saveMutation.isPending || clearMutation.isPending;
  const canSave =
    Boolean(selected) &&
    !selectedOverCap &&
    selectedTeacherId !== assignment?.teacherId &&
    !pending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {assignment ? "Change teacher" : "Assign teacher"}
          </DialogTitle>
          <DialogDescription>
            {subject?.name} · {section?.className} {section?.name} ({section?.code}) ·{" "}
            {weeklyPeriods} periods/week
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
          <Badge variant={subject?.type === "main" ? "brand" : "mint"}>
            {subject?.type === "main" ? "Main subject" : "Activity subject"}
          </Badge>
          <span>
            {subject?.type === "main"
              ? "Only teachers whose main subject matches are eligible."
              : "Only teachers marked eligible for this activity are shown."}
          </span>
          <span className="ml-auto font-semibold text-slate-800 dark:text-white">
            {eligible.length} eligible
          </span>
        </div>

        <div className="mt-4">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search eligible teachers…"
            leftIcon={<Search className="h-4 w-4" />}
            className="h-10 text-sm"
            aria-label="Search eligible teachers"
          />
        </div>

        <div className="mt-3 max-h-[22rem] space-y-2 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-8 text-center dark:border-white/15">
              <UserRound className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                No eligible teachers found
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {search
                  ? "Try a different name or employee code."
                  : "Update a teacher profile to mark this subject before assigning it."}
              </p>
            </div>
          ) : (
            filtered.map((teacher) => {
              const isSelected = teacher.teacherId === selectedTeacherId;
              const isCurrent = teacher.teacherId === assignment?.teacherId;
              const projected =
                teacher.assignedPeriods -
                (isCurrent ? assignment?.weeklyPeriods ?? 0 : 0) +
                weeklyPeriods;
              const overCap = projected > maxWeeklyPeriods;
              return (
                <button
                  key={teacher.teacherId}
                  type="button"
                  onClick={() => setSelectedTeacherId(teacher.teacherId)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all",
                    isSelected
                      ? "border-brand-400 bg-brand-50/70 ring-2 ring-brand-500/20 dark:border-brand-500/50 dark:bg-brand-500/10"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/[0.05]",
                    overCap && "opacity-60",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                      isSelected
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-slate-300 dark:border-white/20",
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" /> : null}
                  </span>
                  <Avatar name={teacher.fullName} src={teacher.avatarUrl} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {teacher.fullName}
                      </span>
                      {isCurrent ? <Badge variant="warning">Current</Badge> : null}
                      {overCap ? (
                        <Badge variant="danger">
                          <AlertTriangle className="h-3 w-3" />
                          Cap
                        </Badge>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {teacher.employeeCode ?? "No employee code"} ·{" "}
                      {teacher.mainSubjectName ?? "No main subject"}
                    </span>
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                        <span
                          className={cn(
                            "block h-full rounded-full",
                            overCap
                              ? "bg-rose-500"
                              : projected >= maxWeeklyPeriods
                                ? "bg-amber-500"
                                : "bg-brand-500",
                          )}
                          style={{
                            width: `${Math.min(100, (projected / maxWeeklyPeriods) * 100)}%`,
                          }}
                        />
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-[10px] font-semibold tabular-nums",
                          overCap
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-500 dark:text-slate-400",
                        )}
                      >
                        {teacher.assignedPeriods}
                        {isCurrent ? "" : ` → ${projected}`} / {maxWeeklyPeriods}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        {selected ? (
          <p
            className={cn(
              "mt-3 rounded-xl px-3 py-2 text-xs",
              selectedOverCap
                ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                : "bg-slate-50 text-slate-600 dark:bg-white/5 dark:text-slate-300",
            )}
          >
            {selectedOverCap
              ? `${selected.fullName} would reach ${selectedProjected} periods, above the ${maxWeeklyPeriods}-period cap. Choose another teacher or rebalance first.`
              : `${selected.fullName} would carry ${selectedProjected} of ${maxWeeklyPeriods} teaching periods after this assignment.`}
          </p>
        ) : null}

        <DialogFooter>
          {assignment ? (
            <Button
              variant="outline"
              className="mr-auto text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
              leftIcon={<Trash2 className="h-4 w-4" />}
              loading={clearMutation.isPending}
              disabled={pending}
              onClick={() => clearMutation.mutate()}
            >
              Clear assignment
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            loading={saveMutation.isPending}
            disabled={!canSave}
            onClick={() => saveMutation.mutate()}
          >
            Save assignment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
