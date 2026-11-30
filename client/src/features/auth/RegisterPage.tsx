import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { registerSchema, type RegisterInput } from "@classpulse/shared";
import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { authApi } from "@/features/auth/api";
import { publicApi } from "@/features/auth/publicApi";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";

export function RegisterPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const optionsQuery = useQuery({
    queryKey: ["public", "registration-options"],
    queryFn: () => publicApi.registrationOptions(),
    staleTime: 5 * 60_000,
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<z.input<typeof registerSchema>, unknown, RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      qualification: "",
      mainSubjectId: undefined,
      experienceYears: 0,
      preferredStages: [],
      password: "",
      confirmPassword: "",
    },
  });

  const selectedStages = watch("preferredStages") ?? [];

  const mutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (_data, variables) => {
      navigate("/pending", {
        replace: true,
        state: { fullName: variables.fullName, email: variables.email },
      });
    },
  });

  const error = mutation.error instanceof ApiError ? mutation.error : null;
  const options = optionsQuery.data;

  return (
    <AuthLayout
      title="Create your teacher account"
      subtitle="Register with your school details. A school admin will review and activate your account."
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-brand-600 transition-colors hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form
        onSubmit={handleSubmit((values) =>
          mutation.mutate({
            ...values,
            mainSubjectId: values.mainSubjectId || undefined,
            preferredStages: values.preferredStages ?? [],
          }),
        )}
        className="space-y-4"
        noValidate
      >
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="font-medium">{error.message}</p>
          </div>
        ) : null}

        <Input
          label="Full name"
          autoComplete="name"
          placeholder="e.g. Ananya Sharma"
          leftIcon={<UserRound className="h-4 w-4" />}
          error={errors.fullName?.message}
          {...register("fullName")}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@school.edu"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email?.message}
            {...register("email")}
          />
          <Input
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="10-digit number"
            leftIcon={<Phone className="h-4 w-4" />}
            error={errors.phone?.message}
            {...register("phone")}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={control}
            name="mainSubjectId"
            render={({ field }) => (
              <Select
                label="Main subject (optional)"
                value={field.value ?? ""}
                onChange={(event) => field.onChange(event.target.value || undefined)}
                error={errors.mainSubjectId?.message}
                disabled={optionsQuery.isLoading}
              >
                <option value="">
                  {optionsQuery.isLoading ? "Loading subjects…" : "Choose a subject"}
                </option>
                {(options?.mainSubjects ?? []).map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </Select>
            )}
          />
          <Input
            label="Teaching experience (years)"
            type="number"
            min={0}
            max={60}
            leftIcon={<BriefcaseBusiness className="h-4 w-4" />}
            error={errors.experienceYears?.message}
            {...register("experienceYears", { valueAsNumber: true })}
          />
        </div>

        <Input
          label="Qualification (optional)"
          placeholder="e.g. M.Sc. B.Ed."
          leftIcon={<GraduationCap className="h-4 w-4" />}
          error={errors.qualification?.message}
          {...register("qualification")}
        />

        <div>
          <p className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Preferred stages (optional)
          </p>
          <div className="flex flex-wrap gap-2">
            {(options?.stages ?? []).map((stage) => {
              const checked = selectedStages.includes(stage.value);
              return (
                <button
                  key={stage.value}
                  type="button"
                  aria-pressed={checked}
                  onClick={() =>
                    setValue(
                      "preferredStages",
                      checked
                        ? selectedStages.filter((item) => item !== stage.value)
                        : [...selectedStages, stage.value],
                      { shouldValidate: true },
                    )
                  }
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                    checked
                      ? "border-brand-400 bg-brand-50 text-brand-700 shadow-sm dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-200"
                      : "border-slate-200 text-slate-600 hover:border-brand-300 dark:border-white/15 dark:text-slate-300",
                  )}
                >
                  {stage.label}
                </button>
              );
            })}
            {optionsQuery.isLoading
              ? ["Pre-primary", "Primary", "Middle", "Secondary"].map((label) => (
                  <span
                    key={label}
                    className="animate-pulse rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-300 dark:border-white/10 dark:text-slate-600"
                  >
                    {label}
                  </span>
                ))
              : null}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
            The admin can change your subject and stage preferences during review.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            leftIcon={<Lock className="h-4 w-4" />}
            error={errors.password?.message}
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="rounded-lg p-2 text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-white"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            {...register("password")}
          />
          <Input
            label="Confirm password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Repeat password"
            leftIcon={<Lock className="h-4 w-4" />}
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />
        </div>

        <p className="text-[11px] leading-relaxed text-slate-400">
          Use at least 8 characters with one uppercase letter, one lowercase letter, and one number.
        </p>

        <Button type="submit" className="w-full" size="lg" loading={mutation.isPending}>
          Submit registration
          <ArrowRight className="h-4 w-4" />
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-slate-400">
          By registering you agree that the school may verify your details before activation.
        </p>
      </form>
    </AuthLayout>
  );
}
