import type { UserStatus } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";

const config: Record<
  UserStatus,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" }
> = {
  active: { label: "Active", variant: "success" },
  pending: { label: "Pending review", variant: "warning" },
  suspended: { label: "Suspended", variant: "danger" },
  rejected: { label: "Rejected", variant: "neutral" },
};

export function StatusBadge({ status }: { status: UserStatus }) {
  const item = config[status];
  return <Badge variant={item.variant}>{item.label}</Badge>;
}
