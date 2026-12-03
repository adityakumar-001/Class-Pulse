import { Plus, UserRound } from "lucide-react";
import type {
  AssignmentSectionRow,
  AssignmentSubjectColumn,
  TeachingAssignmentItem,
} from "@classpulse/shared";
import { ASSIGNMENT_SOURCE_LABELS } from "@classpulse/shared";
import { cn } from "@/lib/cn";

interface AssignmentMatrixProps {
  sections: AssignmentSectionRow[];
  subjects: AssignmentSubjectColumn[];
  assignments: TeachingAssignmentItem[];
  onSelect: (
    section: AssignmentSectionRow,
    subject: AssignmentSubjectColumn,
    assignment: TeachingAssignmentItem | null,
  ) => void;
}

function shortTeacherName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[parts.length - 1]?.charAt(0) ?? ""}.`;
}

export function AssignmentMatrix({
  sections,
  subjects,
  assignments,
  onSelect,
}: AssignmentMatrixProps) {
  const byKey = new Map(
    assignments.map((assignment) => [
      `${assignment.sectionId}:${assignment.subjectId}`,
      assignment,
    ]),
  );

  return (
    <div className="max-h-[calc(100dvh-16rem)] overflow-auto rounded-2xl border border-slate-200 dark:border-white/10">
      <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-30 min-w-52 border-b border-r border-slate-200 bg-slate-50 px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-ink-900 dark:text-slate-400">
              Section
            </th>
            {subjects.map((subject) => (
              <th
                key={subject.id}
                className="sticky top-0 z-20 min-w-[128px] border-b border-slate-200 bg-slate-50 px-2.5 py-2.5 text-left dark:border-white/10 dark:bg-ink-900"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: subject.color }}
                  />
                  <span className="truncate" title={subject.name}>
                    {subject.shortName}
                  </span>
                </div>
                <p className="mt-1 text-[10px] font-medium normal-case tracking-normal text-slate-400">
                  {subject.weeklyPeriodsLabel}
                </p>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => (
            <tr key={section.id} className="group">
              <th
                scope="row"
                className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white px-4 py-3 text-left transition-colors group-hover:bg-slate-50/80 dark:border-white/10 dark:bg-ink-900 dark:group-hover:bg-white/[0.03]"
              >
                <p className="text-[11px] font-medium text-slate-400">{section.className}</p>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Section {section.name}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {section.code}
                  {section.room ? ` · ${section.room}` : ""}
                </p>
              </th>
              {subjects.map((subject) => {
                const assignment = byKey.get(`${section.id}:${subject.id}`) ?? null;
                return (
                  <td
                    key={subject.id}
                    className="border-b border-slate-100 p-1.5 align-middle dark:border-white/5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(section, subject, assignment)}
                      title={
                        assignment
                          ? `${assignment.teacherName} — ${assignment.weeklyPeriods} periods/week (${ASSIGNMENT_SOURCE_LABELS[assignment.source]})`
                          : `Assign ${subject.name} for ${section.className} ${section.name}`
                      }
                      className={cn(
                        "flex h-14 w-full flex-col justify-center gap-1 rounded-xl border px-2.5 text-left transition-all duration-200",
                        assignment
                          ? "border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/40 hover:shadow-sm dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-500/40 dark:hover:bg-brand-500/10"
                          : "border-dashed border-slate-200 bg-transparent text-slate-400 hover:border-brand-400 hover:bg-brand-50/40 hover:text-brand-600 dark:border-white/10 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/10 dark:hover:text-brand-300",
                      )}
                    >
                      {assignment ? (
                        <>
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: subject.color }}
                            />
                            <span className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                              {shortTeacherName(assignment.teacherName)}
                            </span>
                          </span>
                          <span className="flex items-center gap-1.5 pl-3.5 text-[10px] text-slate-400">
                            {assignment.weeklyPeriods}p
                            <span
                              className={cn(
                                "h-1 w-1 rounded-full",
                                assignment.source === "manual" ? "bg-amber-400" : "bg-slate-300",
                              )}
                            />
                            {ASSIGNMENT_SOURCE_LABELS[assignment.source]}
                          </span>
                        </>
                      ) : (
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold">
                          <Plus className="h-3.5 w-3.5" />
                          Assign
                        </span>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
          {sections.length === 0 ? (
            <tr>
              <td
                colSpan={subjects.length + 1}
                className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
              >
                <UserRound className="mx-auto mb-3 h-6 w-6 text-slate-300" />
                No sections match these filters.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
