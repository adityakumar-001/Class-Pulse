import type { Role, Stage, SubjectType, UserStatus } from "../constants/index.js";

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
