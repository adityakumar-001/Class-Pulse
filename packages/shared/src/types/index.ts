import type {
  AttendanceSource,
  AttendanceStatus,
  Role,
  Stage,
  SubjectType,
  UserStatus,
} from "../constants/index.js";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthPayload {
  user: AuthUser;
  accessToken: string;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
  };
  requestId?: string;
}

export type ApiEnvelope<T> = ApiSuccess<T> | ApiErrorBody;

/* ------------------------------------------------------------------ */
/* Phase 2 — master data, teachers, approvals                          */
/* ------------------------------------------------------------------ */

export interface SubjectSummary {
  id: string;
  key: string;
  name: string;
  shortName: string;
  code: string;
  type: SubjectType;
  color: string;
  applicableStages: Stage[];
  active: boolean;
  order: number;
}

export interface SectionSummary {
  id: string;
  classLevelId: string;
  className: string;
  classOrder: number;
  name: string;
  code: string;
  room: string;
  capacity: number;
  active: boolean;
  classTeacherId: string | null;
  classTeacherName: string | null;
}

export interface ClassLevelSummary {
  id: string;
  name: string;
  slug: string;
  stage: Stage;
  order: number;
  sectionCount: number;
  active: boolean;
  sections: SectionSummary[];
}

export interface CurriculumRuleSummary {
  id: string;
  academicYear: string;
  classLevelId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  subjectType: SubjectType;
  subjectColor: string;
  weeklyPeriods: number;
  maxPerDay: number;
  firstPeriodEligible: boolean;
  fixedDayOfWeek: number | null;
  fixedPeriods: number[];
  active: boolean;
}

export interface CatalogData {
  academicYear: string;
  subjects: SubjectSummary[];
  classLevels: ClassLevelSummary[];
  curriculumRules: CurriculumRuleSummary[];
}

export interface RegistrationOptions {
  mainSubjects: SubjectSummary[];
  classLevels: ClassLevelSummary[];
  stages: Array<{ value: Stage; label: string }>;
}

export interface TeacherSubjectRef {
  id: string;
  key: string;
  name: string;
  shortName: string;
  color: string;
}

export interface TeacherListItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  employeeCode: string | null;
  mainSubject: TeacherSubjectRef | null;
  qualification: string;
  experienceYears: number;
  preferredStages: Stage[];
}

export interface TeacherProfileDetail {
  employeeCode: string | null;
  mainSubject: TeacherSubjectRef | null;
  extraSubjects: TeacherSubjectRef[];
  qualification: string;
  experienceYears: number;
  dateOfBirth: string | null;
  gender: "female" | "male" | "other" | "prefer_not_to_say" | null;
  address: string;
  emergencyContact: string;
  bio: string;
  preferredStages: Stage[];
  joiningDate: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface TeacherAssignmentSummary {
  id: string;
  sectionId: string;
  sectionCode: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  weeklyPeriods: number;
}

export interface TeacherWeeklyLoad {
  assignedPeriods: number;
  substitutionPeriods: number;
  freePeriods: number;
  weeklyCapacity: number;
}

export interface TeacherDetailData {
  user: TeacherListItem;
  profile: TeacherProfileDetail;
  assignments: TeacherAssignmentSummary[];
  weeklyLoad: TeacherWeeklyLoad;
}

export interface TeacherListData {
  items: TeacherListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TeacherStatusResult {
  user: TeacherListItem;
  message: string;
  temporaryPassword?: string;
}

export interface TeacherProfileData {
  user: AuthUser;
  profile: TeacherProfileDetail;
}

export interface AdminOverview {
  teachers: {
    total: number;
    active: number;
    pending: number;
    suspended: number;
    rejected: number;
  };
  masterData: {
    classLevels: number;
    sections: number;
    subjects: number;
    mainSubjects: number;
  };
  bySubject: Array<{
    subjectId: string;
    name: string;
    shortName: string;
    color: string;
    teacherCount: number;
  }>;
  recentTeachers: TeacherListItem[];
  academicYear: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ip: string;
  createdAt: string;
}

export interface AuditLogData {
  items: AuditLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/* ------------------------------------------------------------------ */
/* Phase 3 — attendance                                                */
/* ------------------------------------------------------------------ */

export interface HolidaySummary {
  id: string;
  dateKey: string;
  name: string;
  academicYear: string;
}

export interface AttendanceRecord {
  id: string;
  teacherId: string;
  dateKey: string;
  academicYear: string;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  campusMinutes: number;
  breakMinutes: number;
  dutyMinutes: number;
  shortDuty: boolean;
  source: AttendanceSource;
  markedBy: string | null;
  markedByName: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceCounts {
  total: number;
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  leave: number;
  notMarked: number;
  shortDuty: number;
  checkedIn: number;
  checkedOut: number;
}

export interface AttendanceBoardItem {
  teacherId: string;
  fullName: string;
  email: string;
  employeeCode: string | null;
  avatarUrl: string | null;
  mainSubject: TeacherSubjectRef | null;
  attendanceId: string | null;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  campusMinutes: number;
  breakMinutes: number;
  dutyMinutes: number;
  shortDuty: boolean;
  source: AttendanceSource;
  markedByName: string | null;
  note: string;
  updatedAt: string | null;
}

export interface AdminAttendanceSummary {
  dateKey: string;
  dayOfWeek: number;
  isWorkingDay: boolean;
  isHoliday: boolean;
  holiday: HolidaySummary | null;
  summary: AttendanceCounts;
}

export interface AdminAttendanceBoard {
  dateKey: string;
  dayOfWeek: number;
  isWorkingDay: boolean;
  isHoliday: boolean;
  holiday: HolidaySummary | null;
  summary: AttendanceCounts;
  items: AttendanceBoardItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  generatedAt: string;
}

export interface AdminAttendanceUpdateResult {
  dateKey: string;
  record: AttendanceRecord | null;
  summary: AttendanceCounts;
  substitutionsCreated: number;
  uncoveredSlots: number;
  message: string;
}

export interface AdminAttendanceBulkResult {
  dateKey: string;
  updated: number;
  summary: AttendanceCounts;
  substitutionsCreated: number;
  uncoveredSlots: number;
  message: string;
}

export interface TeacherAttendanceToday {
  dateKey: string;
  dayOfWeek: number;
  isWorkingDay: boolean;
  isHoliday: boolean;
  holiday: HolidaySummary | null;
  record: AttendanceRecord | null;
  status: AttendanceStatus;
  canCheckIn: boolean;
  canCheckOut: boolean;
  reason: string | null;
  serverTime: string;
}

export interface AttendanceCheckInResult {
  record: AttendanceRecord;
  alreadyCheckedIn: boolean;
  serverTime: string;
}

export interface AttendanceCheckOutResult {
  record: AttendanceRecord;
  alreadyCheckedOut: boolean;
  serverTime: string;
}

export interface AttendanceHistoryData {
  items: AttendanceRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AttendanceMonthDay {
  dateKey: string;
  dayOfWeek: number;
  isWorkingDay: boolean;
  isHoliday: boolean;
  holidayName: string | null;
  isFuture: boolean;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  campusMinutes: number;
  breakMinutes: number;
  dutyMinutes: number;
  shortDuty: boolean;
  note: string;
}

export interface AttendanceMonthSummary {
  month: string;
  monthLabel: string;
  days: AttendanceMonthDay[];
  counts: {
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    leave: number;
    notMarked: number;
    workingDays: number;
    markedDays: number;
    shortDutyDays: number;
    compliantDays: number;
  };
  totals: {
    campusMinutes: number;
    breakMinutes: number;
    dutyMinutes: number;
    expectedDutyMinutes: number;
    complianceRate: number;
  };
  todayDateKey: string;
}

export interface AttendanceRealtimeEvent {
  teacherId: string;
  dateKey: string;
  status: AttendanceStatus;
  source: AttendanceSource;
  updatedAt: string;
}
