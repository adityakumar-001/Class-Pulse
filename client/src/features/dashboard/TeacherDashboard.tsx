import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BookOpenCheck,
  CalendarCheck,
  CalendarRange,
  ClipboardList,
  Clock3,
  MapPin,
  Shuffle,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { TeacherDutyCard } from "@/features/attendance/TeacherDutyCard";
import { SubstitutionStatusBadge } from "@/features/substitutions/SubstitutionStatusBadge";
import { substitutionsApi } from "@/features/substitutions/api";
import { profileApi } from "@/features/profile/api";
import { formatShortDate } from "@/lib/attendance";
import { firstName, formatLongDate, getGreeting } from "@/lib/format";
import { useAuthStore } from "@/stores/authStore";

const quickLinks = [
  {
    to: "/teacher/assignments",
    label: "My assignments",
    description: "Sections, subjects, and weekly load",
    icon: BookOpenCheck,
    phase: "Live now",
  },
  {
    to: "/teacher/timetable",
    label: "My timetable",
    description: "Weekly periods and rooms",
    icon: CalendarRange,
    phase: "Live now",
  },
  {
    to: "/teacher/attendance",
    label: "My attendance",
    description: "Check-ins, duty, and history",
    icon: CalendarCheck,
    phase: "Live now",
  },
  {
    to: "/teacher/substitutions",
    label: "My substitutions",
    description: "Cover requests and fairness reasons",
    icon: Shuffle,
    phase: "Live now",
  },
  {
    to: "/teacher/leaves",
    label: "Leave requests",
    description: "Plan time off in advance",
    icon: ClipboardList,
    phase: "Live now",
  },
];

export function TeacherDashboard() {
  const user = useAuthStore((state) => state.user);
  const profileQuery = useQuery({
    queryKey: ["profile", "me"],
    queryFn: () => profileApi.get(),
  });
  const coverQuery = useQuery({
    queryKey: ["teacher", "substitutions", "dashboard"],
    queryFn: () => substitutionsApi.teacherList(),
    refetchInterval: 60_000,
  });
  const profile = profileQuery.data?.profile;
  const coverItems = (coverQuery.data?.items ?? [])
    .filter((item) => item.status === "pending" || item.status === "accepted")
    .slice(0, 4);
  const memberSince = user
    ? new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(
        new Date(user.createdAt),
      )
    : "—";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={formatLongDate()}
        title={`${getGreeting()}, ${user ? firstName(user.fullName) : "Teacher"}`}
        description="Your duty, assignments, and timetable live here. Check in when you reach campus and keep your weekly teaching load in view."
        actions={<Badge variant="success">Account active</Badge>}
      />

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <TeacherDutyCard className="lg:col-span-2" />

        <Card>
          <CardHeader>
            <CardTitle>My profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center text-center">
              <Avatar name={user?.fullName ?? "Teacher"} size="lg" src={user?.avatarUrl} />
              <p className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                {user?.fullName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                <Badge variant="mint">Teacher · Active</Badge>
                <SubjectBadge subject={profile?.mainSubject} />
              </div>
            </div>

            <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm dark:border-white/10">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Employee ID</dt>
                <dd className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {profile?.employeeCode ?? "Pending"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Main subject</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {profile?.mainSubject?.name ?? "Not assigned"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Phone</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {user?.phone ?? "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Member since</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{memberSince}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Campus</dt>
                <dd className="flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                  <MapPin className="h-3.5 w-3.5 text-brand-500" />
                  Main campus
                </dd>
              </div>
            </dl>

            <Link
              to="/teacher/profile"
              className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
            >
              <UserRound className="h-4 w-4" />
              View profile
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Cover assigned to you</CardTitle>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Pending and accepted periods for the next two weeks.
              </p>
            </div>
            <Badge variant={coverQuery.data?.pendingAcceptance ? "warning" : "mint"}>
              {coverQuery.data?.pendingAcceptance ?? 0} awaiting
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {coverItems.length > 0 ? (
              coverItems.map((item) => (
                <Link
                  key={item.id}
                  to="/teacher/substitutions"
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-white/10 dark:hover:border-brand-400/40 dark:hover:bg-brand-500/5"
                >
                  <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                    <Clock3 className="h-3.5 w-3.5" />
                    <span className="text-[9px] font-bold">P{item.periodNo}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {item.className} {item.sectionName} · {item.subjectName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {formatShortDate(item.dateKey)} · covering {item.absentTeacher.fullName}
                    </p>
                  </div>
                  <SubstitutionStatusBadge status={item.status} />
                </Link>
              ))
            ) : (
              <EmptyState
                icon={Shuffle}
                title="No cover assigned right now"
                description="When a teacher is absent, the fairness engine can assign you a free period. You will see it here instantly."
                action={
                  <Link
                    to="/teacher/substitutions"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                  >
                    Open my substitutions
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How duty works</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3.5">
              {[
                {
                  title: "Check in on campus",
                  text: "Your campus timer starts. Late is based on the school cutoff.",
                },
                {
                  title: "Teach and stay available",
                  text: "Free periods count toward duty; official breaks are deducted.",
                },
                {
                  title: "Reach 6 active hours",
                  text: "Admin can override a missing check-out with a note.",
                },
              ].map((item, index) => (
                <li key={item.title} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {item.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              Fair cover is based on free periods, load, and recency — never favouritism.
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {quickLinks.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              className="group surface flex items-start gap-3.5 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-500/10 dark:text-brand-300">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {link.label}
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-500" />
                </span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                  {link.description}
                </span>
                <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {link.phase}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
