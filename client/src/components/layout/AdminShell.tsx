import { DashboardShell } from "./DashboardShell";
import { adminNav } from "./nav";

export function AdminShell() {
  return <DashboardShell role="admin" nav={adminNav} />;
}
