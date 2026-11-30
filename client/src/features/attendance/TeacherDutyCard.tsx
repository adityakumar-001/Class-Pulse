import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarX2,
  CheckCircle2,
  Clock3,
  Coffee,
  LogIn,
  LogOut,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { ATTENDANCE_POLICY, formatMinutes } from "@classpulse/shared";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Skeleton } from "@/components/ui/Skeleton";
import { errorMessage } from "@/lib/errors";
import { formatDateKeyLabel, formatTimeOfDay, liveDuty, todayDateKey } from "@/lib/attendance";
import { toast } from "@/stores/toastStore";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";
import { attendanceApi } from "./api";

export function TeacherDutyCard({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const todayQuery = useQuery({
    queryKey: ["teacher", "attendance", "today"],
    queryFn: () => attendanceApi.teacherToday(),
    refetchInterval: 60_000,
  });

  const data = todayQuery.data;
  const record = data?.record;
  const isLive = Boolean(record?.checkInAt && !record?.checkOutAt);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setNow(new Date());
  }, [record?.checkInAt, record?.checkOutAt]);

  useEffect(() => {
    if (!isLive) return;
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, [isLive]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["teacher", "attendance"] });
    void queryClient.invalidateQueries({ queryKey: ["teacher", "dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "attendance"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  const checkInMutation = useMutation({
    mutationFn: () => attendanceApi.teacherCheckIn(),
    onSuccess: (result) => {
      toast.success(
        result.alreadyCheckedIn ? "Already checked in" : "Checked in",
        result.alreadyCheckedIn
          ? `Your ${result.record.status === "late" ? "late " : ""}check-in was already recorded.`
          : `Campus timer started. You are marked ${result.record.status}.`,
      );
      invalidate();
    },
    onError: (error) => toast.error("Could not check in", errorMessage(error)),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => attendanceApi.teacherCheckOut(),
    onSuccess: (result) => {
      toast.success(
        result.alreadyCheckedOut ? "Already checked out" : "Checked out",
        result.alreadyCheckedOut
          ? "Your campus day was already closed."
          : `Active duty: ${formatMinutes(result.record.dutyMinutes)}.`,
      );
      invalidate();
    },
    onError: (error) => toast.error("Could not check out", errorMessage(error)),
  });

  if (todayQuery.isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="flex flex-col gap-6 sm:flex-row">
          <Skeleton className="h-36 w-36 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (todayQuery.isError || !data) {
    return (
      <Card className={className}>
        <CardContent className="flex flex-col items-start gap-3 p-6">
          <p className="text-sm font-semibold text-rose-600 dark:text-rose-300">
            {errorMessage(todayQuery.error)}
          </p>
          <Button variant="outline" size="sm" onClick={() => void todayQuery.refetch()}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const live = isLive && record?.checkInAt ? liveDuty(record.checkInAt, now) : null;
  const dutyMinutes = live?.dutyMinutes ?? record?.dutyMinutes ?? 0;
  const campusMinutes = live?.campusMinutes ?? record?.campusMinutes ?? 0;
  const breakMinutes = live?.breakMinutes ?? record?.breakMinutes ?? 0;
  const percent = Math.min(
    100,
    Math.round((dutyMinutes / ATTENDANCE_POLICY.requiredDutyMinutes) * 100),
  );
  const busy = checkInMutation.isPending || checkOutMutation.isPending;
  const notWorking = !data.isWorkingDay;

  return (
    <Card className={`relative overflow-hidden ${className ?? ""}`}>
      <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-mint-500/10 blur-3xl" />

      <CardHeader className="flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Today&apos;s duty</CardTitle>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {formatDateKeyLabel(data.dateKey)} · {ATTENDANCE_POLICY.dayStart}–
            {ATTENDANCE_POLICY.dayEnd}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <AttendanceStatusBadge status={data.status} />
          {isLive ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Live
            </span>
          ) : null}
        </div>
      </CardHeader>

      <CardContent>
        {notWorking ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
            <CalendarX2 className="h-4 w-4 shrink-0" />
            {data.isHoliday
              ? `Today is a holiday${data.holiday ? `: ${data.holiday.name}` : ""}. Check-in is disabled.`
              : "Sunday is not a working day. Check-in is disabled."}
          </div>
        ) : null}

        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div className="flex flex-col items-center gap-2">
            <ProgressRing
              value={dutyMinutes}
              max={ATTENDANCE_POLICY.requiredDutyMinutes}
              label={`${percent}%`}
              sublabel="of 6h target"
              size={150}
            />
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {formatMinutes(dutyMinutes)} active duty
            </p>
          </div>

          <div className="w-full flex-1 space-y-3">
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <div className="surface-muted p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <MapPin className="h-3 w-3" />
                  Campus in
                </div>
                <p className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {formatTimeOfDay(record?.checkInAt)}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {record?.source === "admin" ? "Admin entry" : "Self / admin"}
                </p>
              </div>

              <div className="surface-muted p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <Clock3 className="h-3 w-3" />
                  Campus out
                </div>
                <p className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {formatTimeOfDay(record?.checkOutAt)}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {formatMinutes(campusMinutes)} on campus
                </p>
              </div>

              <div className="surface-muted p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <Coffee className="h-3 w-3" />
                  Breaks
                </div>
                <p className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {formatMinutes(breakMinutes)}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Lunch + prep</p>
              </div>

              <div className="surface-muted p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <ShieldCheck className="h-3 w-3" />
                  Target
                </div>
                <p className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {formatMinutes(ATTENDANCE_POLICY.requiredDutyMinutes)}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {dutyMinutes >= ATTENDANCE_POLICY.requiredDutyMinutes ? "Met" : "Remaining"}
                </p>
              </div>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-600 to-mint-500 transition-all duration-700"
                style={{ width: `${percent}%` }}
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {data.canCheckIn ? (
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  loading={checkInMutation.isPending}
                  disabled={busy}
                  onClick={() => checkInMutation.mutate()}
                  leftIcon={<LogIn className="h-4 w-4" />}
                >
                  Check in now
                </Button>
              ) : data.canCheckOut ? (
                <Button
                  size="lg"
                  variant="mint"
                  className="w-full sm:w-auto"
                  loading={checkOutMutation.isPending}
                  disabled={busy}
                  onClick={() => checkOutMutation.mutate()}
                  leftIcon={<LogOut className="h-4 w-4" />}
                >
                  Check out
                </Button>
              ) : (
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto"
                  disabled
                  leftIcon={
                    record?.checkOutAt ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Clock3 className="h-4 w-4" />
                    )
                  }
                >
                  {record?.checkOutAt ? "Day complete" : "Check-in unavailable"}
                </Button>
              )}

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {data.reason ??
                  `Late after ${ATTENDANCE_POLICY.cutoff}. Free periods count as active duty.`}
              </p>
            </div>

            {record?.checkOutAt && record.shortDuty ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Short duty: {formatMinutes(record.dutyMinutes)} of{" "}
                {formatMinutes(ATTENDANCE_POLICY.requiredDutyMinutes)}. The admin can correct
                missing times with a note.
              </div>
            ) : record?.checkOutAt ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                6-hour active-duty target met for {todayDateKey()}.
              </div>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
