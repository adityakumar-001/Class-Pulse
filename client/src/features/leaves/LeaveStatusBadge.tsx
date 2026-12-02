import { LEAVE_STATUS_LABELS, type LeaveStatus } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";

const variants: Record<LeaveStatus, "brand" | "success" | "warning" | "danger" | "neutral"> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  cancelled: "neutral",
};

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  return <Badge variant={variants[status]}>{LEAVE_STATUS_LABELS[status]}</Badge>;
}
