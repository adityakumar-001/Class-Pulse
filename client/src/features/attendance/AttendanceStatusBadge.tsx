import type { AttendanceStatus } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";

type BadgeVariant = "brand" | "success" | "warning" | "danger" | "neutral" | "outline" | "mint";

const config: Record<AttendanceStatus, { label: string; variant: BadgeVariant; dot: string }> = {
  present: { label: "Present", variant: "success", dot: "bg-emerald-500" },
  absent: { label: "Absent", variant: "danger", dot: "bg-rose-500" },
  late: { label: "Late", variant: "warning", dot: "bg-amber-500" },
  half_day: { label: "Half day", variant: "brand", dot: "bg-brand-500" },
  leave: { label: "On leave", variant: "mint", dot: "bg-teal-500" },
  not_marked: { label: "Not marked", variant: "neutral", dot: "bg-slate-400" },
};

export function AttendanceStatusBadge({
  status,
  className,
}: {
  status: AttendanceStatus;
  className?: string;
}) {
  const item = config[status];
  return (
    <Badge variant={item.variant} className={className}>
      <span className={cn("h-1.5 w-1.5 rounded-full", item.dot)} />
      {item.label}
    </Badge>
  );
}

export function attendanceStatusLabel(status: AttendanceStatus): string {
  return config[status].label;
}
