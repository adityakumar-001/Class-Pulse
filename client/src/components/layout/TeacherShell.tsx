import { DashboardShell } from "./DashboardShell";
import { teacherNav } from "./nav";

export function TeacherShell() {
  return <DashboardShell role="teacher" nav={teacherNav} />;
}
