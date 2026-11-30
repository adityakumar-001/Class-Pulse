import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  CalendarCheck,
  CalendarRange,
  ClipboardList,
  Clock3,
  Coffee,
  MapPin,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
} from "lucide-react";
import { SCHOOL_DAY, formatMinutes } from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { profileApi } from "@/features/profile/api";
import { firstName, formatLongDate, getGreeting } from "@/lib/format";
import { useAuthStore } from "@/stores/authStore";

const quickLinks = [
  {
    to: "/teacher/timetable",
    label: "My timetable",
    description: "Weekly periods and rooms",
    icon: CalendarRange,
    phase: "Phase 5",
  },
  {
    to: "/teacher/attendance",
    label: "My attendance",
    description: "Check-ins, duty, and history",
    icon: CalendarCheck,
    phase: "Phase 3",
  },
  {
    to: "/teacher/leave",
    label: "Leave requests",
    description: "Plan time off in advance",
    icon: ClipboardList,
    phase: "Phase 6",
  },
];

export function TeacherDashboard() {
  const user = useAuthStore((state) => state.user);
  const profileQuery = useQuery({
    queryKey: ["profile", "me"],
    queryFn: () => profileApi.get(),
  });
  const profile = profileQuery.data?.profile;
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
        description="Your duty, timetable, and cover will live here. The workspace is ready for the attendance module."
        actions={<Badge variant="success">Account active</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="relative overflow-hidden lg:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-mint-500/10 blur-3xl" />

          <CardHeader className="flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Today&apos;s duty</CardTitle>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Check-in starts at {SCHOOL_DAY.defaultStart}. The campus day is 8 hours.
              </p>
            </div>
            <Badge variant="warning">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Not checked in
            </Badge>
          </CardHeader>

          <CardContent>
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <ProgressRing
                value={0}
                max={SCHOOL_DAY.activeDutyMinutes}
                label="0%"
                sublabel="6h target"
                size={140}
              />

              <div className="w-full flex-1 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="surface-muted p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <Clock3 className="h-3 w-3" />
                      Campus day
                    </div>
                    <p className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {SCHOOL_DAY.defaultStart} – {SCHOOL_DAY.defaultEnd}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {formatMinutes(SCHOOL_DAY.campusMinutes)} on campus
                    </p>
                  </div>
                  <div className="surface-muted p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <Coffee className="h-3 w-3" />
                      Official breaks
                    </div>
                    <p className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {formatMinutes(SCHOOL_DAY.officialBreakMinutes)}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Lunch, recess, prep
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-brand-200/70 bg-brand-50/70 px-3.5 py-2.5 text-xs text-brand-800 dark:border-brand-400/20 dark:bg-brand-500/10 dark:text-brand-200">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  Free periods count as active duty — stay available for cover.
                </div>

                <Button
                  className="w-full"
                  size="lg"
                  disabled
                  leftIcon={<Sun className="h-4 w-4" />}
                >
                  Check in · unlocks in Phase 3
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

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
        <div className="lg:col-span-2">
          <EmptyState
            icon={CalendarRange}
            title="No timetable published yet"
            description="Once the admin assigns subjects and publishes the weekly timetable, your 8-period day will appear here with sections, rooms, and substitutions."
            action={
              <Link
                to="/teacher/timetable"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                Preview timetable workspace
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            }
          />
        </div>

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

      <div className="grid gap-3 sm:grid-cols-3">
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
