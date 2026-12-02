import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CalendarRange,
  ClipboardList,
  LayoutDashboard,
  Settings,
  Shuffle,
  UserCheck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
  soon?: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const adminNav: NavSection[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true }],
  },
  {
    label: "People",
    items: [
      { label: "Approvals", to: "/admin/approvals", icon: UserCheck },
      { label: "Teachers", to: "/admin/teachers", icon: Users },
    ],
  },
  {
    label: "Academics",
    items: [
      { label: "Classes & sections", to: "/admin/classes", icon: Building2 },
      { label: "Subjects & curriculum", to: "/admin/subjects", icon: BookOpen },
      { label: "Assignments", to: "/admin/assignments", icon: BookOpenCheck },
      { label: "Timetable", to: "/admin/timetable", icon: CalendarRange },
      { label: "Substitutions", to: "/admin/substitutions", icon: Shuffle },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Attendance", to: "/admin/attendance", icon: CalendarCheck },
      { label: "Leave requests", to: "/admin/leaves", icon: ClipboardList },
      { label: "Reports", to: "/admin/reports", icon: BarChart3, soon: "P7" },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Audit log", to: "/admin/audit", icon: ClipboardList },
      { label: "Settings", to: "/admin/settings", icon: Settings, soon: "P7" },
    ],
  },
];

export const teacherNav: NavSection[] = [
  {
    label: "Workspace",
    items: [{ label: "Dashboard", to: "/teacher", icon: LayoutDashboard, end: true }],
  },
  {
    label: "My work",
    items: [
      { label: "My assignments", to: "/teacher/assignments", icon: BookOpenCheck },
      { label: "My timetable", to: "/teacher/timetable", icon: CalendarRange },
      { label: "My attendance", to: "/teacher/attendance", icon: CalendarCheck },
      { label: "Substitutions", to: "/teacher/substitutions", icon: Shuffle },
    ],
  },
  {
    label: "Personal",
    items: [
      { label: "Leave requests", to: "/teacher/leaves", icon: ClipboardList },
      { label: "My profile", to: "/teacher/profile", icon: UserRound },
    ],
  },
];
