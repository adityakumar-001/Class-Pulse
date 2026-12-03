import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  Scale,
  Shuffle,
  Timer,
} from "lucide-react";
import { addDaysToDateKey, dateKeyDayOfWeek, getAcademicYear, toDateKey } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { AttendancePanel } from "@/features/reports/AttendancePanel";
import { CoveragePanel } from "@/features/reports/CoveragePanel";
import { DutyPanel } from "@/features/reports/DutyPanel";
import { FairnessPanel } from "@/features/reports/FairnessPanel";
import { SubstitutionsPanel } from "@/features/reports/SubstitutionsPanel";
import { WorkloadPanel } from "@/features/reports/WorkloadPanel";
import type { ReportFilters } from "@/features/reports/api";

type ReportTab = "attendance" | "substitutions" | "duty" | "workload" | "fairness" | "coverage";

function mondayOf(dateKey: string): string {
  return addDaysToDateKey(dateKey, -((dateKeyDayOfWeek(dateKey) + 6) % 7));
}

const tabMeta: Array<{
  value: ReportTab;
  label: string;
  icon: typeof BarChart3;
  needsRange: boolean;
  needsWeek: boolean;
  needsYear?: boolean;
}> = [
  {
    value: "attendance",
    label: "Attendance",
    icon: CalendarDays,
    needsRange: true,
    needsWeek: false,
  },
  {
    value: "substitutions",
    label: "Substitutions",
    icon: Shuffle,
    needsRange: true,
    needsWeek: false,
  },
  { value: "duty", label: "Duty", icon: Timer, needsRange: true, needsWeek: false },
  { value: "workload", label: "Workload", icon: BarChart3, needsRange: false, needsWeek: true },
  { value: "fairness", label: "Fairness", icon: Scale, needsRange: false, needsWeek: true },
  {
    value: "coverage",
    label: "Coverage",
    icon: ClipboardCheck,
    needsRange: false,
    needsWeek: false,
    needsYear: true,
  },
];

export function ReportsPage() {
  const today = toDateKey();
  const [tab, setTab] = useState<ReportTab>("attendance");
  const [from, setFrom] = useState(addDaysToDateKey(today, -29));
  const [to, setTo] = useState(today);
  const [weekStart, setWeekStart] = useState(mondayOf(today));
  const [academicYear, setAcademicYear] = useState(getAcademicYear());
  const active = tabMeta.find((entry) => entry.value === tab) ?? tabMeta[0]!;

  const filters = useMemo<ReportFilters>(
    () => ({
      from: active.needsRange ? from : undefined,
      to: active.needsRange ? to : undefined,
      weekStart: active.needsWeek ? weekStart : undefined,
      academicYear: active.needsYear ? academicYear : undefined,
    }),
    [active, from, to, weekStart, academicYear],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations · Phase 7"
        title="Reports & insights"
        description="Attendance, duty, workload, cover, and fairness across the school — every table exports to CSV for the office."
        actions={<Badge variant="mint">6 live reports</Badge>}
      />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            {active.needsRange ? (
              <>
                <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  From
                  <Input
                    type="date"
                    value={from}
                    max={to}
                    onChange={(event) => setFrom(event.target.value)}
                    className="h-9 w-40 text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  To
                  <Input
                    type="date"
                    value={to}
                    min={from}
                    onChange={(event) => setTo(event.target.value)}
                    className="h-9 w-40 text-xs"
                  />
                </label>
                <div className="flex items-center gap-1.5 pb-1">
                  {[
                    { label: "7 days", days: 7 },
                    { label: "30 days", days: 30 },
                    { label: "90 days", days: 90 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => {
                        setTo(today);
                        setFrom(addDaysToDateKey(today, -(preset.days - 1)));
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:border-brand-300 hover:text-brand-700 dark:border-white/10 dark:text-slate-300 dark:hover:border-brand-500/40"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {active.needsWeek ? (
              <>
                <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Week starting
                  <Input
                    type="date"
                    value={weekStart}
                    onChange={(event) => setWeekStart(event.target.value)}
                    className="h-9 w-44 text-xs"
                  />
                </label>
                <Button
                  variant="outline"
                  size="sm"
                  className="mb-0.5 h-9"
                  leftIcon={<CalendarRange className="h-3.5 w-3.5" />}
                  onClick={() => setWeekStart(mondayOf(toDateKey()))}
                >
                  This week
                </Button>
              </>
            ) : null}

            {active.needsYear ? (
              <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Academic year
                <Input
                  value={academicYear}
                  onChange={(event) => setAcademicYear(event.target.value)}
                  placeholder="2026-27"
                  className="h-9 w-36 text-xs"
                />
              </label>
            ) : null}
          </div>

          <p className="max-w-xs text-[11px] leading-relaxed text-slate-400">
            Filters apply to the active tab only. CSV exports include every row in the selected
            range, not just the page.
          </p>
        </div>
      </Card>

      <Tabs value={tab} onValueChange={(value) => setTab(value as ReportTab)}>
        <TabsList className="no-scrollbar max-w-full overflow-x-auto">
          {tabMeta.map((entry) => {
            const Icon = entry.icon;
            return (
              <TabsTrigger key={entry.value} value={entry.value}>
                <Icon className="mr-1.5 h-3.5 w-3.5" />
                {entry.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="attendance">
          <AttendancePanel filters={filters} />
        </TabsContent>
        <TabsContent value="substitutions">
          <SubstitutionsPanel filters={filters} />
        </TabsContent>
        <TabsContent value="duty">
          <DutyPanel filters={filters} />
        </TabsContent>
        <TabsContent value="workload">
          <WorkloadPanel filters={filters} />
        </TabsContent>
        <TabsContent value="fairness">
          <FairnessPanel filters={filters} />
        </TabsContent>
        <TabsContent value="coverage">
          <CoveragePanel filters={filters} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
