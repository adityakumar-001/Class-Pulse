import { Route, Routes } from "react-router-dom";
import { AdminShell } from "@/components/layout/AdminShell";
import { TeacherShell } from "@/components/layout/TeacherShell";
import { ApprovalsPage } from "@/features/approvals/ApprovalsPage";
import { AssignmentsPage } from "@/features/assignments/AssignmentsPage";
import { TeacherAssignmentsPage } from "@/features/assignments/TeacherAssignmentsPage";
import { AdminAttendancePage } from "@/features/attendance/AdminAttendancePage";
import { TeacherAttendancePage } from "@/features/attendance/TeacherAttendancePage";
import { AuditPage } from "@/features/audit/AuditPage";
import { ClassesPage } from "@/features/classes/ClassesPage";
import { AdminDashboard } from "@/features/dashboard/AdminDashboard";
import { TeacherDashboard } from "@/features/dashboard/TeacherDashboard";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { PendingPage } from "@/features/auth/PendingPage";
import { AdminLeavesPage } from "@/features/leaves/AdminLeavesPage";
import { TeacherLeavePage } from "@/features/leaves/TeacherLeavePage";
import { NotificationsPage } from "@/features/notifications/NotificationsPage";
import { AdminProfilePage } from "@/features/profile/AdminProfilePage";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { ReportsPage } from "@/features/reports/ReportsPage";
import { TeacherWorkloadPage } from "@/features/reports/TeacherWorkloadPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { SubjectsPage } from "@/features/subjects/SubjectsPage";
import { AdminSubstitutionsPage } from "@/features/substitutions/AdminSubstitutionsPage";
import { TeacherSubstitutionsPage } from "@/features/substitutions/TeacherSubstitutionsPage";
import { AdminTimetablePage } from "@/features/timetables/AdminTimetablePage";
import { TeacherTimetablePage } from "@/features/timetables/TeacherTimetablePage";
import { TeacherDetailPage } from "@/features/teachers/TeacherDetailPage";
import { TeachersPage } from "@/features/teachers/TeachersPage";
import { LandingPage } from "@/pages/LandingPage";
import { ForbiddenPage } from "@/pages/ForbiddenPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { GuestOnly, RequireAuth } from "./guards";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route path="/pending" element={<PendingPage />} />
      <Route path="/403" element={<ForbiddenPage />} />

      <Route element={<RequireAuth role="admin" />}>
        <Route path="/admin" element={<AdminShell />}>
          <Route index element={<AdminDashboard />} />
          <Route path="approvals" element={<ApprovalsPage />} />
          <Route path="teachers" element={<TeachersPage />} />
          <Route path="teachers/:id" element={<TeacherDetailPage />} />
          <Route path="classes" element={<ClassesPage />} />
          <Route path="subjects" element={<SubjectsPage />} />
          <Route path="attendance" element={<AdminAttendancePage />} />
          <Route path="assignments" element={<AssignmentsPage />} />
          <Route path="timetable" element={<AdminTimetablePage />} />
          <Route path="substitutions" element={<AdminSubstitutionsPage />} />
          <Route path="leaves" element={<AdminLeavesPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<AdminProfilePage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth role="teacher" />}>
        <Route path="/teacher" element={<TeacherShell />}>
          <Route index element={<TeacherDashboard />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="attendance" element={<TeacherAttendancePage />} />
          <Route path="assignments" element={<TeacherAssignmentsPage />} />
          <Route path="timetable" element={<TeacherTimetablePage />} />
          <Route path="substitutions" element={<TeacherSubstitutionsPage />} />
          <Route path="leave" element={<TeacherLeavePage />} />
          <Route path="leaves" element={<TeacherLeavePage />} />
          <Route path="workload" element={<TeacherWorkloadPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
