import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Clock3, MailCheck, ShieldCheck, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/shared/Logo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { firstName } from "@/lib/format";

interface PendingState {
  fullName?: string;
  email?: string;
}

const steps = [
  {
    title: "Registration submitted",
    description: "Your details reached the school office.",
    state: "done" as const,
    icon: MailCheck,
  },
  {
    title: "Admin review",
    description: "The admin verifies your profile and approves the account.",
    state: "active" as const,
    icon: Clock3,
  },
  {
    title: "Account activated",
    description: "Sign in with the same email and password to start.",
    state: "upcoming" as const,
    icon: UserCheck,
  },
];

export function PendingPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state as PendingState | null) ?? {};
  const name = state.fullName ? firstName(state.fullName) : "there";

  return (
    <div className="min-h-dvh bg-[#f5f6fb] dark:bg-ink-950">
      <header className="border-b border-slate-200/80 bg-white/70 backdrop-blur-xl dark:border-white/10 dark:bg-ink-950/70">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 sm:px-8">
          <Logo />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="text-center">
          <span className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-600 to-mint-500 text-white shadow-xl shadow-brand-600/25">
            <ShieldCheck className="h-9 w-9" />
            <span className="absolute inset-0 animate-ping rounded-3xl bg-brand-500/20" />
          </span>
          <Badge variant="warning" className="mt-5">
            Awaiting admin approval
          </Badge>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            You&apos;re on the list, {name}.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Your teacher account has been created and is waiting for a school admin to approve it.
            {state.email ? (
              <>
                {" "}
                We&apos;ll activate{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {state.email}
                </span>{" "}
                once the review is complete.
              </>
            ) : (
              " The admin will review your profile shortly."
            )}
          </p>
        </div>

        <div className="surface mt-8 p-6 sm:p-8">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            What happens next
          </h2>
          <ol className="mt-6 space-y-0">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className="relative flex gap-4 pb-7 last:pb-0">
                  {index < steps.length - 1 ? (
                    <span
                      className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-px ${
                        step.state === "done"
                          ? "bg-emerald-300 dark:bg-emerald-500/40"
                          : "bg-slate-200 dark:bg-white/10"
                      }`}
                    />
                  ) : null}
                  <span
                    className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      step.state === "done"
                        ? "bg-emerald-500 text-white"
                        : step.state === "active"
                          ? "bg-brand-600 text-white shadow-lg shadow-brand-600/25"
                          : "bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500"
                    }`}
                  >
                    {step.state === "done" ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </span>
                  <div className="pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {step.title}
                      </p>
                      {step.state === "active" ? (
                        <Badge variant="brand">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
                          In progress
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                      {step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="surface-muted p-4">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Need it faster?</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Contact the school office and share the email you registered with.
            </p>
          </div>
          <div className="surface-muted p-4">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Keep your details ready
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              The admin may call to verify your qualification and phone number.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            variant="primary"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate("/login")}
          >
            Back to sign in
          </Button>
          <Link
            to="/register"
            className="text-sm font-semibold text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            Register a different account
          </Link>
        </div>
      </main>
    </div>
  );
}
