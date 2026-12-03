import { Lock } from "lucide-react";
import {
  TIMETABLE_DAY_SHORT_LABELS,
  TIMETABLE_PERIOD_LABELS,
  type TimetableSlotItem,
} from "@classpulse/shared";
import { cn } from "@/lib/cn";

export type TimetableGridMode = "section" | "teacher";

export interface TimetableGridProps {
  slots: TimetableSlotItem[];
  mode: TimetableGridMode;
  editable?: boolean;
  onSelectSlot?: (slot: TimetableSlotItem) => void;
  className?: string;
}

const days = [1, 2, 3, 4, 5, 6] as const;
const periods = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export function TimetableGrid({
  slots,
  mode,
  editable = false,
  onSelectSlot,
  className,
}: TimetableGridProps) {
  const byCell = new Map<string, TimetableSlotItem>();
  for (const slot of slots) {
    byCell.set(`${slot.dayOfWeek}:${slot.periodNo}`, slot);
  }

  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full min-w-[760px] border-separate border-spacing-1.5">
        <thead>
          <tr>
            <th className="w-12 rounded-lg bg-slate-100 px-2 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:bg-white/5">
              Period
            </th>
            {days.map((day) => (
              <th
                key={day}
                className={cn(
                  "rounded-lg px-2 py-2 text-xs font-bold uppercase tracking-wider",
                  day === 6
                    ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                    : "bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-300",
                )}
              >
                {TIMETABLE_DAY_SHORT_LABELS[day]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((periodNo) => (
            <tr key={periodNo}>
              <th className="rounded-lg bg-slate-50 py-2 text-center text-[11px] font-bold text-slate-500 dark:bg-white/[0.03] dark:text-slate-400">
                {TIMETABLE_PERIOD_LABELS[periodNo]}
              </th>
              {days.map((day) => {
                const slot = byCell.get(`${day}:${periodNo}`);
                if (!slot) {
                  return (
                    <td key={day} className="p-0">
                      <div
                        className={cn(
                          "flex h-[68px] items-center justify-center rounded-xl border border-dashed text-[11px]",
                          mode === "teacher"
                            ? "border-emerald-200/70 bg-emerald-50/40 text-emerald-600/70 dark:border-emerald-500/20 dark:bg-emerald-500/[0.04] dark:text-emerald-300/50"
                            : "border-slate-200 bg-slate-50/60 text-slate-300 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-600",
                        )}
                      >
                        {mode === "teacher" ? "Free" : "—"}
                      </div>
                    </td>
                  );
                }

                const isSpecial = slot.slotType === "special" || slot.slotType === "activity";
                const title =
                  mode === "section"
                    ? `${slot.subjectName} · ${slot.teacherName ?? "No teacher"}${slot.room ? ` · ${slot.room}` : ""}`
                    : `${slot.subjectName} · ${slot.className} ${slot.sectionName}`;

                const content = (
                  <>
                    <span className="flex items-center gap-1">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: slot.subjectColor }}
                      />
                      <span className="truncate text-[12px] font-bold text-slate-900 dark:text-white">
                        {isSpecial ? slot.label || slot.subjectShortName : slot.subjectShortName}
                      </span>
                      {slot.isFixed ? (
                        <Lock className="ml-auto h-2.5 w-2.5 shrink-0 text-slate-400" />
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {mode === "section"
                        ? (slot.teacherName ?? "Unassigned")
                        : `${slot.className} ${slot.sectionName}`}
                    </span>
                  </>
                );

                const cellClass = cn(
                  "h-[68px] w-full overflow-hidden rounded-xl border border-l-[3px] px-2 py-1.5 text-left transition-all",
                  isSpecial
                    ? "border-amber-100 bg-amber-50/60 dark:border-amber-500/15 dark:bg-amber-500/[0.06]"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]",
                  editable &&
                    !slot.isFixed &&
                    "cursor-pointer hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
                );

                return (
                  <td key={day} className="p-0 align-top">
                    {editable && !slot.isFixed && onSelectSlot ? (
                      <button
                        type="button"
                        onClick={() => onSelectSlot(slot)}
                        className={cellClass}
                        style={{ borderLeftColor: slot.subjectColor }}
                        title={`${title} — click to edit`}
                      >
                        {content}
                      </button>
                    ) : (
                      <div
                        className={cellClass}
                        style={{ borderLeftColor: slot.subjectColor }}
                        title={title}
                      >
                        {content}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
