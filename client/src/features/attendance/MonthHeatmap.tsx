import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import type { AttendanceMonthDay, AttendanceMonthSummary } from "@classpulse/shared";
import { formatMinutes } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import {
  formatDateKeyLabel,
  isCurrentMonth,
  monthKey,
  nextMonth,
  previousMonth,
} from "@/lib/attendance";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dayClasses(day: AttendanceMonthDay): string {
  if (!day.isWorkingDay && !day.isHoliday) {
    return "bg-slate-100/80 text-slate-400 dark:bg-white/[0.03] dark:text-slate-600";
  }
  if (day.isHoliday) {
    return "bg-violet-50 text-violet-500 ring-1 ring-inset ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/20";
  }
  if (day.isFuture) {
    return "border border-dashed border-slate-200 text-slate-300 dark:border-white/10 dark:text-slate-600";
  }
  switch (day.status) {
    case "present":
      return "bg-emerald-500 text-white shadow-sm shadow-emerald-500/20";
    case "late":
      return "bg-amber-400 text-amber-950 shadow-sm shadow-amber-400/20";
    case "half_day":
      return "bg-brand-400 text-white";
    case "leave":
      return "bg-teal-400 text-teal-950";
    case "absent":
      return "bg-rose-500 text-white";
    default:
      return "border border-dashed border-slate-300 text-slate-400 dark:border-white/15 dark:text-slate-500";
  }
}

function dayTitle(day: AttendanceMonthDay): string {
  const parts = [formatDateKeyLabel(day.dateKey)];
  if (day.isHoliday) parts.push(day.holidayName ?? "Holiday");
  else if (!day.isWorkingDay) parts.push("Non-working day");
  else if (day.isFuture) parts.push("Upcoming");
  else if (day.status === "not_marked") parts.push("Not marked");
  else parts.push(`${day.status.replace("_", " ")} · ${formatMinutes(day.dutyMinutes)} duty`);
  if (day.shortDuty) parts.push("Short duty");
  if (day.note) parts.push(day.note);
  return parts.join(" · ");
}

export function MonthHeatmap({
  data,
  onMonthChange,
  loading = false,
}: {
  data: AttendanceMonthSummary;
  onMonthChange: (month: string) => void;
  loading?: boolean;
}) {
  const firstDay = data.days[0];
  const leadingBlanks = firstDay ? (firstDay.dayOfWeek + 6) % 7 : 0;
  const today = monthKey();
  const canGoNext = !isCurrentMonth(data.month);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Attendance heatmap</CardTitle>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {data.monthLabel} · {data.counts.markedDays} of {data.counts.workingDays} working days
            marked
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMonthChange(previousMonth(data.month))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {!isCurrentMonth(data.month) ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onMonthChange(today)}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Today
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            disabled={!canGoNext}
            onClick={() => onMonthChange(nextMonth(data.month))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className={cn("space-y-4", loading ? "opacity-60" : undefined)}>
        <div className="grid grid-cols-7 gap-1.5">
          {weekdays.map((day) => (
            <div
              key={day}
              className="pb-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400"
            >
              {day}
            </div>
          ))}
          {Array.from({ length: leadingBlanks }).map((_, index) => (
            <div key={`blank-${index}`} />
          ))}
          {data.days.map((day) => (
            <div
              key={day.dateKey}
              title={dayTitle(day)}
              className={cn(
                "relative flex aspect-square items-center justify-center rounded-lg text-[11px] font-semibold transition-transform hover:scale-[1.06]",
                dayClasses(day),
                day.dateKey === data.todayDateKey
                  ? "ring-2 ring-brand-500 ring-offset-2 dark:ring-offset-ink-900"
                  : undefined,
                day.shortDuty
                  ? "outline outline-2 outline-offset-1 outline-amber-400/70"
                  : undefined,
              )}
            >
              {Number(day.dateKey.slice(8, 10))}
              {day.isHoliday ? (
                <span className="absolute right-1 top-1 h-1 w-1 rounded-full bg-violet-500" />
              ) : null}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-500 dark:text-slate-400">
          {[
            { label: "Present", className: "bg-emerald-500" },
            { label: "Late", className: "bg-amber-400" },
            { label: "Half day", className: "bg-brand-400" },
            { label: "Leave", className: "bg-teal-400" },
            { label: "Absent", className: "bg-rose-500" },
            { label: "Holiday", className: "bg-violet-400" },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-sm", item.className)} />
              {item.label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border-2 border-amber-400" />
            Short duty
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 dark:border-white/10 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Present", value: data.counts.present },
            { label: "Late", value: data.counts.late },
            { label: "Leave", value: data.counts.leave },
            { label: "Absent", value: data.counts.absent },
            { label: "Duty hours", value: formatMinutes(data.totals.dutyMinutes) },
            {
              label: "Compliance",
              value: `${data.totals.complianceRate}%`,
              badge:
                data.totals.complianceRate >= 90
                  ? ("success" as const)
                  : data.totals.complianceRate >= 75
                    ? ("warning" as const)
                    : ("danger" as const),
            },
          ].map((item) => (
            <div key={item.label} className="surface-muted p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {item.label}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {item.value}
                </p>
                {item.badge ? <Badge variant={item.badge}>Target</Badge> : null}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
