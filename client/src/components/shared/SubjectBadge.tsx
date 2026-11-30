import type { TeacherSubjectRef } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";

export function SubjectBadge({
  subject,
  className,
}: {
  subject: Pick<TeacherSubjectRef, "name" | "shortName" | "color"> | null | undefined;
  className?: string;
}) {
  if (!subject) {
    return (
      <Badge variant="neutral" className={className}>
        No main subject
      </Badge>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-500/10 dark:bg-white/10 dark:text-slate-200 dark:ring-white/10",
        className,
      )}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: subject.color }}
        aria-hidden
      />
      {subject.shortName}
    </span>
  );
}
