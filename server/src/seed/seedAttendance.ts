import {
  ATTENDANCE_POLICY,
  addDaysToDateKey,
  calculateCampusDuty,
  dateKeyDayOfWeek,
  dateKeyToDate,
  getAcademicYear,
  toDateKey,
  type AttendanceStatus,
} from "@classpulse/shared";
import { logger } from "../config/logger.js";
import { TeacherAttendance } from "../models/TeacherAttendance.js";
import { User } from "../models/User.js";

export interface AttendanceSeedResult {
  historyRecordsCreated: number;
  todayRecordsCreated: number;
  notMarkedToday: number;
  todayDateKey: string;
}

function hashValue(input: string): number {
  let hash = 2_166_136_261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

function minutesToTime(totalMinutes: number): string {
  const safe = Math.max(0, Math.min(1439, Math.round(totalMinutes)));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function historyStatusFor(seed: number): AttendanceStatus {
  if (seed < 88) return "present";
  if (seed < 93) return "late";
  if (seed < 97) return "leave";
  return "absent";
}

function buildTimes(
  dateKey: string,
  status: AttendanceStatus,
  shortDay: boolean,
): { checkInAt: Date | null; checkOutAt: Date | null } {
  if (status === "absent" || status === "leave") {
    return { checkInAt: null, checkOutAt: null };
  }

  const checkInMinutes =
    status === "late" ? 500 + (hashValue(dateKey) % 26) : 465 + (hashValue(dateKey) % 29);
  const fullDayCheckOut = status === "late" ? 1_010 : 980;
  const checkOutMinutes = shortDay
    ? 780 + (hashValue(`${dateKey}:short`) % 150)
    : fullDayCheckOut + (hashValue(`${dateKey}:out`) % 20);

  return {
    checkInAt: dateKeyToDate(dateKey, minutesToTime(checkInMinutes)),
    checkOutAt: dateKeyToDate(dateKey, minutesToTime(checkOutMinutes)),
  };
}

async function insertSeedRecord(input: {
  teacherId: string;
  dateKey: string;
  status: AttendanceStatus;
  shortDay: boolean;
  note?: string;
}): Promise<boolean> {
  const { checkInAt, checkOutAt } = buildTimes(input.dateKey, input.status, input.shortDay);
  const breakdown =
    checkInAt && checkOutAt
      ? calculateCampusDuty(checkInAt, checkOutAt)
      : { campusMinutes: 0, breakMinutes: 0, dutyMinutes: 0 };
  const active =
    input.status === "present" || input.status === "late" || input.status === "half_day";
  const source = input.status === "leave" ? "leave" : input.status === "absent" ? "system" : "self";

  const result = await TeacherAttendance.updateOne(
    { teacherId: input.teacherId, dateKey: input.dateKey },
    {
      $setOnInsert: {
        academicYear: getAcademicYear(dateKeyToDate(input.dateKey, "12:00")),
        status: input.status,
        checkInAt,
        checkOutAt,
        campusMinutes: breakdown.campusMinutes,
        breakMinutes: breakdown.breakMinutes,
        dutyMinutes: breakdown.dutyMinutes,
        shortDuty: active && breakdown.dutyMinutes < ATTENDANCE_POLICY.requiredDutyMinutes,
        source,
        markedBy: null,
        markedByName: source === "system" ? "Academic office" : "",
        note: input.note ?? "",
        leaveRequestId: null,
        locked: false,
      },
    },
    { upsert: true },
  );

  return result.upsertedCount > 0;
}

export async function seedAttendance(): Promise<AttendanceSeedResult> {
  const teachers = await User.find({ role: "teacher", status: "active" })
    .sort({ fullName: 1 })
    .select("_id fullName")
    .lean();

  if (teachers.length === 0) {
    throw new Error("No active teachers found. Run the teacher seed first.");
  }

  const todayDateKey = toDateKey();
  let historyRecordsCreated = 0;
  let todayRecordsCreated = 0;

  for (let offset = 45; offset >= 1; offset -= 1) {
    const dateKey = addDaysToDateKey(todayDateKey, -offset);
    const dayOfWeek = dateKeyDayOfWeek(dateKey);
    if (dayOfWeek === 0) continue;

    for (const teacher of teachers) {
      const teacherId = teacher._id.toString();
      const seed = hashValue(`${teacherId}:${dateKey}`) % 100;
      const status = historyStatusFor(seed);
      const shortDay = hashValue(`${teacherId}:${dateKey}:short`) % 100 < 8;
      const note =
        status === "leave"
          ? "Approved casual leave"
          : status === "absent"
            ? "No information received"
            : "";

      const created = await insertSeedRecord({
        teacherId,
        dateKey,
        status,
        shortDay,
        note,
      });
      if (created) historyRecordsCreated += 1;
    }
  }

  const todayStatuses: AttendanceStatus[] = [
    ...Array<AttendanceStatus>(52).fill("present"),
    ...Array<AttendanceStatus>(2).fill("late"),
    ...Array<AttendanceStatus>(3).fill("absent"),
    ...Array<AttendanceStatus>(2).fill("leave"),
    "not_marked",
  ];
  const ananyaIndex = teachers.findIndex((teacher) => teacher.fullName === "Ananya Sharma");
  if (ananyaIndex >= 0) {
    const lastIndex = todayStatuses.length - 1;
    const lastStatus = todayStatuses[lastIndex];
    todayStatuses[lastIndex] = todayStatuses[ananyaIndex] ?? "present";
    todayStatuses[ananyaIndex] = lastStatus ?? "not_marked";
  }

  let notMarkedToday = 0;
  for (const [index, teacher] of teachers.entries()) {
    const status = todayStatuses[index] ?? "present";
    if (status === "not_marked") {
      notMarkedToday += 1;
      continue;
    }

    const created = await insertSeedRecord({
      teacherId: teacher._id.toString(),
      dateKey: todayDateKey,
      status,
      shortDay: status === "present" && hashValue(`${teacher._id.toString()}:today`) % 100 < 10,
      note:
        status === "leave"
          ? "Approved leave"
          : status === "absent"
            ? "No information received"
            : "",
    });
    if (created) todayRecordsCreated += 1;
  }

  logger.debug(
    { historyRecordsCreated, todayRecordsCreated, notMarkedToday },
    "Attendance seed complete",
  );

  return {
    historyRecordsCreated,
    todayRecordsCreated,
    notMarkedToday,
    todayDateKey,
  };
}
