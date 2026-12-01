import type {
  AssignmentScope,
  AssignmentSource,
  AssignmentStrategy,
  AttendanceSource,
  AttendanceStatus,
  Role,
  Stage,
  SubjectType,
  TimetableConflictCode,
  TimetableSlotType,
  TimetableStatus,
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
  sectionName: string;
  className: string;
  classOrder: number;
  room: string;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  subjectColor: string;
  subjectType: SubjectType;
  weeklyPeriods: number;
  source: AssignmentSource;
  updatedAt: string;
}

export interface TeacherWeeklyLoad {
  assignedPeriods: number;
  mainPeriods: number;
  extraPeriods: number;
  substitutionPeriods: number;
  freePeriods: number;
  weeklyCapacity: number;
  maxPeriodsPerWeek: number;
  sectionCount: number;
  subjectCount: number;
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

/* ------------------------------------------------------------------ */
/* Phase 4 — teaching assignments and coverage                         */
/* ------------------------------------------------------------------ */

export interface AssignmentSectionRow {
  id: string;
  classLevelId: string;
  className: string;
  classOrder: number;
  stage: Stage;
  name: string;
  code: string;
  room: string;
  active: boolean;
}

export interface AssignmentSubjectColumn {
  id: string;
  key: string;
  name: string;
  shortName: string;
  type: "main" | "extra";
  color: string;
  order: number;
  weeklyPeriodsLabel: string;
}

export interface AssignmentTeacherLoad {
  teacherId: string;
  fullName: string;
  email: string;
  employeeCode: string | null;
  avatarUrl: string | null;
  mainSubjectId: string | null;
  mainSubjectName: string | null;
  extraSubjectIds: string[];
  extraSubjectNames: string[];
  preferredStages: Stage[];
  assignedPeriods: number;
  mainPeriods: number;
  extraPeriods: number;
  freePeriods: number;
  weeklyCapacity: number;
  maxPeriodsPerWeek: number;
  sectionCount: number;
  subjectCount: number;
  overCap: boolean;
  atCap: boolean;
}

export interface TeachingAssignmentItem {
  id: string;
  academicYear: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  className: string;
  classOrder: number;
  stage: Stage;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  subjectType: SubjectType;
  subjectColor: string;
  teacherId: string;
  teacherName: string;
  employeeCode: string | null;
  avatarUrl: string | null;
  weeklyPeriods: number;
  source: AssignmentSource;
  updatedAt: string;
}

export interface AssignmentCoverage {
  required: number;
  covered: number;
  gaps: number;
  coverageRate: number;
  mainRequired: number;
  mainCovered: number;
  mainGaps: number;
  extraRequired: number;
  extraCovered: number;
  extraGaps: number;
  periodsRequired: number;
  periodsCovered: number;
  unassignedPeriods: number;
  teachersOverCap: number;
  teachersAtCap: number;
}

export interface AssignmentGap {
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  className: string;
  classOrder: number;
  stage: Stage;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  subjectType: SubjectType;
  subjectColor: string;
  weeklyPeriods: number;
}

export interface AssignmentWarning {
  code: string;
  severity: "info" | "warning" | "danger";
  message: string;
  count?: number;
  sectionId?: string;
  subjectId?: string;
  teacherId?: string;
}

export interface AssignmentWorkspaceData {
  academicYear: string;
  generatedAt: string;
  maxWeeklyPeriods: number;
  weeklySlots: number;
  sections: AssignmentSectionRow[];
  subjects: AssignmentSubjectColumn[];
  assignments: TeachingAssignmentItem[];
  teachers: AssignmentTeacherLoad[];
  coverage: AssignmentCoverage;
  gaps: AssignmentGap[];
  warnings: AssignmentWarning[];
}

export interface AssignmentUpsertResult {
  removed: boolean;
  assignment: TeachingAssignmentItem | null;
  teacherLoad: AssignmentTeacherLoad | null;
  coverage: AssignmentCoverage;
  warnings: AssignmentWarning[];
  message: string;
}

export interface AutoAllocateProposalItem {
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  className: string;
  classOrder: number;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  subjectType: SubjectType;
  subjectColor: string;
  teacherId: string;
  teacherName: string;
  employeeCode: string | null;
  weeklyPeriods: number;
  previousTeacherId: string | null;
  previousTeacherName: string | null;
  action: "create" | "update" | "unchanged";
}

export interface AutoAllocateAssignmentResult {
  applied: boolean;
  scope: AssignmentScope;
  strategy: AssignmentStrategy;
  academicYear: string;
  generatedAt: string;
  counts: {
    proposed: number;
    created: number;
    updated: number;
    unchanged: number;
    removed: number;
  };
  assignments: AutoAllocateProposalItem[];
  coverage: AssignmentCoverage;
  loads: AssignmentTeacherLoad[];
  warnings: AssignmentWarning[];
}

export interface TeacherSubjectBreakdown {
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  subjectColor: string;
  subjectType: SubjectType;
  periods: number;
  sectionCount: number;
}

export interface TeacherAssignmentData {
  academicYear: string;
  assignments: TeacherAssignmentSummary[];
  weeklyLoad: TeacherWeeklyLoad;
  subjectBreakdown: TeacherSubjectBreakdown[];
}

/* ------------------------------------------------------------------ */
/* Phase 5 — timetable                                                 */
/* ------------------------------------------------------------------ */

export interface TimetableValidationSummary {
  hardConflicts: number;
  softWarnings: number;
  teacherLoadWarnings: number;
}

export interface TimetableGenerationMeta {
  seed: number;
  durationMs: number;
  attempts: number;
}

export interface TimetableSummary {
  id: string;
  academicYear: string;
  version: number;
  status: TimetableStatus;
  effectiveFrom: string;
  name: string;
  notes: string;
  createdBy: string | null;
  createdByName: string | null;
  publishedBy: string | null;
  publishedByName: string | null;
  publishedAt: string | null;
  validationSummary: TimetableValidationSummary | null;
  generationMeta: TimetableGenerationMeta | null;
  createdAt: string;
  updatedAt: string;
}

export interface TimetableListItem extends TimetableSummary {
  slotCount: number;
  sectionCount: number;
}

export interface TimetableListData {
  academicYear: string;
  publishedId: string | null;
  draftId: string | null;
  items: TimetableListItem[];
}

export interface TimetableSectionRef {
  id: string;
  classLevelId: string;
  className: string;
  classOrder: number;
  name: string;
  code: string;
  room: string;
}

export interface TimetableSubjectRef {
  id: string;
  key: string;
  name: string;
  shortName: string;
  code: string;
  type: SubjectType;
  color: string;
  order: number;
}

export interface TimetableTeacherRef {
  id: string;
  fullName: string;
  employeeCode: string | null;
  mainSubjectId: string | null;
  extraSubjectIds: string[];
}

export interface TimetableSlotItem {
  id: string;
  timetableId: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  className: string;
  classOrder: number;
  dayOfWeek: number;
  periodNo: number;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  subjectColor: string;
  subjectType: SubjectType;
  teacherId: string | null;
  teacherName: string | null;
  teacherEmployeeCode: string | null;
  room: string;
  slotType: TimetableSlotType;
  label: string;
  isFixed: boolean;
  updatedAt: string;
}

export type TimetableConflictSeverity = "danger" | "warning" | "info";

export interface TimetableConflict {
  code: TimetableConflictCode;
  severity: TimetableConflictSeverity;
  message: string;
  sectionId?: string;
  sectionName?: string;
  subjectId?: string;
  subjectName?: string;
  teacherId?: string;
  teacherName?: string;
  dayOfWeek?: number;
  periodNo?: number;
  expected?: number;
  actual?: number;
}

export interface TimetableTeacherLoad {
  teacherId: string;
  teacherName: string;
  employeeCode: string | null;
  periods: number;
  weeklyCap: number;
  mainPeriods: number;
  extraPeriods: number;
  freePeriods: number;
  maxDayLoad: number;
  days: number[];
  targetDays: number[];
  overTargetDays: number[];
}

export interface TimetableValidationReport {
  publishable: boolean;
  hardConflicts: TimetableConflict[];
  softWarnings: TimetableConflict[];
  teacherLoads: TimetableTeacherLoad[];
  summary: {
    hardConflicts: number;
    softWarnings: number;
    teacherLoadWarnings: number;
    totalSlots: number;
    placedSlots: number;
    coveredSections: number;
    totalSections: number;
    teacherCount: number;
  };
}

export interface TimetableDetailData {
  timetable: TimetableSummary;
  validation: TimetableValidationReport;
  sections: TimetableSectionRef[];
  subjects: TimetableSubjectRef[];
  teachers: TimetableTeacherRef[];
}

export interface TimetableSlotsData {
  timetable: TimetableSummary;
  slots: TimetableSlotItem[];
  sections: TimetableSectionRef[];
  subjects: TimetableSubjectRef[];
}

export interface TimetableGenerateInput {
  academicYear?: string;
  effectiveFrom: string;
  seed?: number;
  replaceDraftId?: string;
  name?: string;
}

export interface TimetableGenerateResult {
  timetable: TimetableSummary;
  validation: TimetableValidationReport;
  counts: {
    slots: number;
    sections: number;
    teachers: number;
    durationMs: number;
    attempts: number;
    seed: number;
  };
}

export interface TimetablePublishInput {
  confirmSoftWarnings?: boolean;
  effectiveFrom?: string;
}

export interface TimetablePublishResult {
  timetable: TimetableSummary;
  archivedTimetableId: string | null;
  validation: TimetableValidationReport;
}

export interface TimetableSlotUpdateInput {
  subjectId?: string;
  teacherId?: string | null;
  room?: string;
  label?: string;
  swapWithSlotId?: string;
}

export interface TimetableSlotUpdateResult {
  slot: TimetableSlotItem;
  validation: TimetableValidationReport;
}

export interface TeacherTimetableData {
  timetable: TimetableSummary;
  slots: TimetableSlotItem[];
  sections: TimetableSectionRef[];
  subjects: TimetableSubjectRef[];
}

export interface TimetableTodayData {
  timetable: TimetableSummary | null;
  dateKey: string;
  dayOfWeek: number | null;
  slots: TimetableSlotItem[];
}
