import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { seedAdmin } from "./seedAdmin.js";
import { seedMasterData } from "./seedMasterData.js";
import { seedTeachers } from "./seedTeachers.js";

async function main(): Promise<void> {
  await connectDatabase();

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

  await disconnectDatabase();
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
