import { Route, Routes } from "react-router-dom";
import {
  BarChart3,
  BookOpenCheck,
  CalendarCheck,
  CalendarRange,
  ClipboardList,
  Settings,
  Shuffle,
  UserCheck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { TeacherShell } from "@/components/layout/TeacherShell";
import { AdminDashboard } from "@/features/dashboard/AdminDashboard";
import { TeacherDashboard } from "@/features/dashboard/TeacherDashboard";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { PendingPage } from "@/features/auth/PendingPage";
import { ComingSoon, type ComingSoonProps } from "@/features/placeholder/ComingSoon";
import { LandingPage } from "@/pages/LandingPage";
import { ForbiddenPage } from "@/pages/ForbiddenPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { GuestOnly, RequireAuth } from "./guards";

interface SoonRoute extends ComingSoonProps {
  path: string;
  icon: LucideIcon;
}

const adminSoonRoutes: SoonRoute[] = [
  {
    path: "approvals",
    title: "Teacher approvals",
    phase: "Phase 2",
    icon: UserCheck,
    description:
      "Review self-registered teachers, verify their details, and activate or reject accounts with a full audit trail.",
    bullets: [
      "Pending queue with profile review",
      "Approve, reject, suspend, and reset password",
      "Status history and admin notes",
      "Approval email / in-app notification",
    ],
  },
  {
    path: "teachers",
    title: "Teacher directory",
    phase: "Phase 2",
    icon: Users,
    description:
      "A searchable directory of all 60 teachers with qualification, subjects, workload, and account status.",
    bullets: [
      "Search, filter, and sort by subject",
      "Profile detail with duty and load history",
      "Bulk seed and CSV import",
      "Suspend or reactivate access",
    ],
  },
  {
    path: "attendance",
    title: "Attendance board",
    phase: "Phase 3",
    icon: CalendarCheck,
    description:
      "The daily present/absent board with self check-ins, admin overrides, active-duty calculations, and short-duty flags.",
    bullets: [
      "One record per teacher per date",
      "Present, absent, leave, late, half-day",
      "8-hour campus day and 6-hour active duty",
      "Auto-cover remaining periods on absence",
    ],
  },
  {
    path: "assignments",
    title: "Subject assignments",
    phase: "Phase 4",
    icon: BookOpenCheck,
    description:
      "Assign the five main subjects and four activity subjects to every section, with coverage gaps and load previews.",
    bullets: [
      "Coverage matrix: sections × subjects",
      "Auto-allocate with load balancing",
      "Per-teacher weekly period preview",
      "Gap warnings before publishing",
    ],
  },
  {
    path: "timetable",
    title: "Timetable studio",
    phase: "Phase 5",
    icon: CalendarRange,
    description:
      "Generate a conflict-checked weekly timetable for all 48 sections, then review, repair, and publish it.",
    bullets: [
      "8 periods × 6 days per section",
      "P1 main-subject and Saturday rules",
      "Teacher clash and load constraints",
      "Draft, repair, and publish workflow",
    ],
  },
  {
    path: "substitutions",
    title: "Substitution board",
    phase: "Phase 6",
    icon: Shuffle,
    description:
      "Cover absent teachers fairly using subject match, free periods, current load, past covers, and recency — with reasons.",
    bullets: [
      "Ranked candidates with score breakdown",
      "Auto-cover remaining periods",
      "Accept / reassign / complete states",
      "Fairness distribution across the week",
    ],
  },
  {
    path: "reports",
    title: "Reports & insights",
    phase: "Phase 7",
    icon: BarChart3,
    description:
      "Attendance trends, workload distribution, duty compliance, coverage, and fairness — all exportable.",
    bullets: [
      "Attendance and short-duty trends",
      "Workload and substitution fairness",
      "Section-subject coverage report",
      "CSV export for the school office",
    ],
  },
  {
    path: "settings",
    title: "School settings",
    phase: "Phase 7",
    icon: Settings,
    description:
      "Configure the school profile, bell times, duty target, fairness weights, and Saturday rules in one audited place.",
    bullets: [
      "8-hour campus window and break rules",
      "Attendance cutoff and late policy",
      "Fairness weight sliders (sum to 100%)",
      "Change history and audit notes",
    ],
  },
];

const teacherSoonRoutes: SoonRoute[] = [
  {
    path: "timetable",
    title: "My timetable",
    phase: "Phase 5",
    icon: CalendarRange,
    description:
      "Your personal weekly view: periods, sections, rooms, free slots, and substitution duties.",
    bullets: [
      "Day and week views",
      "Room and section details",
      "Free-period visibility",
      "Substitution duties highlighted",
    ],
  },
  {
    path: "attendance",
    title: "My attendance",
    phase: "Phase 3",
    icon: CalendarCheck,
    description:
      "Check in and out, watch your active-duty progress, and review your monthly attendance history.",
    bullets: [
      "8-hour campus timer",
      "6-hour active-duty ring",
      "Break deductions explained",
      "Monthly heatmap and history",
    ],
  },
  {
    path: "substitutions",
    title: "My substitutions",
    phase: "Phase 6",
    icon: Shuffle,
    description:
      "See cover requests assigned to you, accept them, and understand why you were selected.",
    bullets: [
      "Accept or flag a cover request",
      "Section, subject, and room context",
      "Fairness reason breakdown",
      "Completed cover history",
    ],
  },
  {
    path: "leave",
    title: "Leave requests",
    phase: "Phase 6",
    icon: ClipboardList,
    description:
      "Plan time off, attach a reason, and track approval. Approved leave automatically blocks cover assignments.",
    bullets: [
      "Date range and reason",
      "Approval status timeline",
      "Leave balance visibility",
      "Automatic substitution impact",
    ],
  },
  {
    path: "profile",
    title: "My profile",
    phase: "Phase 2",
    icon: UserRound,
    description:
      "Keep your contact details, qualification, and emergency contact current for the school office.",
    bullets: [
      "Contact and qualification details",
      "Emergency contact",
      "Account status and security",
      "Password change",
    ],
  },
];

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route path="/pending" element={<PendingPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      <Route element={<RequireAuth role="admin" />}>
        <Route path="/admin" element={<AdminShell />}>
          <Route index element={<AdminDashboard />} />
          {adminSoonRoutes.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={
                <ComingSoon
                  title={route.title}
                  description={route.description}
                  phase={route.phase}
                  icon={route.icon}
                  bullets={route.bullets}
                />
              }
            />
          ))}
        </Route>
      </Route>

      <Route element={<RequireAuth role="teacher" />}>
        <Route path="/teacher" element={<TeacherShell />}>
          <Route index element={<TeacherDashboard />} />
          {teacherSoonRoutes.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={
                <ComingSoon
                  title={route.title}
                  description={route.description}
                  phase={route.phase}
                  icon={route.icon}
                  bullets={route.bullets}
                />
              }
            />
          ))}
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
