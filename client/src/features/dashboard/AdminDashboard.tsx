import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Circle,
  ClipboardList,
  Layers,
  Shuffle,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { SCHOOL_DAY } from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { adminApi } from "@/features/admin/api";
import { attendanceApi } from "@/features/attendance/api";
import { errorMessage } from "@/lib/errors";
import { formatLongDate, getGreeting, timeAgo } from "@/lib/format";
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
    description: "60 teachers, 48 sections, 11 subjects, 143 quota rules, and the approval queue.",
    status: "done" as const,
    phase: "Phase 2",
  },
  {
    title: "Attendance & duty",
    description: "Daily board, self check-in/out, admin overrides, 6-hour duty, and live updates.",
    status: "done" as const,
    phase: "Phase 3",
  },
  {
    title: "Subject assignments",
    description: "Coverage matrix, teacher eligibility, 36-period load caps, and auto-allocation.",
    status: "done" as const,
    phase: "Phase 4",
  },
  {
    title: "Conflict-free timetables",
    description:
      "48-section weekly grids, versioned drafts, period repair, validation, and publishing.",
    status: "done" as const,
    phase: "Phase 5",
  },
  {
    title: "Substitution cover",
    description:
      "Fair, subject-aware cover ranking with reasons, leave planning, and a live cover board.",
    status: "done" as const,
    phase: "Phase 6",
  },
  {
    title: "Reports & settings",
    description: "Attendance trends, workload exports, and school-wide policy controls.",
    status: "next" as const,
    phase: "Phase 7",
  },
];

const quickActions = [
  {
    to: "/admin/approvals",
    label: "Review approvals",
    description: "Activate new teacher accounts",
    icon: UserCheck,
  },
  {
    to: "/admin/teachers",
    label: "Teacher directory",
    description: "Profiles, subjects, and workload",
    icon: Users,
  },
  {
    to: "/admin/classes",
    label: "Classes & sections",
    description: "Rooms, class teachers, section plans",
    icon: Building2,
  },
  {
    to: "/admin/subjects",
    label: "Subjects & curriculum",
    description: "Weekly quota matrix for 13 levels",
    icon: BookOpen,
  },
  {
    to: "/admin/assignments",
    label: "Subject assignments",
    description: "Coverage matrix and teacher load",
    icon: BookOpenCheck,
  },
  {
    to: "/admin/timetable",
    label: "Timetable studio",
    description: "Generate, repair, validate, publish",
    icon: CalendarRange,
  },
  {
    to: "/admin/attendance",
    label: "Attendance board",
    description: "Present, absent, leave, and duty",
    icon: CalendarCheck,
  },
  {
    to: "/admin/substitutions",
    label: "Substitution board",
    description: "Fair cover with ranked reasons",
    icon: Shuffle,
  },
  {
    to: "/admin/leaves",
    label: "Leave requests",
    description: "Approve leave and trigger cover",
    icon: CalendarDays,
  },
  {
    to: "/admin/audit",
    label: "Audit log",
    description: "Every admin action, time-stamped",
    icon: ClipboardList,
  },
];

export function AdminDashboard() {
  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminApi.overview(),
  });
  const attendanceQuery = useQuery({
    queryKey: ["admin", "attendance", "summary"],
    queryFn: () => attendanceApi.adminSummary(),
    refetchInterval: 60_000,
  });

  const overview = overviewQuery.data;
  const attendance = attendanceQuery.data;
  const completed = setupSteps.filter((step) => step.status === "done").length;
  const maxSubjectCount = Math.max(
    1,
    ...(overview?.bySubject.map((subject) => subject.teacherCount) ?? [1]),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={formatLongDate()}
        title={`${getGreeting()}, Admin`}
        description="Attendance, assignments, timetables, and fair cover are live. Check the board, plan leave, and keep every period covered."
        actions={
          <Badge variant="mint">
            <Sparkles className="h-3 w-3" />
            Phase 6 · Substitutions live
          </Badge>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Teachers"
          value={overview ? overview.teachers.total : <Skeleton className="h-8 w-14" />}
          hint={
            overview
              ? `${overview.teachers.active} active · ${overview.teachers.suspended} suspended`
              : "Loading the staff register…"
          }
          icon={Users}
          tone="brand"
          badge={
            overview ? (
              <Badge variant={overview.teachers.pending > 0 ? "warning" : "success"}>
                {overview.teachers.pending} pending
              </Badge>
            ) : undefined
          }
        />
        <StatCard
          label="Sections"
          value={overview ? overview.masterData.sections : <Skeleton className="h-8 w-12" />}
          hint={
            overview
              ? `${overview.masterData.classLevels} class levels · Pre-Nursery to 10`
              : "Loading class structure…"
          }
          icon={Layers}
          tone="mint"
          badge={<Badge variant="success">Fixed</Badge>}
        />
        <StatCard
          label="Subjects"
          value={overview ? overview.masterData.subjects : <Skeleton className="h-8 w-10" />}
          hint={
            overview
              ? `${overview.masterData.mainSubjects} main · 4 activity · 2 specials`
              : "Loading subject catalogue…"
          }
          icon={BookOpen}
          tone="violet"
          badge={<Badge variant="neutral">13 levels</Badge>}
        />
        <StatCard
          label="Present today"
          value={
            attendance ? (
              `${attendance.summary.present + attendance.summary.late}/${attendance.summary.total}`
            ) : (
              <Skeleton className="h-8 w-16" />
            )
          }
          hint={
            attendance
              ? `${attendance.summary.absent} absent · ${attendance.summary.leave} on leave · ${attendance.summary.notMarked} unmarked`
              : "Loading today's attendance…"
          }
          icon={CalendarCheck}
          tone="amber"
          badge={
            attendance ? (
              <Badge variant={attendance.summary.shortDuty > 0 ? "warning" : "success"}>
                {attendance.summary.shortDuty > 0
                  ? `${attendance.summary.shortDuty} short duty`
                  : "All on target"}
              </Badge>
            ) : undefined
          }
        />
      </div>

      {overviewQuery.isError ? (
        <Card className="flex flex-col items-start justify-between gap-3 border-rose-200 p-4 dark:border-rose-500/20 sm:flex-row sm:items-center">
          <p className="text-sm text-rose-600 dark:text-rose-300">
            {errorMessage(overviewQuery.error)}
          </p>
          <Button variant="outline" size="sm" onClick={() => void overviewQuery.refetch()}>
            Try again
          </Button>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Build progress</CardTitle>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {completed} of {setupSteps.length} milestones complete.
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
              <Badge variant={attendance?.summary.notMarked ? "warning" : "success"}>
                {attendance ? `${attendance.summary.notMarked} unmarked` : "Loading"}
              </Badge>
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
                <p className="text-xs font-medium text-brand-100">
                  Campus day · {overview?.academicYear ?? "—"}
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold">
                  {SCHOOL_DAY.defaultStart} – {SCHOOL_DAY.defaultEnd}
                </p>
                <p className="mt-1 text-[11px] text-brand-200">8 hours · 6 active duty</p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                {
                  label: "Present",
                  value: attendance?.summary.present,
                  tone: "text-emerald-600 dark:text-emerald-400",
                },
                {
                  label: "Absent",
                  value: attendance?.summary.absent,
                  tone: "text-rose-600 dark:text-rose-400",
                },
                {
                  label: "Late",
                  value: attendance?.summary.late,
                  tone: "text-amber-600 dark:text-amber-400",
                },
                {
                  label: "Leave",
                  value: attendance?.summary.leave,
                  tone: "text-teal-600 dark:text-teal-400",
                },
              ].map((item) => (
                <div key={item.label} className="surface-muted px-2 py-2 text-center">
                  <p className={cn("font-display text-lg font-bold", item.tone)}>
                    {item.value ?? "—"}
                  </p>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Instruction</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">8 periods</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Weekly quota</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">48 per section</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Attendance source</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">Self + admin</dd>
              </div>
            </dl>

            {overview && overview.teachers.pending > 0 ? (
              <Link
                to="/admin/approvals"
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5" />
                  {overview.teachers.pending} application
                  {overview.teachers.pending === 1 ? "" : "s"} waiting
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}

            <Link
              to="/admin/attendance"
              className="flex items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2.5 text-xs font-semibold text-brand-800 transition hover:bg-brand-100 dark:border-brand-400/20 dark:bg-brand-500/10 dark:text-brand-200"
            >
              <span className="inline-flex items-center gap-1.5">
                <CalendarCheck className="h-3.5 w-3.5" />
                Open today&apos;s attendance board
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Teachers by main subject</CardTitle>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Active staff distribution across the five core subjects.
              </p>
            </div>
            <CalendarClock className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent className="space-y-3">
            {overviewQuery.isLoading
              ? Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-8 w-full" />
                ))
              : (overview?.bySubject ?? []).map((subject) => (
                  <div key={subject.subjectId}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: subject.color }}
                        />
                        {subject.name}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {subject.teacherCount}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${(subject.teacherCount / maxSubjectCount) * 100}%`,
                          backgroundColor: subject.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Recent registrations</CardTitle>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Newest teacher accounts, newest first.
              </p>
            </div>
            <Link
              to="/admin/teachers"
              className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-1 p-2">
            {overviewQuery.isLoading
              ? Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="m-2 h-12 rounded-xl" />
                ))
              : (overview?.recentTeachers ?? []).map((teacher) => (
                  <Link
                    key={teacher.id}
                    to={`/admin/teachers/${teacher.id}`}
                    className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                  >
                    <Avatar name={teacher.fullName} size="sm" src={teacher.avatarUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {teacher.fullName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {teacher.employeeCode ?? "Awaiting approval"} · {timeAgo(teacher.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge status={teacher.status} />
                      <SubjectBadge subject={teacher.mainSubject} />
                    </div>
                  </Link>
                ))}
            {overview && overview.recentTeachers.length === 0 ? (
              <p className="p-4 text-sm text-slate-500 dark:text-slate-400">
                No teacher accounts yet.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Jump to
          </h2>
          <span className="text-xs text-slate-400">Phase 6 is live · fair cover and leave</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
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
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-slate-300 p-4 dark:border-white/15 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
            <CalendarRange className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Phase 6 is live: fair substitutions and leave planning
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Absences generate cover for remaining periods with an explainable fairness score,
              while leave approval keeps the register and cover in sync.
            </p>
          </div>
        </div>
        <Link
          to="/admin/substitutions"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
        >
          Open the substitution board
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
