import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import type { AssignmentTeacherLoad } from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

interface TeacherLoadPanelProps {
  teachers: AssignmentTeacherLoad[];
  maxWeeklyPeriods: number;
}

export function TeacherLoadPanel({ teachers, maxWeeklyPeriods }: TeacherLoadPanelProps) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return teachers;
    return teachers.filter((teacher) =>
      [
        teacher.fullName,
        teacher.email,
        teacher.employeeCode,
        teacher.mainSubjectName,
        ...teacher.extraSubjectNames,
      ]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(needle)),
    );
  }, [teachers, search]);

  const overCap = teachers.filter((teacher) => teacher.overCap).length;
  const atCap = teachers.filter((teacher) => teacher.atCap).length;
  const loads = teachers.map((teacher) => teacher.assignedPeriods);
  const minLoad = loads.length > 0 ? Math.min(...loads) : 0;
  const maxLoad = loads.length > 0 ? Math.max(...loads) : 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Teacher load</CardTitle>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {minLoad === maxLoad ? minLoad : `${minLoad}–${maxLoad}`} periods assigned · cap{" "}
            {maxWeeklyPeriods}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {overCap > 0 ? (
            <Badge variant="danger">{overCap} over cap</Badge>
          ) : (
            <Badge variant="success">All within cap</Badge>
          )}
          {atCap > 0 ? <Badge variant="warning">{atCap} at cap</Badge> : null}
        </div>
      </CardHeader>
      <CardContent>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search teacher, code, subject…"
          leftIcon={<Search className="h-4 w-4" />}
          className="h-9 text-xs"
          aria-label="Search teacher load"
        />

        <div className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
              No teachers match this search.
            </p>
          ) : (
            filtered.map((teacher) => (
              <Link
                key={teacher.teacherId}
                to={`/admin/teachers/${teacher.teacherId}`}
                className="flex items-center gap-2.5 rounded-xl border border-transparent px-2 py-2 transition-colors hover:border-slate-200 hover:bg-slate-50 dark:hover:border-white/10 dark:hover:bg-white/[0.03]"
              >
                <Avatar name={teacher.fullName} src={teacher.avatarUrl} size="xs" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {teacher.fullName}
                    </p>
                    {teacher.overCap ? (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    ) : null}
                  </div>
                  <p className="truncate text-[10px] text-slate-400">
                    {teacher.mainSubjectName ?? "No main subject"}
                    {teacher.extraSubjectNames.length > 0
                      ? ` · ${teacher.extraSubjectNames.join(", ")}`
                      : ""}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          teacher.overCap
                            ? "bg-rose-500"
                            : teacher.atCap
                              ? "bg-amber-500"
                              : "bg-brand-500",
                        )}
                        style={{
                          width: `${Math.min(100, (teacher.assignedPeriods / maxWeeklyPeriods) * 100)}%`,
                        }}
                      />
                    </span>
                    <span
                      className={cn(
                        "w-12 shrink-0 text-right text-[10px] font-semibold tabular-nums",
                        teacher.overCap
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-500 dark:text-slate-400",
                      )}
                    >
                      {teacher.assignedPeriods}/{maxWeeklyPeriods}
                    </span>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
