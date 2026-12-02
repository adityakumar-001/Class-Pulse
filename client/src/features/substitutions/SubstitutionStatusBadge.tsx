import { SUBSTITUTION_STATUS_LABELS, type SubstitutionStatus } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";

const variants: Record<
  SubstitutionStatus,
  "brand" | "success" | "warning" | "danger" | "neutral" | "mint"
> = {
  pending: "warning",
  accepted: "brand",
  completed: "success",
  missed: "danger",
  uncovered: "danger",
  self_study: "neutral",
  combined: "mint",
  cancelled: "neutral",
};

export function SubstitutionStatusBadge({ status }: { status: SubstitutionStatus }) {
  return <Badge variant={variants[status]}>{SUBSTITUTION_STATUS_LABELS[status]}</Badge>;
}
