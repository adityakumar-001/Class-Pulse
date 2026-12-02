import { Router } from "express";
import { adminRouter } from "../modules/admin/admin.routes.js";
import { teacherAssignmentRouter } from "../modules/assignments/assignment.routes.js";
import { teacherAttendanceRouter } from "../modules/attendance/attendance.routes.js";
import { authRouter } from "../modules/auth/auth.routes.js";
import { catalogRouter } from "../modules/catalog/catalog.routes.js";
import { adminLeaveRouter, teacherLeaveRouter } from "../modules/leaves/leave.routes.js";
import { profileRouter } from "../modules/profile/profile.routes.js";
import {
  adminSubstitutionRouter,
  teacherSubstitutionRouter,
} from "../modules/substitutions/substitution.routes.js";
import { healthRouter } from "../modules/public/health.routes.js";
import { publicRouter } from "../modules/public/public.routes.js";
import { teacherTimetableRouter, timetableRouter } from "../modules/timetables/timetable.routes.js";

export const apiRouter = Router();

apiRouter.get("/", (_req, res) => {
  res.json({
    success: true,
    data: {
      name: "ClassPulse API",
      version: "0.6.0",
      docs: "/docs/api",
    },
  });
});

apiRouter.use("/admin/leaves", adminLeaveRouter);
apiRouter.use("/admin/substitutions", adminSubstitutionRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/teacher/assignments", teacherAssignmentRouter);
apiRouter.use("/teacher/attendance", teacherAttendanceRouter);
apiRouter.use("/teacher/leaves", teacherLeaveRouter);
apiRouter.use("/teacher/substitutions", teacherSubstitutionRouter);
apiRouter.use("/teacher/timetable", teacherTimetableRouter);
apiRouter.use("/timetable", timetableRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/catalog", catalogRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/public", publicRouter);
apiRouter.use("/health", healthRouter);
