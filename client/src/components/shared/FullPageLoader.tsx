import { Activity } from "lucide-react";

export function FullPageLoader({ label = "Loading ClassPulse…" }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-[#f5f6fb] dark:bg-ink-950">
      <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-mint-500 text-white shadow-xl shadow-brand-600/30">
        <Activity className="h-7 w-7" strokeWidth={2.6} />
        <span className="absolute inset-0 animate-ping rounded-2xl bg-brand-500/30" />
      </div>
      <div className="text-center">
        <p className="font-display text-sm font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </p>
        <div className="mx-auto mt-3 h-1 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-brand-500" />
        </div>
      </div>
    </div>
  );
}
