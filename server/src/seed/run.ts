import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { ensureSchoolSettings } from "../config/schoolSettings.js";
import { seedAdmin } from "./seedAdmin.js";
import { seedAssignments } from "./seedAssignments.js";
import { seedAttendance } from "./seedAttendance.js";
import { seedMasterData } from "./seedMasterData.js";
import { seedTeachers } from "./seedTeachers.js";
import { seedTimetable } from "./seedTimetable.js";

async function main(): Promise<void> {
  await connectDatabase();
  await ensureSchoolSettings();

  const admin = await seedAdmin();
  console.log(
    admin.created
      ? `Admin seeded: ${admin.email}`
      : `Admin already exists: ${admin.email} (no changes)`,
  );

  const master = await seedMasterData();
  console.log(
    `Master data: ${master.subjects} subjects, ${master.classLevels} class levels, ` +
      `${master.sections} sections, ${master.curriculumRules} curriculum rules (${master.academicYear})`,
  );

  const teachers = await seedTeachers();
  console.log(
    `Teachers: ${teachers.activeTeachers} active, ${teachers.pendingApplicants} pending, ` +
      `${teachers.created} created this run, ${teachers.classTeachersAssigned} class teachers assigned`,
  );

  const assignments = await seedAssignments();
  const loadLabel =
    assignments.minLoad === assignments.maxLoad
      ? `${assignments.minLoad}`
      : `${assignments.minLoad}-${assignments.maxLoad}`;
  console.log(
    `Assignments: ${assignments.totalAssignments} covered (${assignments.coverageRate}%), ` +
      `${assignments.mainCovered}/${assignments.mainRequired} main and ` +
      `${assignments.extraCovered}/${assignments.extraRequired} activity; ` +
      `load ${loadLabel} periods/week` +
      (assignments.applied ? " (balanced this run)" : " (already balanced)"),
  );

  const timetable = await seedTimetable();
  console.log(
    timetable.created
      ? `Timetable: v${timetable.version} published with ${timetable.slots} slots ` +
          `(seed ${timetable.seed}, ${timetable.durationMs}ms, ` +
          `${timetable.hardConflicts} hard conflicts, ${timetable.softWarnings} soft warnings)`
      : `Timetable: v${timetable.version} already published with ${timetable.slots} slots (no changes)`,
  );

  const attendance = await seedAttendance();
  console.log(
    `Attendance: ${attendance.historyRecordsCreated} history records and ` +
      `${attendance.todayRecordsCreated} records for ${attendance.todayDateKey} created; ` +
      `${attendance.notMarkedToday} teacher(s) left unmarked today`,
  );

  await disconnectDatabase();
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
