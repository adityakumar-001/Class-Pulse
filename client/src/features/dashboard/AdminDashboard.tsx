import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock3,
  Layers,
  Settings,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { SCHOOL_DAY, TOTAL_SECTIONS } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { formatLongDate, getGreeting } from "@/lib/format";
import { cn } from "@/lib/cn";

const setupSteps = [
  {
    title: "Blueprint & decisions",
    description: "Workflows, data model, scheduling rules, and all key decisions are locked.",
    status: "done" as const,
    phase: "Done",
  },
  {
    title: "Secure sign-in",
    description: "Admin seed, teacher registration, refresh sessions, and route guards.",
    status: "done" as const,
    phase: "Phase 1",
  },
  {
    title: "Master data & approvals",
    description: "60 teachers, 48 sections, subject catalogue, and the approval queue.",
    status: "next" as const,
    phase: "Phase 2",
  },
  {
    title: "Attendance & timetables",
    description: "Daily attendance board, duty tracking, timetable generation, and cover.",
    status: "later" as const,
    phase: "Phases 3–6",
  },
];

const quickActions = [
  {
    to: "/admin/approvals",
    label: "Review approvals",
    description: "Activate new teacher accounts",
    icon: UserCheck,
    phase: "Phase 2",
  },
  {
    to: "/admin/teachers",
    label: "Teacher directory",
    description: "Profiles, subjects, and workload",
    icon: Users,
    phase: "Phase 2",
  },
  {
    to: "/admin/timetable",
    label: "Timetable studio",
    description: "Generate and publish the week",
    icon: CalendarRange,
    phase: "Phase 5",
  },
  {
    to: "/admin/settings",
    label: "School settings",
    description: "Bell times, duty target, fairness",
    icon: Settings,
    phase: "Phase 7",
  },
];

export function AdminDashboard() {
  const completed = setupSteps.filter((step) => step.status === "done").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={formatLongDate()}
        title={`${getGreeting()}, Admin`}
        description="The foundation is live. Here is what is ready and what the next build phase unlocks."
        actions={<Badge variant="mint">Phase 1 · Foundation</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Teachers"
          value="—"
          hint="Seed arrives in Phase 2"
          icon={Users}
          tone="brand"
          badge={<Badge variant="neutral">60 planned</Badge>}
        />
        <StatCard
          label="Sections"
          value={TOTAL_SECTIONS}
          hint="Pre-Nursery to Class 10"
          icon={Layers}
          tone="mint"
          badge={<Badge variant="success">Fixed</Badge>}
        />
        <StatCard
          label="Periods / day"
          value={SCHOOL_DAY.periodCount}
          hint="P1 is 40 min; P2–P8 are 30 min"
          icon={CalendarClock}
          tone="violet"
          badge={<Badge variant="neutral">Mon–Sat</Badge>}
        />
        <StatCard
          label="Active duty"
          value="6h"
          hint="Inside an 8-hour campus day"
          icon={Clock3}
          tone="amber"
          badge={<Badge variant="warning">2h breaks</Badge>}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Foundation progress</CardTitle>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Two of four milestones complete.
              </p>
            </div>
            <Badge variant="brand">
              <Sparkles className="h-3 w-3" />
              {completed} of {setupSteps.length}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="mb-6 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-600 to-mint-500 transition-all duration-700"
                style={{ width: `${(completed / setupSteps.length) * 100}%` }}
              />
            </div>

            <ol className="space-y-1">
              {setupSteps.map((step, index) => (
                <li key={step.title} className="relative flex gap-3.5 pb-5 last:pb-0">
                  {index < setupSteps.length - 1 ? (
                    <span className="absolute left-[15px] top-8 h-[calc(100%-1.75rem)] w-px bg-slate-200 dark:bg-white/10" />
                  ) : null}
                  <span
                    className={cn(
                      "relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      step.status === "done"
                        ? "bg-emerald-500 text-white"
                        : step.status === "next"
                          ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                          : "bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500",
                    )}
                  >
                    {step.status === "done" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : step.status === "next" ? (
                      <Sparkles className="h-4 w-4" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {step.title}
                      </p>
                      <Badge
                        variant={
                          step.status === "done"
                            ? "success"
                            : step.status === "next"
                              ? "brand"
                              : "neutral"
                        }
                      >
                        {step.phase}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-500/10 blur-2xl" />
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Today</CardTitle>
              <Badge variant="neutral">No attendance yet</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-800 p-4 text-white">
              <div className="flex h-16 w-16 flex-col items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                <span className="font-display text-2xl font-bold leading-none">
                  {new Date().getDate()}
                </span>
                <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-brand-100">
                  {new Intl.DateTimeFormat("en-IN", { month: "short" }).format(new Date())}
                </span>
              </div>
              <div>
                <p className="text-xs font-medium text-brand-100">Campus day</p>
                <p className="mt-0.5 font-display text-lg font-semibold">
                  {SCHOOL_DAY.defaultStart} – {SCHOOL_DAY.defaultEnd}
                </p>
                <p className="mt-1 text-[11px] text-brand-200">8 hours · 6 active duty</p>
              </div>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Instruction</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">8 periods</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Lunch + breaks</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">2 hours</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Attendance source</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">Self + admin</dd>
              </div>
            </dl>

            <div className="rounded-xl border border-dashed border-slate-300 p-3 text-center dark:border-white/15">
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Live present/absent counts arrive with the attendance module in Phase 3.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Jump to
          </h2>
          <span className="text-xs text-slate-400">Each screen opens a mapped preview</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="group surface flex items-start gap-3.5 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-500/10 dark:text-brand-300">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {action.label}
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-500" />
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    {action.description}
                  </span>
                  <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {action.phase}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <EmptyState
        icon={CalendarCheck}
        title="Attendance is the next big milestone"
        description="Once master data is seeded, the daily board will show present, absent, leave, late, and not-marked teachers — with one-click fair cover for absent classes."
        action={
          <Link
            to="/admin/attendance"
            className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Preview the attendance workspace
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        }
      />
    </div>
  );
}
