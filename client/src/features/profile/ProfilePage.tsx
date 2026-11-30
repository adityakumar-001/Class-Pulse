import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  BriefcaseBusiness,
  Check,
  Copy,
  GraduationCap,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import {
  STAGES,
  STAGE_LABELS,
  changePasswordSchema,
  teacherProfileUpdateSchema,
  type ChangePasswordInput,
  type Stage,
  type TeacherProfileUpdateInput,
} from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { profileApi } from "@/features/profile/api";
import { authApi } from "@/features/auth/api";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { toast } from "@/stores/toastStore";
import { useAuthStore } from "@/stores/authStore";

export function ProfilePage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [copied, setCopied] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["profile", "me"],
    queryFn: () => profileApi.get(),
  });

  const detail = profileQuery.data;

  const form = useForm<
    z.input<typeof teacherProfileUpdateSchema>,
    unknown,
    TeacherProfileUpdateInput
  >({
    resolver: zodResolver(teacherProfileUpdateSchema),
    values: detail
      ? {
          fullName: detail.user.fullName,
          phone: detail.user.phone,
          qualification: detail.profile.qualification,
          experienceYears: detail.profile.experienceYears,
          address: detail.profile.address,
          emergencyContact: detail.profile.emergencyContact,
          bio: detail.profile.bio,
          preferredStages: detail.profile.preferredStages,
        }
      : undefined,
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: TeacherProfileUpdateInput) => profileApi.update(input),
    onSuccess: (result) => {
      toast.success("Profile saved", "Your details are up to date.");
      queryClient.setQueryData(["profile", "me"], result);
      if (currentUser) {
        setUser({
          ...currentUser,
          fullName: result.user.fullName,
          phone: result.user.phone,
        });
      }
      form.reset({
        fullName: result.user.fullName,
        phone: result.user.phone,
        qualification: result.profile.qualification,
        experienceYears: result.profile.experienceYears,
        address: result.profile.address,
        emergencyContact: result.profile.emergencyContact,
        bio: result.profile.bio,
        preferredStages: result.profile.preferredStages,
      });
    },
    onError: (error) => toast.error("Could not save your profile", errorMessage(error)),
  });

  const passwordMutation = useMutation({
    mutationFn: (input: ChangePasswordInput) => {
      const { currentPassword, newPassword } = input;
      return authApi.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword: newPassword,
      });
    },
    onSuccess: () => {
      toast.success("Password updated", "Use your new password the next time you sign in.");
      passwordForm.reset();
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2500);
    },
    onError: (error) => toast.error("Could not change the password", errorMessage(error)),
  });

  const copyEmployeeCode = async () => {
    if (!detail?.profile.employeeCode) return;
    try {
      await navigator.clipboard.writeText(detail.profile.employeeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copy failed", "Select the employee ID and copy it manually.");
    }
  };

  if (profileQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-48 rounded-3xl" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (profileQuery.isError || !detail) {
    return (
      <EmptyState
        icon={RefreshCw}
        title="Could not load your profile"
        description={errorMessage(profileQuery.error)}
        action={<Button onClick={() => void profileQuery.refetch()}>Try again</Button>}
      />
    );
  }

  const { user, profile } = detail;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal · Phase 2"
        title="My profile"
        description="Keep your contact and professional details current. Your main subject and employee ID are managed by the school admin."
        actions={<StatusBadge status={user.status} />}
      />

      <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-brand-700 via-brand-800 to-indigo-950 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-mint-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-brand-400/20 blur-3xl" />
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
              <SubjectBadge subject={profile.mainSubject} />
              {profile.employeeCode ? (
                <button
                  type="button"
                  onClick={() => void copyEmployeeCode()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand-100 ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
                  title="Copy employee ID"
                >
                  {profile.employeeCode}
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              ) : (
                <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-inset ring-amber-300/30">
                  Employee ID pending approval
                </span>
              )}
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
                <GraduationCap className="h-3.5 w-3.5" />
                {profile.qualification || "Qualification not provided"}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-1 sm:gap-2">
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur sm:text-left">
              <p className="text-[10px] uppercase tracking-wider text-brand-200">Experience</p>
              <p className="font-display text-lg font-bold">{profile.experienceYears} yrs</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur sm:text-left">
              <p className="text-[10px] uppercase tracking-wider text-brand-200">Joined</p>
              <p className="font-display text-sm font-bold">
                {formatDate(profile.joiningDate ?? user.createdAt)}
              </p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-brand-500" />
              Personal details
            </CardTitle>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              These details are visible to the school office. Changes are saved immediately.
            </p>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={form.handleSubmit((values) => updateMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full name"
                  error={form.formState.errors.fullName?.message}
                  {...form.register("fullName")}
                />
                <Input
                  label="Mobile number"
                  type="tel"
                  inputMode="numeric"
                  error={form.formState.errors.phone?.message}
                  {...form.register("phone")}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Qualification"
                  placeholder="e.g. M.Sc. Mathematics, B.Ed."
                  error={form.formState.errors.qualification?.message}
                  {...form.register("qualification")}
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
                label="Address"
                leftIcon={<MapPin className="h-4 w-4" />}
                error={form.formState.errors.address?.message}
                {...form.register("address")}
              />

              <Input
                label="Emergency contact"
                type="tel"
                inputMode="numeric"
                placeholder="10-digit number"
                error={form.formState.errors.emergencyContact?.message}
                {...form.register("emergencyContact")}
              />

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
                  htmlFor="profile-bio"
                  className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  About you
                </label>
                <textarea
                  id="profile-bio"
                  rows={3}
                  maxLength={400}
                  placeholder="A short note for the staff directory."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-white/15 dark:bg-white/5 dark:text-white"
                  {...form.register("bio")}
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    form.reset({
                      fullName: user.fullName,
                      phone: user.phone,
                      qualification: profile.qualification,
                      experienceYears: profile.experienceYears,
                      address: profile.address,
                      emergencyContact: profile.emergencyContact,
                      bio: profile.bio,
                      preferredStages: profile.preferredStages,
                    })
                  }
                >
                  Reset
                </Button>
                <Button type="submit" loading={updateMutation.isPending}>
                  <Save className="h-4 w-4" />
                  Save details
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-brand-500" />
                School record
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Employee ID</span>
                <span className="font-mono text-xs font-semibold">
                  {profile.employeeCode ?? "Pending"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Main subject</span>
                <SubjectBadge subject={profile.mainSubject} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Approved on</span>
                <span>{formatDate(profile.approvedAt)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Registered on</span>
                <span>{formatDate(profile.createdAt)}</span>
              </div>
              <div className="rounded-xl border border-dashed border-slate-300 p-3 text-xs leading-relaxed text-slate-500 dark:border-white/15 dark:text-slate-400">
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-brand-500" />
                Main subject and employee ID are controlled by the admin. Ask the school office to
                change them.
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-brand-500" />
                Change password
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={passwordForm.handleSubmit((values) => passwordMutation.mutate(values))}
                className="space-y-3"
                noValidate
              >
                <Input
                  label="Current password"
                  type="password"
                  autoComplete="current-password"
                  error={passwordForm.formState.errors.currentPassword?.message}
                  {...passwordForm.register("currentPassword")}
                />
                <Input
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  error={passwordForm.formState.errors.newPassword?.message}
                  {...passwordForm.register("newPassword")}
                />
                <Input
                  label="Confirm new password"
                  type="password"
                  autoComplete="new-password"
                  error={passwordForm.formState.errors.confirmNewPassword?.message}
                  {...passwordForm.register("confirmNewPassword")}
                />
                <p className="text-[11px] leading-relaxed text-slate-400">
                  At least 8 characters with an uppercase letter, a lowercase letter, and a number.
                </p>
                <Button
                  type="submit"
                  variant="outline"
                  className="w-full"
                  loading={passwordMutation.isPending}
                >
                  {passwordSaved ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-500" />
                      Password updated
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      Update password
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BriefcaseBusiness className="h-4 w-4 text-brand-500" />
                Activity eligibility
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {profile.extraSubjects.length > 0 ? (
                  profile.extraSubjects.map((subject) => (
                    <Badge key={subject.id} variant="neutral">
                      {subject.name}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No activity subjects assigned yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
