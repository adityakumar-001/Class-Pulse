import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  Info,
  PencilLine,
  TriangleAlert,
} from "lucide-react";
import {
  TIMETABLE_DAY_LABELS,
  TIMETABLE_PERIOD_LABELS,
  TIMETABLE_SLOT_TYPE_LABELS,
  type TimetableSlotItem,
  type TimetableSlotUpdateInput,
  type TimetableSubjectRef,
  type TimetableTeacherRef,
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
import { Select } from "@/components/ui/Select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { timetablesApi } from "@/features/timetables/api";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";

interface SlotEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timetableId: string;
  slot: TimetableSlotItem | null;
  slots: TimetableSlotItem[];
  subjects: TimetableSubjectRef[];
  teachers: TimetableTeacherRef[];
}

export function SlotEditorDialog({
  open,
  onOpenChange,
  timetableId,
  slot,
  slots,
  subjects,
  teachers,
}: SlotEditorDialogProps) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"swap" | "edit">("swap");
  const [swapId, setSwapId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [room, setRoom] = useState("");

  useEffect(() => {
    if (!open || !slot) return;
    setMode("swap");
    setSwapId("");
    setSubjectId(slot.subjectId);
    setTeacherId(slot.teacherId ?? "");
    setRoom(slot.room);
  }, [open, slot]);

  const swapCandidates = useMemo(() => {
    if (!slot) return [];
    return slots
      .filter(
        (candidate) =>
          candidate.sectionId === slot.sectionId && candidate.id !== slot.id && !candidate.isFixed,
      )
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.periodNo - b.periodNo);
  }, [slots, slot]);

  const selectedSubject = subjects.find((subject) => subject.id === subjectId) ?? null;
  const selectedSwap = swapCandidates.find((candidate) => candidate.id === swapId) ?? null;
  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );
  const sortedTeachers = useMemo(
    () => [...teachers].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [teachers],
  );

  const mutation = useMutation({
    mutationFn: (input: TimetableSlotUpdateInput) =>
      timetablesApi.updateSlot(timetableId, slot?.id ?? "", input),
    onSuccess: (result) => {
      toast.success(
        "Period updated",
        `${result.validation.summary.hardConflicts} hard conflict${
          result.validation.summary.hardConflicts === 1 ? "" : "s"
        } and ${result.validation.summary.softWarnings} soft warning${
          result.validation.summary.softWarnings === 1 ? "" : "s"
        } remain in this draft.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "timetables"] });
      onOpenChange(false);
    },
    onError: (error) => toast.error("Could not update the period", errorMessage(error)),
  });

  if (!slot) return null;

  const grouping = new Map<number, TimetableSlotItem[]>();
  for (const candidate of swapCandidates) {
    const list = grouping.get(candidate.dayOfWeek) ?? [];
    list.push(candidate);
    grouping.set(candidate.dayOfWeek, list);
  }

  const submitSwap = () => {
    if (!selectedSwap) return;
    mutation.mutate({ swapWithSlotId: selectedSwap.id });
  };

  const submitEdit = () => {
    mutation.mutate({
      subjectId,
      teacherId: teacherId || null,
      room,
      label: selectedSubject?.type === "special" ? selectedSubject.name : "",
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PencilLine className="h-5 w-5 text-brand-500" />
            Edit {slot.className} {slot.sectionName} · {TIMETABLE_PERIOD_LABELS[slot.periodNo]}
          </DialogTitle>
          <DialogDescription>
            {TIMETABLE_DAY_LABELS[slot.dayOfWeek]} · {slot.subjectName} ·{" "}
            {slot.teacherName ?? "No teacher"} · {slot.room || "No room"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={slot.subjectType === "main" ? "brand" : "mint"}>
            {TIMETABLE_SLOT_TYPE_LABELS[slot.slotType]}
          </Badge>
          {slot.periodNo === 1 && slot.dayOfWeek <= 5 ? (
            <Badge variant="warning">Period 1 must stay a main subject</Badge>
          ) : null}
          {slot.dayOfWeek === 6 ? (
            <Badge variant="neutral">Saturday · Yoga P1 · Activities P7–P8</Badge>
          ) : null}
        </div>

        <Tabs
          value={mode}
          onValueChange={(value) => setMode(value as "swap" | "edit")}
          className="mt-4"
        >
          <TabsList className="w-full">
            <TabsTrigger value="swap" className="flex-1 gap-1.5">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Swap periods
            </TabsTrigger>
            <TabsTrigger value="edit" className="flex-1 gap-1.5">
              <PencilLine className="h-3.5 w-3.5" />
              Change details
            </TabsTrigger>
          </TabsList>

          <TabsContent value="swap" className="space-y-3">
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-white/5 dark:text-slate-300">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Swapping two periods in the same section keeps the weekly subject quotas unchanged.
              The server blocks the swap if either teacher is already booked at the target period.
            </p>

            <Select
              label="Swap with"
              value={swapId}
              onChange={(event) => setSwapId(event.target.value)}
              disabled={swapCandidates.length === 0}
              hint={
                swapCandidates.length === 0
                  ? "There are no other editable periods in this section."
                  : `${swapCandidates.length} editable periods available in this section.`
              }
            >
              <option value="">Choose a period…</option>
              {[1, 2, 3, 4, 5, 6].map((day) => {
                const options = grouping.get(day);
                if (!options?.length) return null;
                return (
                  <optgroup key={day} label={TIMETABLE_DAY_LABELS[day]}>
                    {options.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {TIMETABLE_PERIOD_LABELS[candidate.periodNo]} · {candidate.subjectShortName}{" "}
                        · {candidate.teacherName ?? "Unassigned"}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </Select>

            {selectedSwap ? (
              <div className="grid gap-2 rounded-2xl border border-slate-200 p-3 text-xs dark:border-white/10 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-white/5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    This period moves to
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                    {TIMETABLE_DAY_LABELS[selectedSwap.dayOfWeek]}{" "}
                    {TIMETABLE_PERIOD_LABELS[selectedSwap.periodNo]}
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {slot.subjectShortName} · {slot.teacherName ?? "Unassigned"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-white/5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Moves into this slot
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                    {TIMETABLE_DAY_LABELS[slot.dayOfWeek]} {TIMETABLE_PERIOD_LABELS[slot.periodNo]}
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {selectedSwap.subjectShortName} · {selectedSwap.teacherName ?? "Unassigned"}
                  </p>
                </div>
              </div>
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
                leftIcon={<ArrowLeftRight className="h-4 w-4" />}
                loading={mutation.isPending}
                disabled={!selectedSwap}
                onClick={submitSwap}
              >
                Swap periods
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="edit" className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Subject"
                value={subjectId}
                onChange={(event) => setSubjectId(event.target.value)}
              >
                {[...subjects]
                  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
                  .map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name} · {subject.type === "main" ? "Main" : "Activity"}
                    </option>
                  ))}
              </Select>

              <Select
                label="Teacher"
                value={teacherId}
                onChange={(event) => setTeacherId(event.target.value)}
              >
                <option value="">Unassigned</option>
                {sortedTeachers.map((teacher) => {
                  const mainSubject = teacher.mainSubjectId
                    ? subjectById.get(teacher.mainSubjectId)?.name
                    : null;
                  return (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.fullName}
                      {mainSubject ? ` · ${mainSubject}` : ""}
                    </option>
                  );
                })}
              </Select>
            </div>

            <Input
              label="Room"
              value={room}
              onChange={(event) => setRoom(event.target.value)}
              maxLength={20}
              placeholder={slot.sectionCode}
              hint="Usually the section code. Fixed Saturday specials may use a different space."
            />

            {selectedSubject &&
            slot.periodNo === 1 &&
            slot.dayOfWeek <= 5 &&
            selectedSubject.type !== "main" ? (
              <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Period 1 on weekdays must be a main subject. This change will create a hard conflict
                until it is corrected.
              </p>
            ) : null}

            <div className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-white/5 dark:text-slate-300">
              <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Subject quotas and teacher load are re-validated after every change, so the draft’s
              conflict counts update immediately.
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
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                loading={mutation.isPending}
                onClick={submitEdit}
              >
                Save changes
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
