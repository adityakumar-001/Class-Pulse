import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  ChevronDown,
  DoorOpen,
  GraduationCap,
  Pencil,
  Plus,
  RefreshCw,
  School,
  Users,
} from "lucide-react";
import {
  STAGES,
  STAGE_LABELS,
  type ClassLevelSummary,
  type SectionSummary,
  type Stage,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { adminApi } from "@/features/admin/api";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";

type StageTab = "all" | Stage;

interface SectionFormState {
  room: string;
  capacity: string;
  classTeacherId: string;
  active: boolean;
}

export function ClassesPage() {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<StageTab>("all");
  const [sectionTarget, setSectionTarget] = useState<SectionSummary | null>(null);
  const [sectionForm, setSectionForm] = useState<SectionFormState>({
    room: "",
    capacity: "40",
    classTeacherId: "",
    active: true,
  });
  const [levelTarget, setLevelTarget] = useState<ClassLevelSummary | null>(null);
  const [levelForm, setLevelForm] = useState({ name: "", sectionCount: "1", active: true });
  const [addTarget, setAddTarget] = useState<ClassLevelSummary | null>(null);
  const [addForm, setAddForm] = useState({ name: "A", room: "", capacity: "40" });

  const catalogQuery = useQuery({
    queryKey: ["admin", "catalog"],
    queryFn: () => adminApi.catalog(),
  });

  const teachersQuery = useQuery({
    queryKey: ["admin", "teachers", "active", "class-teachers"],
    queryFn: () => adminApi.teachers({ status: "active", limit: 100 }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  const sectionMutation = useMutation({
    mutationFn: () =>
      adminApi.updateSection(sectionTarget?.id ?? "", {
        room: sectionForm.room,
        capacity: Number(sectionForm.capacity),
        classTeacherId: sectionForm.classTeacherId || null,
        active: sectionForm.active,
      }),
    onSuccess: () => {
      toast.success("Section updated", "Room, capacity, or class teacher was saved.");
      invalidate();
      setSectionTarget(null);
    },
    onError: (error) => toast.error("Could not update the section", errorMessage(error)),
  });

  const levelMutation = useMutation({
    mutationFn: () =>
      adminApi.updateClassLevel(levelTarget?.id ?? "", {
        name: levelForm.name,
        sectionCount: Number(levelForm.sectionCount),
        active: levelForm.active,
      }),
    onSuccess: () => {
      toast.success("Class level updated", "The class plan was saved.");
      invalidate();
      setLevelTarget(null);
    },
    onError: (error) => toast.error("Could not update the class level", errorMessage(error)),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      adminApi.createSection({
        classLevelId: addTarget?.id ?? "",
        name: addForm.name,
        room: addForm.room,
        capacity: Number(addForm.capacity),
      }),
    onSuccess: (section) => {
      toast.success("Section added", `${section.code} is ready for allocation.`);
      invalidate();
      setAddTarget(null);
    },
    onError: (error) => toast.error("Could not add the section", errorMessage(error)),
  });

  const openSection = (section: SectionSummary) => {
    setSectionTarget(section);
    setSectionForm({
      room: section.room,
      capacity: String(section.capacity),
      classTeacherId: section.classTeacherId ?? "",
      active: section.active,
    });
  };

  const openLevel = (level: ClassLevelSummary) => {
    setLevelTarget(level);
    setLevelForm({
      name: level.name,
      sectionCount: String(level.sectionCount),
      active: level.active,
    });
  };

  const levels = catalogQuery.data?.classLevels ?? [];
  const filtered = stage === "all" ? levels : levels.filter((level) => level.stage === stage);
  const totalSections = levels.reduce((total, level) => total + level.sections.length, 0);
  const activeSections = levels.reduce(
    (total, level) => total + level.sections.filter((section) => section.active).length,
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master data · Phase 2"
        title="Classes & sections"
        description="The full Pre-Nursery to Class 10 structure. Edit rooms, capacities, class teachers, and section plans without touching the database."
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
            <School className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {levels.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Class levels</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300">
            <DoorOpen className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {activeSections}
              <span className="text-sm font-medium text-slate-400"> / {totalSections}</span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Active sections</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {teachersQuery.data?.total ?? "—"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Active teachers available</p>
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={stage} onValueChange={(value) => setStage(value as StageTab)}>
          <TabsList className="w-full overflow-x-auto sm:w-auto">
            <TabsTrigger value="all">All stages</TabsTrigger>
            {STAGES.map((item) => (
              <TabsTrigger key={item} value={item}>
                {STAGE_LABELS[item]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {filtered.length} class level{filtered.length === 1 ? "" : "s"} shown
        </p>
      </div>

      {catalogQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : catalogQuery.isError ? (
        <EmptyState
          icon={RefreshCw}
          title="Could not load the class structure"
          description={errorMessage(catalogQuery.error)}
          action={<Button onClick={() => void catalogQuery.refetch()}>Try again</Button>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No classes in this stage"
          description="Choose another stage or add class levels through the seed and API."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((level) => (
            <Card key={level.id} className="flex h-full flex-col overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-mint-500 text-white shadow-md shadow-brand-600/20">
                    <GraduationCap className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-display font-semibold text-slate-900 dark:text-white">
                      {level.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {level.sections.length} of {level.sectionCount} sections ·{" "}
                      {STAGE_LABELS[level.stage]}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {!level.active ? <Badge variant="danger">Inactive</Badge> : null}
                  <button
                    type="button"
                    onClick={() => openLevel(level)}
                    className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white hover:text-brand-600 dark:hover:bg-white/10 dark:hover:text-brand-300"
                    title={`Edit ${level.name}`}
                    aria-label={`Edit ${level.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 divide-y divide-slate-100 dark:divide-white/5">
                {level.sections.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => openSection(section)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-[11px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {section.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                        {section.classTeacherName ?? "Class teacher unassigned"}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Room {section.room || "—"} · {section.capacity} seats
                      </p>
                    </div>
                    {!section.active ? (
                      <Badge variant="neutral" className="shrink-0">
                        Off
                      </Badge>
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 -rotate-90 text-slate-300" />
                    )}
                  </button>
                ))}
              </div>

              <div className="border-t border-slate-100 p-3 dark:border-white/10">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  disabled={level.sections.length >= level.sectionCount}
                  onClick={() => {
                    setAddTarget(level);
                    setAddForm({
                      name: String.fromCharCode(65 + level.sections.length),
                      room: "",
                      capacity: "40",
                    });
                  }}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  {level.sections.length >= level.sectionCount
                    ? "Section plan is complete"
                    : "Add section"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(sectionTarget)}
        onOpenChange={(open) => {
          if (!open) setSectionTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit section {sectionTarget?.code}</DialogTitle>
            <DialogDescription>
              {sectionTarget?.className} · {sectionTarget?.name}. Changes apply immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Room"
                value={sectionForm.room}
                onChange={(event) =>
                  setSectionForm((current) => ({ ...current, room: event.target.value }))
                }
              />
              <Input
                label="Capacity"
                type="number"
                min={1}
                max={120}
                value={sectionForm.capacity}
                onChange={(event) =>
                  setSectionForm((current) => ({ ...current, capacity: event.target.value }))
                }
              />
            </div>
            <Select
              label="Class teacher"
              value={sectionForm.classTeacherId}
              onChange={(event) =>
                setSectionForm((current) => ({ ...current, classTeacherId: event.target.value }))
              }
            >
              <option value="">Unassigned</option>
              {(teachersQuery.data?.items ?? []).map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName} · {teacher.mainSubject?.shortName ?? "No subject"}
                </option>
              ))}
            </Select>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={sectionForm.active}
                onChange={(event) =>
                  setSectionForm((current) => ({ ...current, active: event.target.checked }))
                }
                className="h-4 w-4 accent-brand-600"
              />
              Section is active
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSectionTarget(null)}>
              Cancel
            </Button>
            <Button loading={sectionMutation.isPending} onClick={() => sectionMutation.mutate()}>
              Save section
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(levelTarget)}
        onOpenChange={(open) => {
          if (!open) setLevelTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {levelTarget?.name}</DialogTitle>
            <DialogDescription>
              Section count is the plan for this class level. You cannot set it below the number of
              active sections.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              label="Class name"
              value={levelForm.name}
              onChange={(event) =>
                setLevelForm((current) => ({ ...current, name: event.target.value }))
              }
            />
            <Input
              label="Planned sections"
              type="number"
              min={1}
              max={10}
              value={levelForm.sectionCount}
              onChange={(event) =>
                setLevelForm((current) => ({ ...current, sectionCount: event.target.value }))
              }
            />
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={levelForm.active}
                onChange={(event) =>
                  setLevelForm((current) => ({ ...current, active: event.target.checked }))
                }
                className="h-4 w-4 accent-brand-600"
              />
              Class level is active
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLevelTarget(null)}>
              Cancel
            </Button>
            <Button loading={levelMutation.isPending} onClick={() => levelMutation.mutate()}>
              Save class
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(addTarget)}
        onOpenChange={(open) => {
          if (!open) setAddTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a section to {addTarget?.name}</DialogTitle>
            <DialogDescription>
              A new section is created with an auto-generated code and can receive assignments.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              label="Section name"
              value={addForm.name}
              onChange={(event) =>
                setAddForm((current) => ({ ...current, name: event.target.value.toUpperCase() }))
              }
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Room"
                placeholder="Optional"
                value={addForm.room}
                onChange={(event) =>
                  setAddForm((current) => ({ ...current, room: event.target.value }))
                }
              />
              <Input
                label="Capacity"
                type="number"
                min={1}
                max={120}
                value={addForm.capacity}
                onChange={(event) =>
                  setAddForm((current) => ({ ...current, capacity: event.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddTarget(null)}>
              Cancel
            </Button>
            <Button loading={addMutation.isPending} onClick={() => addMutation.mutate()}>
              <Plus className="h-4 w-4" />
              Add section
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
