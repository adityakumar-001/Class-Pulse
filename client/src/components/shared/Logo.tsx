import { Link } from "react-router-dom";
import { Activity } from "lucide-react";
import { cn } from "@/lib/cn";

export interface LogoProps {
  to?: string;
  compact?: boolean;
  className?: string;
}

export function Logo({ to = "/", compact = false, className }: LogoProps) {
  return (
    <Link
      to={to}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="ClassPulse home"
    >
      <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 via-brand-500 to-mint-500 text-white shadow-lg shadow-brand-600/25 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105">
        <Activity className="h-5 w-5" strokeWidth={2.6} />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-mint-400 ring-2 ring-white dark:ring-ink-950" />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Class<span className="text-brand-600 dark:text-brand-400">Pulse</span>
          </span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            School operations
          </span>
        </span>
      ) : null}
    </Link>
  );
}
