import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Home, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/shared/Logo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export function ForbiddenPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-dvh bg-[#f5f6fb] dark:bg-ink-950">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="mx-auto flex max-w-xl flex-col items-center px-5 py-16 text-center sm:py-24">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400">
          <ShieldX className="h-9 w-9" />
        </span>
        <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.2em] text-rose-500">
          Error 403
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          This door is for a different role
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Your account is active, but it does not have access to this workspace. Use the dashboard
          for your role or contact the school admin.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button leftIcon={<Home className="h-4 w-4" />} onClick={() => navigate("/")}>
            Go to home
          </Button>
          <Button
            variant="outline"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate(-1)}
          >
            Go back
          </Button>
        </div>
        <Link to="/login" className="mt-5 text-sm font-semibold text-brand-600 dark:text-brand-400">
          Sign in with another account
        </Link>
      </main>
    </div>
  );
}
