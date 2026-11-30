import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  GraduationCap,
  Mail,
  Phone,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserRound,
  XCircle,
} from "lucide-react";
import type { TeacherListItem } from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/Drawer";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { adminApi } from "@/features/admin/api";
import { errorMessage } from "@/lib/errors";
import { formatDate, timeAgo } from "@/lib/format";
import { toast } from "@/stores/toastStore";

export function ApprovalsPage() {
  const queryClient = useQueryClient();
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [selected, setSelected] = useState<TeacherListItem | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");

  const query = useQuery({
    queryKey: ["admin", "teachers", "pending"],
    queryFn: () => adminApi.teachers({ status: "pending", limit: 100 }),
  });

  const pending = query.data?.items ?? [];

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const teacher of pending) {
      if (teacher.mainSubject) map.set(teacher.mainSubject.id, teacher.mainSubject.name);
    }
    return [...map.entries()];
  }, [pending]);

  const filtered = useMemo(
    () =>
      subjectFilter === "all"
        ? pending
        : pending.filter((teacher) => teacher.mainSubject?.id === subjectFilter),
    [pending, subjectFilter],
  );

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "active" | "rejected"; note?: string }) =>
      adminApi.updateTeacherStatus(input.id, {
        status: input.status,
        note: input.note,
      }),
    onSuccess: (result) => {
      toast.success("Approval queue updated", result.message);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      setSelected(null);
      setRejecting(false);
      setNote("");
    },
    onError: (error) => toast.error("Could not update the account", errorMessage(error)),
  });

  const openReview = (teacher: TeacherListItem) => {
    setSelected(teacher);
    setRejecting(false);
    setNote("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People · Phase 2"
        title="Teacher approvals"
        description="Verify self-registered teachers, assign a main subject where needed, and activate their account."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={pending.length > 0 ? "warning" : "success"}>
              {pending.length} waiting
            </Badge>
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

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Waiting for review
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white">
            {pending.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Newest applications appear first.
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Main subjects represented
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white">
            {subjects.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Every applicant should have one of the five main subjects.
          </p>
        </Card>
        <Card className="relative overflow-hidden p-5">
          <Sparkles className="absolute -right-2 -top-2 h-16 w-16 text-brand-500/10" />
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Approval checklist
          </p>
          <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <li>• Confirm identity and contact details</li>
            <li>• Check qualification and experience</li>
            <li>• Set the main subject if it is missing</li>
          </ul>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Filter
          </span>
          <Select
            aria-label="Filter by main subject"
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
            className="h-9 w-48 text-xs"
          >
            <option value="all">All main subjects</option>
            {subjects.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filtered.length} of {pending.length} applications
        </p>
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <Skeleton className="mt-4 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-4/5" />
              <Skeleton className="mt-4 h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : query.isError ? (
        <EmptyState
          icon={RefreshCw}
          title="Could not load applications"
          description={errorMessage(query.error)}
          action={
            <Button
              onClick={() => void query.refetch()}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Try again
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title={
            pending.length === 0
              ? "No pending approvals — all caught up"
              : "No matching applications"
          }
          description={
            pending.length === 0
              ? "New teacher registrations will appear here for review. You can also invite teachers from the directory."
              : "Try a different main subject filter to see the rest of the queue."
          }
          action={
            pending.length === 0 ? (
              <Button variant="outline" onClick={() => setSubjectFilter("all")}>
                Open teacher directory
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setSubjectFilter("all")}>
                Clear filter
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((teacher, index) => (
            <motion.div
              key={teacher.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.035, 0.25), duration: 0.28 }}
            >
              <Card className="group flex h-full flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow">
                <div className="flex items-start gap-3">
                  <Avatar name={teacher.fullName} size="md" src={teacher.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">
                      {teacher.fullName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {teacher.email}
                    </p>
                  </div>
                  <StatusBadge status={teacher.status} />
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <SubjectBadge subject={teacher.mainSubject} />
                  <Badge variant="neutral">
                    {teacher.experienceYears} yr{teacher.experienceYears === 1 ? "" : "s"} exp
                  </Badge>
                </div>

                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <GraduationCap className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">
                      {teacher.qualification || "Qualification not provided"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{teacher.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>Applied {timeAgo(teacher.createdAt)}</span>
                  </div>
                </dl>

                <div className="mt-auto flex items-center gap-2 pt-5">
                  <Button className="flex-1" size="sm" onClick={() => openReview(teacher)}>
                    Review application
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                    loading={
                      statusMutation.isPending &&
                      statusMutation.variables?.id === teacher.id &&
                      statusMutation.variables.status === "active"
                    }
                    onClick={() => statusMutation.mutate({ id: teacher.id, status: "active" })}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setRejecting(false);
            setNote("");
          }
        }}
      >
        <DrawerContent className="w-[min(92vw,460px)] p-0">
          {selected ? (
            <div className="flex min-h-full flex-col">
              <div className="border-b border-slate-100 bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-900 p-6 text-white dark:border-white/10">
                <DrawerTitle className="text-lg text-white">Review application</DrawerTitle>
                <DrawerDescription className="mt-1 text-xs text-brand-100">
                  Check the details before activating this account.
                </DrawerDescription>
                <div className="mt-5 flex items-center gap-3">
                  <Avatar
                    name={selected.fullName}
                    size="lg"
                    src={selected.avatarUrl}
                    className="ring-white/30"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-xl font-bold">{selected.fullName}</p>
                    <p className="mt-0.5 truncate text-xs text-brand-100">{selected.email}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusBadge status={selected.status} />
                      <SubjectBadge subject={selected.mainSubject} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-5 p-6">
                <section>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Contact
                  </h3>
                  <dl className="mt-2 space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                      <Mail className="h-4 w-4 text-slate-400" />
                      {selected.email}
                    </div>
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                      <Phone className="h-4 w-4 text-slate-400" />
                      {selected.phone}
                    </div>
                  </dl>
                </section>

                <section>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Professional
                  </h3>
                  <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Main subject
                      </dt>
                      <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                        {selected.mainSubject?.name ?? "Not set"}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Experience
                      </dt>
                      <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                        {selected.experienceYears} years
                      </dd>
                    </div>
                    <div className="col-span-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Qualification
                      </dt>
                      <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                        {selected.qualification || "Not provided"}
                      </dd>
                    </div>
                    <div className="col-span-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Preferred stages
                      </dt>
                      <dd className="mt-1 font-semibold capitalize text-slate-800 dark:text-slate-100">
                        {selected.preferredStages.length > 0
                          ? selected.preferredStages.join(", ").replace(/_/g, " ")
                          : "No preference"}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Application
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Applied on {formatDate(selected.createdAt)} ({timeAgo(selected.createdAt)}).
                  </p>
                  {!selected.mainSubject ? (
                    <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                      A main subject is required before approval. Open the teacher directory, edit
                      this profile, assign a subject, then return here.
                    </p>
                  ) : null}
                </section>

                {rejecting ? (
                  <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-500/20 dark:bg-rose-500/5">
                    <label
                      htmlFor="rejection-note"
                      className="text-xs font-semibold text-rose-800 dark:text-rose-200"
                    >
                      Reason for rejection
                    </label>
                    <textarea
                      id="rejection-note"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder="Explain what needs to be corrected before reapplying."
                      className="mt-2 w-full rounded-xl border border-rose-200 bg-white p-3 text-sm outline-none transition focus:border-rose-400 focus:ring-4 focus:ring-rose-500/10 dark:border-rose-500/20 dark:bg-white/5 dark:text-white"
                    />
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        className="flex-1"
                        disabled={note.trim().length < 3}
                        loading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            id: selected.id,
                            status: "rejected",
                            note: note.trim(),
                          })
                        }
                      >
                        <XCircle className="h-4 w-4" />
                        Confirm rejection
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRejecting(false);
                          setNote("");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </section>
                ) : null}
              </div>

              <div className="sticky bottom-0 border-t border-slate-100 bg-white/95 p-5 backdrop-blur dark:border-white/10 dark:bg-ink-900/95">
                <div className="flex flex-col gap-2">
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={!selected.mainSubject}
                    loading={statusMutation.isPending && !rejecting}
                    onClick={() => statusMutation.mutate({ id: selected.id, status: "active" })}
                  >
                    <UserCheck className="h-4 w-4" />
                    Approve and activate
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full text-rose-600 hover:border-rose-200 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                    onClick={() => setRejecting((value) => !value)}
                  >
                    <XCircle className="h-4 w-4" />
                    Reject application
                  </Button>
                </div>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                  <UserRound className="h-3 w-3" />
                  Approval generates an employee ID and unlocks sign-in.
                </p>
              </div>
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
