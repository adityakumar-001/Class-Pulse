import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowLeft, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

const highlights = [
  "Self check-in with admin override",
  "Fair substitution scoring, not favouritism",
  "8-period timetable with 6-hour active duty",
];

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh bg-[#f5f6fb] dark:bg-ink-950 lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink-950 p-10 text-white lg:flex lg:flex-col xl:p-14">
        <div className="absolute inset-0 bg-mesh opacity-80" />
        <div className="absolute inset-0 bg-grid opacity-[0.18]" />

        <div className="relative z-10 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-mint-500 shadow-lg shadow-brand-900/40">
            <Activity className="h-5 w-5" strokeWidth={2.6} />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">
            Class<span className="text-brand-300">Pulse</span>
          </span>
        </div>

        <div className="relative z-10 my-auto max-w-lg py-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-brand-100 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-mint-300" />
            Built for 60 teachers · 48 sections
          </span>

          <h2 className="mt-6 font-display text-4xl font-bold leading-[1.15] tracking-tight xl:text-5xl">
            Every period accounted for.
            <span className="mt-1 block bg-gradient-to-r from-brand-300 via-violet-300 to-mint-300 bg-clip-text text-transparent">
              Every teacher treated fairly.
            </span>
          </h2>

          <p className="mt-5 max-w-md text-sm leading-relaxed text-slate-300">
            Attendance, subject allocation, timetables, and substitutions in one calm workspace — so
            the school day runs on evidence, not memory.
          </p>

          <ul className="mt-8 space-y-3">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-400" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
          <ShieldCheck className="h-9 w-9 shrink-0 rounded-xl bg-mint-500/15 p-2 text-mint-300" />
          <div>
            <p className="text-xs font-semibold text-white">Admin-controlled access</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
              Teacher accounts stay pending until a school admin approves them.
            </p>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-10 pt-4 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-7 lg:hidden">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-mint-500 text-white shadow-lg shadow-brand-600/25">
                  <Activity className="h-5 w-5" strokeWidth={2.6} />
                </span>
                <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Class<span className="text-brand-600 dark:text-brand-400">Pulse</span>
                </span>
              </div>
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>

            <div className="mt-7">{children}</div>

            {footer ? <div className="mt-6">{footer}</div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
