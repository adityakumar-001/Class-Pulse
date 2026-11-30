import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldOff,
  UserCheck,
  UserRound,
} from "lucide-react";
import {
  ASSIGNMENT_SOURCE_LABELS,
  STAGES,
  STAGE_LABELS,
  teacherUpdateSchema,
  type Stage,
  type TeacherUpdateInput,
} from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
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
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { adminApi } from "@/features/admin/api";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { toast } from "@/stores/toastStore";

export function TeacherDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("overview");
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const detailQuery = useQuery({
    queryKey: ["admin", "teacher", id],
    queryFn: () => adminApi.teacher(id as string),
    enabled: Boolean(id),
  });

  const catalogQuery = useQuery({
    queryKey: ["admin", "catalog"],
    queryFn: () => adminApi.catalog(),
  });

  const detail = detailQuery.data;

  const form = useForm<z.input<typeof teacherUpdateSchema>, unknown, TeacherUpdateInput>({
    resolver: zodResolver(teacherUpdateSchema),
    values: detail
      ? {
          fullName: detail.user.fullName,
          phone: detail.user.phone,
          qualification: detail.profile.qualification,
          experienceYears: detail.profile.experienceYears,
          mainSubjectId: detail.profile.mainSubject?.id ?? null,
          extraSubjectIds: detail.profile.extraSubjects.map((subject) => subject.id),
          preferredStages: detail.profile.preferredStages,
          gender: detail.profile.gender,
          dateOfBirth: detail.profile.dateOfBirth?.slice(0, 10) ?? "",
          joiningDate: detail.profile.joiningDate?.slice(0, 10) ?? "",
          address: detail.profile.address,
          emergencyContact: detail.profile.emergencyContact,
          bio: detail.profile.bio,
        }
      : undefined,
  });

  const updateMutation = useMutation({
    mutationFn: (input: TeacherUpdateInput) => adminApi.updateTeacher(id as string, input),
    onSuccess: (result) => {
      toast.success("Profile saved", `${result.user.fullName}'s details were updated.`);
      queryClient.setQueryData(["admin", "teacher", id], result);
      void queryClient.invalidateQueries({ queryKey: ["admin", "teachers"] });
      setTab("overview");
    },
    onError: (error) => toast.error("Could not save the profile", errorMessage(error)),
  });

  const statusMutation = useMutation({
    mutationFn: (status: "active" | "suspended") =>
      adminApi.updateTeacherStatus(id as string, { status }),
    onSuccess: (result) => {
      toast.success("Account updated", result.message);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      setConfirmSuspend(false);
    },
    onError: (error) => toast.error("Could not update the account", errorMessage(error)),
  });

  const resetMutation = useMutation({
    mutationFn: () => adminApi.resetTeacherPassword(id as string),
    onSuccess: (result) => {
      setTemporaryPassword(result.temporaryPassword ?? null);
      toast.success("Temporary password ready", result.message);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.error("Could not reset the password", errorMessage(error)),
  });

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

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-52 w-full rounded-3xl" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <EmptyState
        icon={RefreshCw}
        title="Teacher not found"
        description={errorMessage(detailQuery.error)}
        action={
          <Link
            to="/admin/teachers"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to directory
          </Link>
        }
      />
    );
  }

  const { user, profile, weeklyLoad } = detail;
  const mainSubjects =
    catalogQuery.data?.subjects.filter((subject) => subject.type === "main") ?? [];
  const extraSubjects =
    catalogQuery.data?.subjects.filter((subject) => subject.type === "extra") ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/admin/teachers"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition-colors hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Teacher directory
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {user.status === "pending" ? (
            <Button
              size="sm"
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate("active")}
            >
              <UserCheck className="h-4 w-4" />
              Approve
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            leftIcon={<KeyRound className="h-3.5 w-3.5" />}
            onClick={() => {
              setResetOpen(true);
              setTemporaryPassword(null);
              setCopied(false);
            }}
          >
            Reset password
          </Button>
          {user.status === "suspended" ? (
            <Button
              size="sm"
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate("active")}
            >
              <RotateCcw className="h-4 w-4" />
              Reactivate
            </Button>
          ) : user.status === "active" ? (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmSuspend(true)}
              leftIcon={<ShieldOff className="h-3.5 w-3.5" />}
            >
              Suspend
            </Button>
          ) : null}
        </div>
      </div>

      <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-brand-700 via-brand-800 to-indigo-950 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-mint-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar
            name={user.fullName}
            size="lg"
            src={user.avatarUrl}
            className="h-20 w-20 text-2xl ring-white/25"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={user.status} />
              <SubjectBadge subject={user.mainSubject} />
              {profile.employeeCode ? (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand-100 ring-1 ring-inset ring-white/15">
                  {profile.employeeCode}
                </span>
              ) : null}
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {user.fullName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-brand-100">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {user.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                {user.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                Joined {formatDate(profile.joiningDate ?? user.createdAt)}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-1 sm:gap-2">
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur sm:text-left">
              <p className="text-[10px] uppercase tracking-wider text-brand-200">Experience</p>
              <p className="font-display text-lg font-bold">{profile.experienceYears} yrs</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur sm:text-left">
              <p className="text-[10px] uppercase tracking-wider text-brand-200">Weekly load</p>
              <p className="font-display text-lg font-bold">
                {weeklyLoad.assignedPeriods}/{weeklyLoad.weeklyCapacity}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur sm:text-left">
              <p className="text-[10px] uppercase tracking-wider text-brand-200">Free periods</p>
              <p className="font-display text-lg font-bold">{weeklyLoad.freePeriods}</p>
            </div>
          </div>
        </div>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full overflow-x-auto sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="edit">Edit profile</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="workload">Workload</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-brand-500" />
                  Contact
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Email
                    </p>
                    <p className="text-slate-700 dark:text-slate-200">{user.email}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Phone
                    </p>
                    <p className="text-slate-700 dark:text-slate-200">{user.phone}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Address
                    </p>
                    <p className="text-slate-700 dark:text-slate-200">
                      {profile.address || "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Emergency contact
                    </p>
                    <p className="text-slate-700 dark:text-slate-200">
                      {profile.emergencyContact || "Not provided"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-brand-500" />
                  Professional
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Main subject
                  </p>
                  <div className="mt-1">
                    <SubjectBadge subject={profile.mainSubject} />
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Qualification
                  </p>
                  <p className="text-slate-700 dark:text-slate-200">
                    {profile.qualification || "Not provided"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Activity subjects
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {profile.extraSubjects.length > 0 ? (
                      profile.extraSubjects.map((subject) => (
                        <Badge key={subject.id} variant="neutral">
                          {subject.name}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">Not assigned</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Preferred stages
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {profile.preferredStages.length > 0 ? (
                      profile.preferredStages.map((stage) => (
                        <Badge key={stage} variant="brand">
                          {STAGE_LABELS[stage]}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">No preference</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BriefcaseBusiness className="h-4 w-4 text-brand-500" />
                  Account
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Status</span>
                  <StatusBadge status={user.status} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Employee ID</span>
                  <span className="font-mono text-xs font-semibold">
                    {profile.employeeCode ?? "Pending"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Applied</span>
                  <span>{formatDate(user.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Approved</span>
                  <span>{formatDate(profile.approvedAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Last sign-in</span>
                  <span>{formatDate(user.lastLoginAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Date of birth</span>
                  <span>{formatDate(profile.dateOfBirth)}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>About</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {profile.bio || "No profile note has been added yet."}
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="edit">
          <Card>
            <CardHeader>
              <CardTitle>Edit teacher profile</CardTitle>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Admin changes are audited. Email and role cannot be changed here.
              </p>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={form.handleSubmit((values) =>
                  updateMutation.mutate({
                    ...values,
                    dateOfBirth: values.dateOfBirth || null,
                    joiningDate: values.joiningDate || null,
                  }),
                )}
                className="space-y-5"
                noValidate
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    error={form.formState.errors.fullName?.message}
                    {...form.register("fullName")}
                  />
                  <Input
                    label="Phone"
                    inputMode="numeric"
                    error={form.formState.errors.phone?.message}
                    {...form.register("phone")}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Controller
                    control={form.control}
                    name="mainSubjectId"
                    render={({ field }) => (
                      <Select
                        label="Main subject"
                        value={field.value ?? ""}
                        onChange={(event) => field.onChange(event.target.value || null)}
                      >
                        <option value="">No main subject</option>
                        {mainSubjects.map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  />
                  <Input
                    label="Experience (years)"
                    type="number"
                    min={0}
                    max={60}
                    error={form.formState.errors.experienceYears?.message}
                    {...form.register("experienceYears", { valueAsNumber: true })}
                  />
                </div>

                <Input
                  label="Qualification"
                  placeholder="e.g. M.Sc. Mathematics, B.Ed."
                  error={form.formState.errors.qualification?.message}
                  {...form.register("qualification")}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Controller
                    control={form.control}
                    name="gender"
                    render={({ field }) => (
                      <Select
                        label="Gender"
                        value={field.value ?? ""}
                        onChange={(event) =>
                          field.onChange(
                            (event.target.value || null) as
                              "female" | "male" | "other" | "prefer_not_to_say" | null,
                          )
                        }
                      >
                        <option value="">Not specified</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="other">Other</option>
                        <option value="prefer_not_to_say">Prefer not to say</option>
                      </Select>
                    )}
                  />
                  <Input
                    label="Date of birth"
                    type="date"
                    error={form.formState.errors.dateOfBirth?.message}
                    {...form.register("dateOfBirth")}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Joining date"
                    type="date"
                    error={form.formState.errors.joiningDate?.message}
                    {...form.register("joiningDate")}
                  />
                  <Input
                    label="Emergency contact"
                    inputMode="numeric"
                    placeholder="10-digit number"
                    error={form.formState.errors.emergencyContact?.message}
                    {...form.register("emergencyContact")}
                  />
                </div>

                <Input
                  label="Address"
                  error={form.formState.errors.address?.message}
                  {...form.register("address")}
                />

                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Activity subject eligibility
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {extraSubjects.map((subject) => (
                      <label
                        key={subject.id}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm transition hover:border-brand-300 dark:border-white/10 dark:hover:border-brand-500/40"
                      >
                        <input
                          type="checkbox"
                          value={subject.id}
                          className="h-4 w-4 accent-brand-600"
                          {...form.register("extraSubjectIds")}
                        />
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: subject.color }}
                        />
                        {subject.name}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Preferred stages
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {STAGES.map((stage: Stage) => (
                      <label
                        key={stage}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm transition hover:border-brand-300 dark:border-white/10 dark:hover:border-brand-500/40"
                      >
                        <input
                          type="checkbox"
                          value={stage}
                          className="h-4 w-4 accent-brand-600"
                          {...form.register("preferredStages")}
                        />
                        {STAGE_LABELS[stage]}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="teacher-bio"
                    className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Profile note
                  </label>
                  <textarea
                    id="teacher-bio"
                    rows={3}
                    maxLength={400}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-white/15 dark:bg-white/5 dark:text-white"
                    {...form.register("bio")}
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      form.reset();
                      setTab("overview");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" loading={updateMutation.isPending}>
                    <Save className="h-4 w-4" />
                    Save changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assignments">
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BookOpenCheck className="h-4 w-4 text-brand-500" />
                  Assigned subjects
                </CardTitle>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {detail.assignments.length} section-subject pair
                  {detail.assignments.length === 1 ? "" : "s"} ·{" "}
                  {weeklyLoad.assignedPeriods} periods/week
                </p>
              </div>
              <Link
                to="/admin/assignments"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                Open workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>

            {detail.assignments.length === 0 ? (
              <CardContent>
                <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center dark:border-white/15">
                  <BookOpenCheck className="mx-auto h-6 w-6 text-slate-300" />
                  <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No subjects assigned
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Assign this teacher from the subject assignment workspace.
                  </p>
                </div>
              </CardContent>
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Class & section</TH>
                    <TH>Subject</TH>
                    <TH>Room</TH>
                    <TH className="text-right">Periods / week</TH>
                    <TH>Source</TH>
                  </TR>
                </THead>
                <TBody>
                  {detail.assignments.map((assignment) => (
                    <TR key={assignment.id}>
                      <TD>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {assignment.className} {assignment.sectionName}
                        </p>
                        <p className="text-[11px] text-slate-400">{assignment.sectionCode}</p>
                      </TD>
                      <TD>
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: assignment.subjectColor }}
                          />
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {assignment.subjectName}
                          </span>
                          <Badge
                            variant={assignment.subjectType === "main" ? "brand" : "mint"}
                            className="text-[10px]"
                          >
                            {assignment.subjectType === "main" ? "Main" : "Activity"}
                          </Badge>
                        </span>
                      </TD>
                      <TD className="text-slate-500 dark:text-slate-400">
                        {assignment.room || "—"}
                      </TD>
                      <TD className="text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                        {assignment.weeklyPeriods}
                      </TD>
                      <TD>
                        <Badge
                          variant={assignment.source === "manual" ? "warning" : "neutral"}
                          className="text-[10px]"
                        >
                          {ASSIGNMENT_SOURCE_LABELS[assignment.source]}
                        </Badge>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="workload">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="flex flex-col items-center justify-center p-6">
              <ProgressRing
                value={weeklyLoad.assignedPeriods}
                max={weeklyLoad.maxPeriodsPerWeek}
                label={`${weeklyLoad.assignedPeriods}`}
                sublabel={`of ${weeklyLoad.maxPeriodsPerWeek} teaching cap`}
              />
              <p className="mt-4 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {weeklyLoad.freePeriods} free slots out of {weeklyLoad.weeklyCapacity} each week.
                Free periods stay available for prep, duty, and fair cover.
              </p>
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Weekly workload</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    label: "Assigned teaching",
                    value: weeklyLoad.assignedPeriods,
                    color: "bg-brand-500",
                  },
                  {
                    label: "Substitutions",
                    value: weeklyLoad.substitutionPeriods,
                    color: "bg-amber-500",
                  },
                  {
                    label: "Free / prep",
                    value: weeklyLoad.freePeriods,
                    color: "bg-mint-500",
                  },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {row.value} periods
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full ${row.color}`}
                        style={{
                          width: `${Math.min(100, (row.value / weeklyLoad.weeklyCapacity) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}

                <div className="border-t border-slate-100 pt-4 dark:border-white/10">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Subject split
                  </p>
                  {detail.assignments.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No subject load yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {[
                        ...detail.assignments
                          .reduce((map, assignment) => {
                            const current = map.get(assignment.subjectId) ?? {
                              id: assignment.subjectId,
                              name: assignment.subjectName,
                              color: assignment.subjectColor,
                              periods: 0,
                              sections: 0,
                            };
                            current.periods += assignment.weeklyPeriods;
                            current.sections += 1;
                            map.set(assignment.subjectId, current);
                            return map;
                          }, new Map<string, { id: string; name: string; color: string; periods: number; sections: number }>())
                          .values(),
                      ]
                        .sort((a, b) => b.periods - a.periods)
                        .map((subject) => (
                          <div
                            key={subject.id}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: subject.color }}
                              />
                              <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                                {subject.name}
                              </span>
                              <span className="shrink-0 text-[10px] text-slate-400">
                                {subject.sections} sec
                              </span>
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                              {subject.periods}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
                  <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-500" />
                  Teaching stays within the {weeklyLoad.maxPeriodsPerWeek}-period cap. Substitution
                  history and fairness arrive with Phase 6.
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={confirmSuspend} onOpenChange={setConfirmSuspend}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspend {user.fullName}?</DialogTitle>
            <DialogDescription>
              The teacher will be signed out of every session and blocked from signing in. Their
              history and employee ID are retained.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmSuspend(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate("suspended")}
            >
              <ShieldOff className="h-4 w-4" />
              Suspend account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              Generate a temporary password for {user.fullName}. Existing sessions will be signed
              out.
            </DialogDescription>
          </DialogHeader>
          {temporaryPassword ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Temporary password
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 rounded-xl bg-white px-3 py-2 font-mono text-sm font-semibold dark:bg-ink-900 dark:text-white">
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
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">
              The password is shown once. Share it privately with the teacher.
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              Close
            </Button>
            {!temporaryPassword ? (
              <Button loading={resetMutation.isPending} onClick={() => resetMutation.mutate()}>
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
