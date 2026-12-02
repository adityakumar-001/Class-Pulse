import { FAIRNESS_POLICY, type SubstitutionScoreBreakdown } from "@classpulse/shared";
import { cn } from "@/lib/cn";

const REASON_LABELS: Record<string, string> = {
  teaches_this_subject: "Teaches this subject",
  eligible_activity: "Eligible for this activity",
  free_period: "Free in this period",
  no_cover_yet_this_week: "No cover yet this week",
  load_headroom: "Load headroom",
  already_covering_today: "Already covering today",
  recently_unused: "Not used for cover recently",
  never_used_for_cover: "Never used for cover",
};

const ROWS: Array<{
  key: keyof SubstitutionScoreBreakdown;
  label: string;
  max: number;
  tone: string;
}> = [
  {
    key: "subjectMatch",
    label: "Subject match",
    max: FAIRNESS_POLICY.weights.subjectMatch,
    tone: "bg-brand-500",
  },
  {
    key: "freePeriods",
    label: "Free periods",
    max: FAIRNESS_POLICY.weights.freePeriods,
    tone: "bg-teal-500",
  },
  {
    key: "substitutionsTaken",
    label: "Fewer covers taken",
    max: FAIRNESS_POLICY.weights.substitutionsTaken,
    tone: "bg-violet-500",
  },
  {
    key: "loadRatio",
    label: "Teaching load",
    max: FAIRNESS_POLICY.weights.loadRatio,
    tone: "bg-amber-500",
  },
  {
    key: "recencyPenalty",
    label: "Recency",
    max: FAIRNESS_POLICY.weights.recency,
    tone: "bg-slate-400",
  },
];

export function ScoreBreakdown({
  breakdown,
  reasons,
  className,
}: {
  breakdown: SubstitutionScoreBreakdown;
  reasons?: string[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {ROWS.map((row) => {
        const raw = breakdown[row.key];
        const value = row.key === "recencyPenalty" ? row.max - raw : raw;
        const percent = Math.max(0, Math.min(100, Math.round((value / row.max) * 100)));
        return (
          <div key={row.key}>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">{row.label}</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {value}/{row.max}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
              <div
                className={cn("h-full rounded-full", row.tone)}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      })}
      {reasons && reasons.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {reasons.map((reason) => (
            <span
              key={reason}
              className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300"
            >
              {REASON_LABELS[reason] ?? reason.replaceAll("_", " ")}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
