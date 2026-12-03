import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { loginSchema, type LoginInput } from "@classpulse/shared";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { authApi } from "@/features/auth/api";
import { ApiError } from "@/lib/api";
import { homeForRole } from "@/lib/format";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";

const demoEmail = "admin@classpulse.school";
const demoPassword = "Admin@12345";
const showDemo = import.meta.env.DEV;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      setAuth(data.user, data.accessToken);
      toast.success(
        `Welcome back, ${data.user.role === "admin" ? "Admin" : data.user.fullName.split(" ")[0]}`,
        "Your workspace is ready.",
      );
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from && from.startsWith("/") ? from : homeForRole(data.user.role), {
        replace: true,
      });
    },
  });

  const error = mutation.error instanceof ApiError ? mutation.error : null;

  const fillDemo = () => {
    setValue("identifier", demoEmail, { shouldValidate: true });
    setValue("password", demoPassword, { shouldValidate: true });
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in with your school email or linked mobile number. Admin and teacher accounts use the same door."
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          New teacher?{" "}
          <Link
            to="/register"
            className="font-semibold text-brand-600 transition-colors hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4"
        noValidate
      >
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">{error.message}</p>
              {error.code === "ACCOUNT_PENDING" ? (
                <Link to="/pending" className="mt-1 inline-block text-xs font-semibold underline">
                  View approval status
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}

        <Input
          label="Email or mobile number"
          type="text"
          autoComplete="username"
          placeholder="you@school.edu or 98765 43210"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.identifier?.message}
          {...register("identifier")}
        />

        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Your password"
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

        <Button type="submit" className="w-full" size="lg" loading={mutation.isPending}>
          Sign in
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      {showDemo ? (
        <div className="mt-5 rounded-2xl border border-dashed border-brand-300/70 bg-brand-50/60 p-4 dark:border-brand-400/20 dark:bg-brand-500/5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-700 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" />
              Demo admin access
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="text-[11px] font-bold uppercase tracking-wider text-brand-600 underline decoration-brand-300 underline-offset-2 transition-colors hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
            >
              Use demo
            </button>
          </div>
          <p className="mt-2 font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
            {demoEmail}
            <br />
            {demoPassword}
          </p>
        </div>
      ) : null}

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
        Protected by short-lived sessions. Signing in keeps you on this device for 7 days.
      </p>
    </AuthLayout>
  );
}
