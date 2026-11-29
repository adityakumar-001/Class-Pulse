import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  Clock3,
  GraduationCap,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import { SCHOOL_DAY, TOTAL_SECTIONS } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Logo } from "@/components/shared/Logo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

const features = [
  {
    icon: CalendarCheck,
    title: "Attendance without arguments",
    description:
      "Teachers self check-in and out; admins see the daily board and can override with a note. One record per teacher per date.",
    tone: "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300",
  },
  {
    icon: CalendarRange,
    title: "A timetable that fits",
    description:
      "8 periods a day across 48 sections, with P1 reserved for a main subject and Saturday Yoga/PT built in.",
    tone: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300",
  },
  {
    icon: Shuffle,
    title: "Cover that feels fair",
    description:
      "Substitutes are ranked by subject match, free periods, current load, past covers, and recency — with the reason shown.",
    tone: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
  },
  {
    icon: BookOpenCheck,
    title: "Subjects, clearly owned",
    description:
      "Five main subjects and four activity subjects per section, with coverage gaps surfaced before publishing.",
    tone: "bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300",
  },
  {
    icon: Clock3,
    title: "Duty that adds up",
    description:
      "An 8-hour campus day with 6 hours of active duty. Official breaks are deducted; free periods still count.",
    tone: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300",
  },
  {
    icon: BarChart3,
    title: "Reports that settle debates",
    description:
      "Workload, fairness distribution, attendance trends, and coverage — all traceable to the records behind them.",
    tone: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300",
  },
];

const steps = [
  {
    number: "01",
    title: "Approve your staff",
    description:
      "Teachers self-register with their details. The admin reviews and activates accounts from one queue.",
    icon: Users,
    tag: "Onboarding",
  },
  {
    number: "02",
    title: "Publish the week",
    description:
      "Assign the five main subjects, add activities, then generate a conflict-checked timetable for every section.",
    icon: CalendarClock,
    tag: "Timetable",
  },
  {
    number: "03",
    title: "Cover absences fairly",
    description:
      "Mark an absence and the engine ranks available teachers, explains the choice, and updates everyone live.",
    icon: Shuffle,
    tag: "Substitutions",
  },
];

const adminPoints = [
  "Approve, suspend, and reset teacher accounts",
  "See present, absent, leave, and late at a glance",
  "Generate and publish the weekly timetable",
  "Review every substitution score and reason",
];

const teacherPoints = [
  "Check in and out from any phone",
  "See today's periods, rooms, and cover duties",
  "Accept substitutions with full context",
  "Track active duty against the 6-hour target",
];

const previewNav = [
  { icon: LayoutDashboard, active: true },
  { icon: CalendarCheck, active: false },
  { icon: Users, active: false },
  { icon: BookOpenCheck, active: false },
  { icon: BarChart3, active: false },
  { icon: Settings, active: false },
];

const previewPeriods = [
  { time: "10:30", subject: "English", section: "7-A", color: "bg-violet-500", initials: "AS" },
  { time: "11:00", subject: "Mathematics", section: "9-B", color: "bg-brand-500", initials: "RK" },
  { time: "11:30", subject: "Library", section: "4-C", color: "bg-lime-500", initials: "MP" },
];

function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-lg">
      <div className="absolute -inset-8 rounded-[3rem] bg-gradient-to-tr from-brand-500/20 via-violet-500/10 to-mint-500/20 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 24, rotate: 1.2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.7, delay: 0.15, ease: "easeOut" }}
        className="surface relative overflow-hidden p-3 shadow-2xl sm:p-4"
      >
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="mx-auto rounded-md bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-400">
            Admin · Today
          </span>
          <span className="h-4 w-4 rounded-full bg-gradient-to-br from-brand-500 to-mint-500" />
        </div>

        <div className="mt-3 flex gap-2.5">
          <div className="hidden w-12 flex-col items-center gap-1.5 rounded-xl bg-ink-900 p-1.5 sm:flex">
            <span className="mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-mint-500 text-white">
              <Activity className="h-3.5 w-3.5" />
            </span>
            {previewNav.map((item, index) => {
              const Icon = item.icon;
              return (
                <span
                  key={index}
                  className={
                    item.active
                      ? "flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500 text-white"
                      : "flex h-7 w-7 items-center justify-center rounded-lg text-slate-500"
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
              );
            })}
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-400">
                  {new Intl.DateTimeFormat("en-IN", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                  }).format(new Date())}
                </p>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Good morning, Admin
                </p>
              </div>
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[8px] font-bold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
                LIVE
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="rounded-lg bg-emerald-50 p-2 dark:bg-emerald-500/10">
                <p className="text-[8px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
                  Present
                </p>
                <p className="font-display text-base font-bold text-emerald-700 dark:text-emerald-200">
                  52
                </p>
              </div>
              <div className="rounded-lg bg-rose-50 p-2 dark:bg-rose-500/10">
                <p className="text-[8px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-300">
                  Absent
                </p>
                <p className="font-display text-base font-bold text-rose-700 dark:text-rose-200">
                  3
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-500/10">
                <p className="text-[8px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                  Covered
                </p>
                <p className="font-display text-base font-bold text-amber-700 dark:text-amber-200">
                  4
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-brand-200/60 bg-brand-50/60 p-2.5 dark:border-brand-400/20 dark:bg-brand-500/5">
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                  Now · Period 3
                </p>
                <span className="rounded bg-white px-1.5 py-0.5 text-[8px] font-bold text-brand-600 shadow-sm dark:bg-white/10 dark:text-brand-200">
                  Covered
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                Science · 6-B <span className="font-normal text-slate-400">· Room 204</span>
              </p>
              <p className="text-[9px] text-slate-500 dark:text-slate-400">
                Cover: R. Khan · subject match · 2 free periods
              </p>
            </div>

            <div className="space-y-1">
              {previewPeriods.map((period) => (
                <div
                  key={period.time}
                  className="flex items-center gap-2 rounded-lg border border-slate-100 px-2 py-1.5 dark:border-white/5"
                >
                  <span className="w-8 text-[9px] font-semibold tabular-nums text-slate-400">
                    {period.time}
                  </span>
                  <span className={`h-1.5 w-1.5 rounded-full ${period.color}`} />
                  <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                    {period.subject}
                    <span className="ml-1 font-normal text-slate-400">{period.section}</span>
                  </span>
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-[7px] font-bold text-slate-500 dark:bg-white/10 dark:text-slate-300">
                    {period.initials}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      <div className="absolute -right-4 -top-7 hidden animate-float-slow rounded-2xl border border-white/70 bg-white/90 p-3 shadow-xl backdrop-blur sm:block dark:border-white/10 dark:bg-ink-800/90">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint-500/15 text-mint-600 dark:text-mint-300">
            <Wand2 className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Fair cover
            </p>
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Score 92<span className="text-[9px] font-medium text-slate-400">/100</span>
            </p>
          </div>
        </div>
        <div className="mt-2 h-1 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
          <div className="h-full w-[92%] rounded-full bg-mint-500" />
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? false : ("hidden" as const);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#f5f6fb] dark:bg-ink-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-[#f5f6fb]/80 backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 dark:text-slate-300 md:flex">
            <a
              href="#features"
              className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
            >
              Features
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
            >
              How it works
            </a>
            <a
              href="#roles"
              className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
            >
              Roles
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/login"
              className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline-flex dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition-all hover:bg-brand-700 active:scale-[0.985]"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-mesh opacity-80" />
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" />

        <div className="relative mx-auto max-w-7xl px-5 pb-20 pt-14 sm:px-8 lg:pt-20">
          <div className="grid items-center gap-14 lg:grid-cols-[1.02fr_.98fr]">
            <motion.div
              initial={reveal}
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: 0.09 } },
              }}
            >
              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
                }}
              >
                <Badge variant="brand" className="px-3 py-1 text-[11px]">
                  <Sparkles className="h-3.5 w-3.5" />
                  School operations, in rhythm
                </Badge>
              </motion.div>

              <motion.h1
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  show: { opacity: 1, y: 0, transition: { duration: 0.55 } },
                }}
                className="mt-5 font-display text-4xl font-bold leading-[1.08] tracking-tight text-slate-900 dark:text-white sm:text-5xl xl:text-[3.45rem]"
              >
                Run the school day on <span className="text-gradient">evidence, not memory.</span>
              </motion.h1>

              <motion.p
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  show: { opacity: 1, y: 0, transition: { duration: 0.55 } },
                }}
                className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300"
              >
                ClassPulse brings teacher attendance, subject allocation, timetables, and fair
                substitutions into one workspace built for {TOTAL_SECTIONS} sections and 60
                teachers.
              </motion.p>

              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  show: { opacity: 1, y: 0, transition: { duration: 0.55 } },
                }}
                className="mt-7 flex flex-col gap-3 sm:flex-row"
              >
                <Link
                  to="/register"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition-all hover:bg-brand-700 active:scale-[0.985]"
                >
                  Create teacher account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/70 px-6 text-sm font-semibold text-slate-700 backdrop-blur transition-all hover:border-slate-300 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <ShieldCheck className="h-4 w-4 text-brand-500" />
                  Admin sign in
                </Link>
              </motion.div>

              <motion.ul
                variants={{
                  hidden: { opacity: 0 },
                  show: { opacity: 1, transition: { duration: 0.6, delay: 0.1 } },
                }}
                className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                {["No spreadsheets", "Fair by design", "Works on mobile"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-mint-500" />
                    {item}
                  </li>
                ))}
              </motion.ul>
            </motion.div>

            <DashboardPreview />
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200/70 bg-white/60 dark:border-white/5 dark:bg-white/[0.02]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-slate-200/70 px-5 dark:divide-white/5 sm:px-8 md:grid-cols-4 md:divide-x">
          {[
            { value: `${TOTAL_SECTIONS}`, label: "sections, Pre-Nursery to Class 10" },
            { value: `${SCHOOL_DAY.periodCount}`, label: "periods in every school day" },
            { value: "6h", label: "active duty inside an 8-hour day" },
            { value: "4", label: "signals behind every fair cover" },
          ].map((stat, index) => (
            <div
              key={stat.label}
              className={`px-2 py-6 text-center md:px-6 ${index > 1 ? "border-t border-slate-200/70 dark:border-white/5 md:border-t-0" : ""}`}
            >
              <p className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {stat.value}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="neutral">
              <Wand2 className="h-3 w-3" />
              One calm workspace
            </Badge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Built around the way a school day actually moves
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Every feature is tied to a rule in the blueprint — no orphan screens, no spreadsheet
              handoffs.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={reveal}
                  whileInView="show"
                  viewport={{ once: true, margin: "-60px" }}
                  variants={{
                    hidden: { opacity: 0, y: 18 },
                    show: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.45, delay: index * 0.04 },
                    },
                  }}
                  className="surface group p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-glow"
                >
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${feature.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    {feature.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="workflow"
        className="border-y border-slate-200/70 bg-white/50 py-20 dark:border-white/5 dark:bg-white/[0.02]"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <Badge variant="mint">
                <Clock3 className="h-3 w-3" />
                Three moves
              </Badge>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                From registration to fair cover
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              The same loop every week: staff ready, timetable published, absences covered without
              guesswork.
            </p>
          </div>

          <div className="relative mt-10 grid gap-4 lg:grid-cols-3">
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-16 hidden h-px bg-gradient-to-r from-brand-200 via-mint-300 to-brand-200 lg:block dark:from-brand-500/20 dark:via-mint-500/20 dark:to-brand-500/20" />
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.number}
                  initial={reveal}
                  whileInView="show"
                  viewport={{ once: true, margin: "-60px" }}
                  variants={{
                    hidden: { opacity: 0, y: 18 },
                    show: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.45, delay: index * 0.08 },
                    },
                  }}
                  className="surface relative p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-4xl font-extrabold tracking-tight text-slate-200 dark:text-white/10">
                      {step.number}
                    </span>
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    {step.description}
                  </p>
                  <Badge variant="neutral" className="mt-4">
                    {step.tag}
                  </Badge>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="roles" className="py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="brand">
              <Users className="h-3 w-3" />
              Two roles, one source of truth
            </Badge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              The right view for the right job
            </h2>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            <motion.div
              initial={reveal}
              whileInView="show"
              viewport={{ once: true, margin: "-60px" }}
              variants={{
                hidden: { opacity: 0, y: 20 },
                show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
              }}
              className="relative overflow-hidden rounded-3xl bg-ink-950 p-7 text-white shadow-2xl sm:p-9"
            >
              <div className="pointer-events-none absolute inset-0 bg-mesh opacity-70" />
              <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-brand-500/20 blur-3xl" />
              <div className="relative">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-brand-200 backdrop-blur">
                  <ShieldCheck className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-display text-2xl font-bold tracking-tight">
                  Admin console
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
                  Approve staff, publish the timetable, resolve coverage, and see the evidence
                  behind every number.
                </p>
                <ul className="mt-6 space-y-2.5">
                  {adminPoints.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm text-slate-200">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-400" />
                      {point}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/login"
                  className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-slate-900 transition-all hover:bg-slate-100 active:scale-[0.985]"
                >
                  Open admin console
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={reveal}
              whileInView="show"
              viewport={{ once: true, margin: "-60px" }}
              variants={{
                hidden: { opacity: 0, y: 20 },
                show: { opacity: 1, y: 0, transition: { duration: 0.5, delay: 0.08 } },
              }}
              className="surface relative overflow-hidden p-7 sm:p-9"
            >
              <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-mint-500/10 blur-3xl" />
              <div className="relative">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-500/10 text-mint-600 dark:text-mint-300">
                  <GraduationCap className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Teacher workspace
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  A focused day view: check in, see your periods, accept cover, and know exactly
                  where your duty stands.
                </p>
                <ul className="mt-6 space-y-2.5">
                  {teacherPoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-500" />
                      {point}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/register"
                  className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.985] dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  Create teacher account
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="pb-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-950 px-6 py-12 text-white shadow-2xl shadow-brand-900/30 sm:px-12">
            <div className="pointer-events-none absolute inset-0 bg-grid opacity-20" />
            <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-mint-400/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-violet-400/20 blur-3xl" />

            <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <Badge className="border border-white/15 bg-white/10 text-white ring-white/10">
                  <Sparkles className="h-3 w-3" />
                  Phase 1 is live
                </Badge>
                <h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Ready to run the week on evidence?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-brand-100">
                  Create an account, sign in as the demo admin, and watch the workspace come
                  together phase by phase.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/register"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-brand-700 transition-all hover:bg-brand-50 active:scale-[0.985]"
                >
                  Create account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 text-sm font-semibold text-white backdrop-blur transition-all hover:bg-white/10 active:scale-[0.985]"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/70 bg-white/50 py-10 dark:border-white/5 dark:bg-white/[0.02]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Attendance, timetables, subject allocation, and fair substitutions — one calm place
              for a busy school.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <a
              href="#features"
              className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
            >
              Features
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
            >
              How it works
            </a>
            <Link
              to="/login"
              className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
            >
              Register
            </Link>
          </div>
        </div>
        <div className="mx-auto mt-8 flex max-w-7xl flex-col gap-2 border-t border-slate-200/70 px-5 pt-5 text-[11px] text-slate-400 dark:border-white/5 sm:px-8 md:flex-row md:items-center md:justify-between">
          <p>© 2026 ClassPulse. Built for the school day.</p>
          <p className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-mint-500" />
            Phase 1 · Foundation &amp; secure sign-in
          </p>
        </div>
      </footer>
    </div>
  );
}
