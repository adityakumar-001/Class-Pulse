import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import "../models/AuditLog.js";
import "../models/AuthSession.js";
import "../models/ClassLevel.js";
import "../models/CurriculumRule.js";
import "../models/Holiday.js";
import "../models/LeaveRequest.js";
import "../models/Notification.js";
import "../models/SchoolSettings.js";
import "../models/Section.js";
import "../models/Subject.js";
import "../models/Substitution.js";
import "../models/TeacherAttendance.js";
import "../models/TeacherProfile.js";
import "../models/TeacherWeeklyStat.js";
import "../models/TeachingAssignment.js";
import "../models/Timetable.js";
import "../models/TimetableSlot.js";
import "../models/User.js";

async function main(): Promise<void> {
  await connectDatabase();
  const summary: Record<string, string[]> = {};

  for (const modelName of mongoose.modelNames().sort()) {
    const model = mongoose.model(modelName);
    summary[modelName] = await model.syncIndexes();
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        database: mongoose.connection.name,
        models: Object.keys(summary).length,
        droppedIndexes: summary,
      },
      null,
      2,
    ),
  );

  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error("Index sync failed:", error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
