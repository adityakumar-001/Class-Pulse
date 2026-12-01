import {
  CircleAlert,
  CircleCheck,
  ShieldCheck,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  TIMETABLE_CONFLICT_LABELS,
  TIMETABLE_DAY_LABELS,
  TIMETABLE_DAY_SHORT_LABELS,
  TIMETABLE_PERIOD_LABELS,
  type TimetableConflict,
  type TimetableValidationReport,
} from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/Table";
import { cn } from "@/lib/cn";

function conflictLocation(conflict: TimetableConflict): string | null {
  const parts: string[] = [];
  if (conflict.sectionName) parts.push(conflict.sectionName);
  if (conflict.subjectName) parts.push(conflict.subjectName);
  if (conflict.teacherName) parts.push(conflict.teacherName);
  if (conflict.dayOfWeek) {
    parts.push(TIMETABLE_DAY_LABELS[conflict.dayOfWeek] ?? `Day ${conflict.dayOfWeek}`);
  }
  if (conflict.periodNo) {
    parts.push(TIMETABLE_PERIOD_LABELS[conflict.periodNo] ?? `P${conflict.periodNo}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

function ConflictList({
  conflicts,
  tone,
}: {
  conflicts: TimetableConflict[];
  tone: "danger" | "warning";
}) {
  if (conflicts.length === 0) return null;

  return (
    <div className="space-y-2">
      {conflicts.map((conflict, index) => (
        <div
          key={`${conflict.code}-${index}`}
          className={cn(
            "flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-xs",
            tone === "danger"
              ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
              : "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200",
          )}
        >
          {tone === "danger" ? (
            <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-semibold">
              {TIMETABLE_CONFLICT_LABELS[conflict.code] ?? conflict.code}
            </p>
            <p className="mt-0.5 leading-relaxed opacity-90">{conflict.message}</p>
            {conflictLocation(conflict) ? (
              <p className="mt-1 text-[10px] font-medium uppercase tracking-wide opacity-70">
                {conflictLocation(conflict)}
              </p>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TimetableValidationPanel({
  validation,
  className,
}: {
  validation: TimetableValidationReport;
  className?: string;
}) {
  const { summary, teacherLoads, hardConflicts, softWarnings } = validation;
  const balanced = teacherLoads.filter((load) => load.overTargetDays.length === 0).length;

  return (
    <div className={cn("space-y-4", className)}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Hard conflicts
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {summary.hardConflicts}
          </p>
          <Badge variant={summary.hardConflicts === 0 ? "success" : "danger"} className="mt-2">
            {summary.hardConflicts === 0 ? "Publishable" : "Blocked"}
          </Badge>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Soft warnings
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {summary.softWarnings}
          </p>
          <Badge variant={summary.softWarnings === 0 ? "success" : "warning"} className="mt-2">
            {summary.softWarnings === 0 ? "None" : "Review"}
          </Badge>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Placed slots
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {summary.placedSlots.toLocaleString("en-IN")}
          </p>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            of {summary.totalSlots.toLocaleString("en-IN")} grid slots
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Balanced teachers
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {balanced}/{teacherLoads.length}
          </p>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            at their exact daily target
          </p>
        </Card>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CircleAlert className="h-4 w-4 text-rose-500" />
              Hard conflicts
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              These checks must all pass before the draft can be published.
            </p>
          </CardHeader>
          <CardContent>
            {hardConflicts.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 px-4 py-5 text-center dark:bg-emerald-500/10">
                <ShieldCheck className="mx-auto h-5 w-5 text-emerald-500" />
                <p className="mt-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                  No hard conflicts
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  Coverage, teacher clashes, quotas, P1, and Saturday rules all pass.
                </p>
              </div>
            ) : (
              <ConflictList conflicts={hardConflicts} tone="danger" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TriangleAlert className="h-4 w-4 text-amber-500" />
              Soft warnings
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Publishable with a review — usually a heavy day or a repeated activity.
            </p>
          </CardHeader>
          <CardContent>
            {softWarnings.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 px-4 py-5 text-center dark:bg-emerald-500/10">
                <CircleCheck className="mx-auto h-5 w-5 text-emerald-500" />
                <p className="mt-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                  No soft warnings
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  Every teacher is on their balanced daily target.
                </p>
              </div>
            ) : (
              <ConflictList conflicts={softWarnings} tone="warning" />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-500" />
            Teacher load report
          </CardTitle>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {teacherLoads.length} teachers · weekly cap {teacherLoads[0]?.weeklyCap ?? 36} periods ·
            daily targets balance weekday and Saturday load.
          </p>
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH>Teacher</TH>
              <TH>Weekly</TH>
              {[1, 2, 3, 4, 5, 6].map((day) => (
                <TH key={day} className="text-center">
                  {TIMETABLE_DAY_SHORT_LABELS[day]}
                </TH>
              ))}
              <TH className="text-center">Max day</TH>
              <TH>Balance</TH>
            </TR>
          </THead>
          <TBody>
            {teacherLoads.map((load) => (
              <TR key={load.teacherId}>
                <TD>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {load.teacherName}
                  </p>
                  <p className="text-[10px] text-slate-400">{load.employeeCode ?? "—"}</p>
                </TD>
                <TD>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {load.periods}
                  </span>
                  <span className="text-[11px] text-slate-400"> / {load.weeklyCap}</span>
                </TD>
                {[1, 2, 3, 4, 5, 6].map((day) => {
                  const value = load.days[day] ?? 0;
                  const target = load.targetDays[day] ?? 0;
                  const over = load.overTargetDays.includes(day);
                  return (
                    <TD key={day} className="text-center">
                      <span
                        className={cn(
                          "inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums",
                          over
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                            : value === 0
                              ? "text-slate-300 dark:text-slate-600"
                              : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300",
                        )}
                        title={`${TIMETABLE_DAY_LABELS[day]}: ${value} periods (target ${target})`}
                      >
                        {value}
                      </span>
                    </TD>
                  );
                })}
                <TD className="text-center font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {load.maxDayLoad}
                </TD>
                <TD>
                  {load.overTargetDays.length === 0 ? (
                    <Badge variant="success" className="text-[10px]">
                      On target
                    </Badge>
                  ) : (
                    <Badge variant="warning" className="text-[10px]">
                      {load.overTargetDays.length} day
                      {load.overTargetDays.length === 1 ? "" : "s"} over
                    </Badge>
                  )}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
