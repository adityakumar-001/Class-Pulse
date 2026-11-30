import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldOff,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { TeacherListItem, UserStatus } from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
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
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { adminApi } from "@/features/admin/api";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";

type StatusTab = "all" | UserStatus;

const tabs: Array<{ value: StatusTab; label: string }> = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
];

export function TeachersPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusTab>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [page, setPage] = useState(1);
  const [suspendTarget, setSuspendTarget] = useState<TeacherListItem | null>(null);
  const [resetTarget, setResetTarget] = useState<TeacherListItem | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [status, debouncedSearch, subjectId]);

  const teachersQuery = useQuery({
    queryKey: ["admin", "teachers", { status, search: debouncedSearch, subjectId, page }],
    queryFn: () =>
      adminApi.teachers({
        status,
        search: debouncedSearch || undefined,
        subjectId: subjectId || undefined,
        page,
        limit: 15,
      }),
  });

  const catalogQuery = useQuery({
    queryKey: ["admin", "catalog"],
    queryFn: () => adminApi.catalog(),
  });

  const mainSubjects = useMemo(
    () => catalogQuery.data?.subjects.filter((subject) => subject.type === "main") ?? [],
    [catalogQuery.data],
  );

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "suspended" | "active" }) =>
      adminApi.updateTeacherStatus(input.id, { status: input.status }),
    onSuccess: (result) => {
      toast.success("Teacher updated", result.message);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      setSuspendTarget(null);
    },
    onError: (error) => toast.error("Could not update the teacher", errorMessage(error)),
  });

  const resetMutation = useMutation({
    mutationFn: (id: string) => adminApi.resetTeacherPassword(id),
    onSuccess: (result) => {
      setTemporaryPassword(result.temporaryPassword ?? null);
      toast.success("Temporary password ready", result.message);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.error("Could not reset the password", errorMessage(error)),
  });

  const data = teachersQuery.data;
  const items = data?.items ?? [];
  const hasFilters = Boolean(debouncedSearch || subjectId || status !== "all");

  const copyPassword = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copy failed", "Select the password and copy it manually.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People · Phase 2"
        title="Teacher directory"
        description="Every teacher, applicant, and suspended account in one place. Filter by status or main subject, then open a profile to manage it."
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/admin/approvals"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-700"
            >
              <UserCheck className="h-4 w-4" />
              Approvals
            </Link>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void teachersQuery.refetch()}
              loading={teachersQuery.isFetching}
            >
              Refresh
            </Button>
          </div>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-4 dark:border-white/10 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={status}
              onValueChange={(value) => setStatus(value as StatusTab)}
              className="w-full lg:w-auto"
            >
              <TabsList className="w-full overflow-x-auto lg:w-auto">
                {tabs.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value} className="whitespace-nowrap">
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, phone…"
                leftIcon={<Search className="h-4 w-4" />}
                className="h-9 w-full text-xs sm:w-64"
                aria-label="Search teachers"
              />
              <Select
                value={subjectId}
                onChange={(event) => setSubjectId(event.target.value)}
                aria-label="Filter by main subject"
                className="h-9 w-full text-xs sm:w-44"
              >
                <option value="">All subjects</option>
                {mainSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>
              {data ? (
                <>
                  <span className="font-semibold text-slate-800 dark:text-white">{data.total}</span>{" "}
                  teacher{data.total === 1 ? "" : "s"} found
                  {hasFilters ? " with these filters" : ""}
                </>
              ) : (
                "Loading teachers…"
              )}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setStatus("all");
                  setSearch("");
                  setSubjectId("");
                }}
                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                <X className="h-3 w-3" />
                Clear filters
              </button>
            ) : null}
          </div>
        </div>

        {teachersQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="ml-auto h-4 w-24" />
                <Skeleton className="h-8 w-20" />
              </div>
            ))}
          </div>
        ) : teachersQuery.isError ? (
          <div className="p-6">
            <EmptyState
              icon={RefreshCw}
              title="Could not load the directory"
              description={errorMessage(teachersQuery.error)}
              action={
                <Button
                  onClick={() => void teachersQuery.refetch()}
                  leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                  Try again
                </Button>
              }
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No teachers match this view"
              description="Adjust the status, subject, or search filters to find the account you need."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setStatus("all");
                    setSearch("");
                    setSubjectId("");
                  }}
                >
                  Reset filters
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <TR>
                    <TH>Teacher</TH>
                    <TH>Main subject</TH>
                    <TH>Employee ID</TH>
                    <TH>Experience</TH>
                    <TH>Status</TH>
                    <TH className="text-right">Actions</TH>
                  </TR>
                </THead>
                <TBody>
                  {items.map((teacher) => (
                    <TR key={teacher.id}>
                      <TD>
                        <div className="flex items-center gap-3">
                          <Avatar name={teacher.fullName} size="sm" src={teacher.avatarUrl} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-white">
                              {teacher.fullName}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {teacher.email}
                            </p>
                          </div>
                        </div>
                      </TD>
                      <TD>
                        <SubjectBadge subject={teacher.mainSubject} />
                      </TD>
                      <TD>
                        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                          {teacher.employeeCode ?? "—"}
                        </span>
                      </TD>
                      <TD>
                        <span className="text-sm text-slate-600 dark:text-slate-300">
                          {teacher.experienceYears} yr{teacher.experienceYears === 1 ? "" : "s"}
                        </span>
                      </TD>
                      <TD>
                        <StatusBadge status={teacher.status} />
                      </TD>
                      <TD>
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/admin/teachers/${teacher.id}`}
                            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-white/10 dark:hover:text-brand-300"
                            title="View profile"
                            aria-label={`View ${teacher.fullName}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {teacher.status === "pending" ? (
                            <Link
                              to="/admin/approvals"
                              className="rounded-lg p-2 text-amber-500 transition-colors hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-500/10"
                              title="Review application"
                              aria-label={`Review ${teacher.fullName}`}
                            >
                              <UserCheck className="h-4 w-4" />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSuspendTarget(teacher)}
                              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                              title={teacher.status === "suspended" ? "Reactivate" : "Suspend"}
                              aria-label={`${teacher.status === "suspended" ? "Reactivate" : "Suspend"} ${teacher.fullName}`}
                            >
                              {teacher.status === "suspended" ? (
                                <RotateCcw className="h-4 w-4" />
                              ) : (
                                <ShieldOff className="h-4 w-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(teacher);
                              setTemporaryPassword(null);
                              setCopied(false);
                            }}
                            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                            title="Reset password"
                            aria-label={`Reset password for ${teacher.fullName}`}
                          >
                            <KeyRound className="h-4 w-4" />
                          </button>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/5 md:hidden">
              {items.map((teacher) => (
                <div key={teacher.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={teacher.fullName} size="sm" src={teacher.avatarUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {teacher.fullName}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {teacher.email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <SubjectBadge subject={teacher.mainSubject} />
                        <StatusBadge status={teacher.status} />
                        <Badge variant="neutral">{teacher.employeeCode ?? "No employee ID"}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <Link
                      to={`/admin/teachers/${teacher.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 dark:border-white/15 dark:text-slate-300"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(teacher);
                        setTemporaryPassword(null);
                        setCopied(false);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 dark:border-white/15 dark:text-slate-300"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 p-4 dark:border-white/10 sm:flex-row">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Page {data?.page ?? 1} of {data?.totalPages ?? 1} · {data?.total ?? 0} teachers
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(data?.page ?? 1) <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(data?.page ?? 1) >= (data?.totalPages ?? 1)}
                  onClick={() => setPage((value) => value + 1)}
                  rightIcon={<ChevronRight className="h-4 w-4" />}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Dialog
        open={Boolean(suspendTarget)}
        onOpenChange={(open) => {
          if (!open) setSuspendTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {suspendTarget?.status === "suspended" ? "Reactivate teacher" : "Suspend teacher"}
            </DialogTitle>
            <DialogDescription>
              {suspendTarget?.status === "suspended"
                ? `${suspendTarget.fullName} will be able to sign in again immediately.`
                : `${suspendTarget?.fullName} will be signed out of all sessions and blocked from signing in. History is retained.`}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">
            {suspendTarget?.status === "suspended"
              ? "This is a reversible action."
              : "You can reactivate the account from this same directory at any time."}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSuspendTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={suspendTarget?.status === "suspended" ? "primary" : "danger"}
              loading={statusMutation.isPending}
              onClick={() => {
                if (!suspendTarget) return;
                statusMutation.mutate({
                  id: suspendTarget.id,
                  status: suspendTarget.status === "suspended" ? "active" : "suspended",
                });
              }}
            >
              {suspendTarget?.status === "suspended" ? (
                <>
                  <RotateCcw className="h-4 w-4" />
                  Reactivate
                </>
              ) : (
                <>
                  <ShieldOff className="h-4 w-4" />
                  Suspend account
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setResetTarget(null);
            setTemporaryPassword(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              Generate a temporary password for {resetTarget?.fullName}. Existing sessions will be
              signed out.
            </DialogDescription>
          </DialogHeader>

          {temporaryPassword ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Temporary password
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 rounded-xl bg-white px-3 py-2 font-mono text-sm font-semibold text-slate-900 dark:bg-ink-900 dark:text-white">
                  {temporaryPassword}
                </code>
                <Button size="sm" variant="outline" onClick={() => void copyPassword()}>
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
                Share this privately. It will not be shown again after you close this dialog.
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">
              The teacher will use this one-time password to sign in, then change it from their
              profile.
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setResetTarget(null);
                setTemporaryPassword(null);
              }}
            >
              Close
            </Button>
            {!temporaryPassword ? (
              <Button
                loading={resetMutation.isPending}
                onClick={() => resetTarget && resetMutation.mutate(resetTarget.id)}
              >
                <KeyRound className="h-4 w-4" />
                Generate password
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
