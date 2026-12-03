import { addDaysToDateKey, dateKeyDayOfWeek, toDateKey } from "@classpulse/shared";
import { logger } from "../config/logger.js";
import { getRuntimeSettings } from "../config/schoolSettings.js";
import { Holiday } from "../models/Holiday.js";
import { TeacherAttendance } from "../models/TeacherAttendance.js";
import { User } from "../models/User.js";
import { getFairnessOverview } from "../modules/substitutions/substitution.service.js";
import { purgeExpiredNotifications } from "../modules/notifications/notification.service.js";

let timer: NodeJS.Timeout | null = null;
let running = false;

async function closeAttendanceFor(dateKey: string): Promise<number> {
  const settings = getRuntimeSettings();
  const dayOfWeek = dateKeyDayOfWeek(dateKey);
  if (!settings.workingDays.includes(dayOfWeek)) return 0;
  const holiday = await Holiday.findOne({ dateKey }).lean();
  if (holiday) return 0;

  const [teachers, marked] = await Promise.all([
    User.find({ role: "teacher", status: "active" }).select("_id").lean(),
    TeacherAttendance.find({ dateKey }).select("teacherId").lean(),
  ]);
  const markedIds = new Set(marked.map((record) => record.teacherId.toString()));
  const missing = teachers.filter((teacher) => !markedIds.has(teacher._id.toString()));
  if (missing.length === 0) return 0;

  await TeacherAttendance.insertMany(
    missing.map((teacher) => ({
      teacherId: teacher._id,
      dateKey,
      academicYear: settings.academicYear,
      status: "absent",
      source: "system",
      markedByName: "Attendance close",
      note: "Auto-closed: no attendance record by the end of the day.",
      locked: true,
      checkInAt: null,
      checkOutAt: null,
      campusMinutes: 0,
      breakMinutes: 0,
      dutyMinutes: 0,
      shortDuty: false,
    })),
    { ordered: false },
  );
  return missing.length;
}

export async function runMaintenance(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const purged = await purgeExpiredNotifications();
    if (purged > 0) logger.info({ purged }, "Purged expired notifications");

    const settings = getRuntimeSettings();
    if (settings.autoCloseAttendance) {
      const closed = await closeAttendanceFor(addDaysToDateKey(toDateKey(), -1));
      if (closed > 0) logger.info({ closed }, "Auto-closed unmarked attendance");
    }

    await getFairnessOverview();
    logger.debug("Weekly fairness stats refreshed");
  } catch (error) {
    logger.warn({ err: error }, "Background maintenance failed");
  } finally {
    running = false;
  }
}

export function startSchedulers(): void {
  if (timer) return;
  const kickoff = setTimeout(() => {
    void runMaintenance();
  }, 15_000);
  kickoff.unref();
  timer = setInterval(
    () => {
      void runMaintenance();
    },
    6 * 60 * 60 * 1000,
  );
  timer.unref();
  logger.info("Background maintenance scheduler started");
}

export function stopSchedulers(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
