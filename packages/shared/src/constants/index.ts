export const ROLES = ["admin", "teacher"] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ["pending", "active", "rejected", "suspended"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const STAGES = ["pre_primary", "primary", "middle", "secondary"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  pre_primary: "Pre-primary",
  primary: "Primary",
  middle: "Middle",
  secondary: "Secondary",
};

export const SUBJECT_TYPES = ["main", "extra", "special"] as const;
export type SubjectType = (typeof SUBJECT_TYPES)[number];

export const SUBJECT_TYPE_LABELS: Record<SubjectType, string> = {
  main: "Main subject",
  extra: "Activity subject",
  special: "Saturday special",
};

export interface SubjectDefinition {
  key: string;
  name: string;
  shortName: string;
  color: string;
}

/** The five subjects the admin allocates as core teaching load. */
export const MAIN_SUBJECTS: readonly SubjectDefinition[] = [
  { key: "math", name: "Mathematics", shortName: "Math", color: "#6366f1" },
  { key: "science", name: "Science", shortName: "Science", color: "#0ea5e9" },
  { key: "english", name: "English", shortName: "English", color: "#8b5cf6" },
  { key: "hindi", name: "Hindi", shortName: "Hindi", color: "#f59e0b" },
  { key: "social_science", name: "Social Science", shortName: "SST", color: "#10b981" },
] as const;

/** Activity subjects, two periods per week for every section. */
export const EXTRA_SUBJECTS: readonly SubjectDefinition[] = [
  { key: "game", name: "Game", shortName: "Game", color: "#f97316" },
  { key: "moral", name: "Moral Classes", shortName: "Moral", color: "#ec4899" },
  { key: "computer", name: "Computer", shortName: "Computer", color: "#06b6d4" },
  { key: "library", name: "Library", shortName: "Library", color: "#84cc16" },
] as const;

/** Fixed Saturday specials. */
export const SPECIAL_SUBJECTS: readonly SubjectDefinition[] = [
  { key: "yoga_pt", name: "Yoga / PT", shortName: "Yoga/PT", color: "#14b8a6" },
  {
    key: "extra_activity",
    name: "Extra Curriculum Activity",
    shortName: "Activity",
    color: "#a855f7",
  },
] as const;

export const ALL_SUBJECTS: readonly SubjectDefinition[] = [
  ...MAIN_SUBJECTS,
  ...EXTRA_SUBJECTS,
  ...SPECIAL_SUBJECTS,
];

export interface ClassLevelDefinition {
  name: string;
  stage: Stage;
  order: number;
  sectionCount: number;
}

/** 13 class levels, 48 sections. */
export const CLASS_LEVELS: readonly ClassLevelDefinition[] = [
  { name: "Pre-Nursery", stage: "pre_primary", order: 0, sectionCount: 3 },
  { name: "Nursery", stage: "pre_primary", order: 1, sectionCount: 3 },
  { name: "L.K.G.", stage: "pre_primary", order: 2, sectionCount: 3 },
  { name: "Class 1", stage: "primary", order: 3, sectionCount: 4 },
  { name: "Class 2", stage: "primary", order: 4, sectionCount: 4 },
  { name: "Class 3", stage: "primary", order: 5, sectionCount: 4 },
  { name: "Class 4", stage: "middle", order: 6, sectionCount: 5 },
  { name: "Class 5", stage: "middle", order: 7, sectionCount: 5 },
  { name: "Class 6", stage: "middle", order: 8, sectionCount: 5 },
  { name: "Class 7", stage: "middle", order: 9, sectionCount: 5 },
  { name: "Class 8", stage: "secondary", order: 10, sectionCount: 3 },
  { name: "Class 9", stage: "secondary", order: 11, sectionCount: 2 },
  { name: "Class 10", stage: "secondary", order: 12, sectionCount: 2 },
] as const;

export const SECTION_LETTERS = ["A", "B", "C", "D", "E"] as const;

export const TOTAL_SECTIONS = CLASS_LEVELS.reduce((total, level) => total + level.sectionCount, 0);

export const WORKING_DAYS = [1, 2, 3, 4, 5, 6] as const;

export const PERIODS = [
  { periodNo: 1, durationMinutes: 40 },
  { periodNo: 2, durationMinutes: 30 },
  { periodNo: 3, durationMinutes: 30 },
  { periodNo: 4, durationMinutes: 30 },
  { periodNo: 5, durationMinutes: 30 },
  { periodNo: 6, durationMinutes: 30 },
  { periodNo: 7, durationMinutes: 30 },
  { periodNo: 8, durationMinutes: 30 },
] as const;

export const SCHOOL_DAY = {
  timezone: "Asia/Kolkata",
  campusMinutes: 480,
  activeDutyMinutes: 360,
  officialBreakMinutes: 120,
  periodCount: 8,
  instructionMinutes: 250,
  lunchAfterPeriod: 4,
  lunchMinutes: 30,
  defaultStart: "08:00",
  defaultEnd: "16:00",
  periods: PERIODS,
  workingDays: WORKING_DAYS,
} as const;

export const SATURDAY_RULES = {
  yogaPeriod: 1,
  activityPeriods: [7, 8],
  regularPeriods: [2, 3, 4, 5, 6],
} as const;

export const WEEKLY_QUOTA = {
  mainPeriods: 37,
  extraPeriods: 8,
  extraPeriodsPerSubject: 2,
  saturdaySpecials: 3,
  totalSlots: 48,
} as const;

/* ------------------------------------------------------------------ */
/* Teaching assignments                                                */
/* ------------------------------------------------------------------ */

/** Weekly teaching limits. The remaining slots stay free for prep and cover. */
export const TEACHING_LOAD = {
  weeklySlots: 48,
  targetPeriodsPerWeek: 36,
  maxPeriodsPerWeek: 36,
  targetPeriodsPerDay: 6,
  maxPeriodsPerDay: 6,
} as const;

export const ASSIGNMENT_SCOPES = ["main", "extra", "all"] as const;
export type AssignmentScope = (typeof ASSIGNMENT_SCOPES)[number];

export const ASSIGNMENT_SCOPE_LABELS: Record<AssignmentScope, string> = {
  main: "Main subjects",
  extra: "Activity subjects",
  all: "Main and activity subjects",
};

export const ASSIGNMENT_STRATEGIES = ["replace", "fill_gaps"] as const;
export type AssignmentStrategy = (typeof ASSIGNMENT_STRATEGIES)[number];

export const ASSIGNMENT_STRATEGY_LABELS: Record<AssignmentStrategy, string> = {
  replace: "Rebalance every assignment in scope",
  fill_gaps: "Only fill uncovered subjects",
};

export const ASSIGNMENT_SOURCES = ["manual", "auto"] as const;
export type AssignmentSource = (typeof ASSIGNMENT_SOURCES)[number];

export const ASSIGNMENT_SOURCE_LABELS: Record<AssignmentSource, string> = {
  manual: "Manual",
  auto: "Auto-allocated",
};

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* ------------------------------------------------------------------ */

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "late",
  "half_day",
  "leave",
  "not_marked",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  half_day: "Half day",
  leave: "On leave",
  not_marked: "Not marked",
};

export const ATTENDANCE_SOURCES = ["self", "admin", "system", "leave"] as const;
export type AttendanceSource = (typeof ATTENDANCE_SOURCES)[number];

export const ATTENDANCE_SOURCE_LABELS: Record<AttendanceSource, string> = {
  self: "Self check-in",
  admin: "Admin",
  system: "System",
  leave: "Leave",
};

/**
 * The 8-hour campus day and 6-hour active-duty target. Break windows are
 * illustrative defaults until the school settings module arrives in Phase 7.
 * They total the 120 official break minutes, so a full 08:00-16:00 day yields
 * exactly 360 active-duty minutes.
 */
export const ATTENDANCE_POLICY = {
  timezone: "Asia/Kolkata",
  utcOffset: "+05:30",
  dayStart: "08:00",
  dayEnd: "16:00",
  cutoff: "08:15",
  campusMinutes: 480,
  officialBreakMinutes: 120,
  requiredDutyMinutes: 360,
  breakWindows: [
    { label: "Lunch", start: "10:30", end: "11:00" },
    { label: "Prep & recess", start: "13:00", end: "14:30" },
  ],
  /** Self check-in opens 60 minutes before the campus day. */
  checkInOpens: "07:00",
} as const;

/** Operational sort order: unmarked and absent teachers surface first. */
export const ATTENDANCE_STATUS_PRIORITY: Record<AttendanceStatus, number> = {
  not_marked: 0,
  absent: 1,
  leave: 2,
  half_day: 3,
  late: 4,
  present: 5,
};

/** Indian academic years run April to March. */
export const ACADEMIC_YEAR_START_MONTH = 4;

export const API_PREFIX = "/api/v1";
export const REFRESH_COOKIE_NAME = "cp_refresh";
/** Non-httpOnly hint so the client only attempts a refresh when a session may exist. */
export const SESSION_HINT_COOKIE_NAME = "cp_session";

/* ------------------------------------------------------------------ */
/* Timetable                                                           */
/* ------------------------------------------------------------------ */

export const TIMETABLE_STATUSES = ["draft", "published", "archived"] as const;
export type TimetableStatus = (typeof TIMETABLE_STATUSES)[number];

export const TIMETABLE_STATUS_LABELS: Record<TimetableStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

export const TIMETABLE_SLOT_TYPES = ["main", "extra", "special", "activity"] as const;
export type TimetableSlotType = (typeof TIMETABLE_SLOT_TYPES)[number];

export const TIMETABLE_SLOT_TYPE_LABELS: Record<TimetableSlotType, string> = {
  main: "Main subject",
  extra: "Activity subject",
  special: "Saturday special",
  activity: "Saturday activity",
};

/**
 * Timetable clock rules. The 36-period weekly load is exact; because a school
 * day has eight section periods but Saturday carries three fixed specials, a
 * teacher's six-period average becomes 6/7 periods on weekdays and four on
 * Saturday. These are hard caps, not targets the generator may exceed.
 */
export const TIMETABLE_POLICY = {
  weekdayTeacherPeriodCap: 7,
  saturdayTeacherPeriodCap: 5,
  targetWeekdayPeriods: [6, 7] as const,
  targetSaturdayPeriods: 4,
  maxGenerationAttempts: 6,
  maxDayBalanceIterations: 1_200_000,
} as const;

export const TIMETABLE_DAY_LABELS: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export const TIMETABLE_DAY_SHORT_LABELS: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
};

export const TIMETABLE_PERIOD_LABELS: Record<number, string> = {
  1: "P1",
  2: "P2",
  3: "P3",
  4: "P4",
  5: "P5",
  6: "P6",
  7: "P7",
  8: "P8",
};

export const TIMETABLE_CONFLICT_CODES = [
  "MISSING_SLOT",
  "DUPLICATE_SLOT",
  "TEACHER_DOUBLE_BOOKED",
  "MISSING_TEACHER",
  "TEACHER_OVER_WEEKLY_CAP",
  "TEACHER_OVER_DAY_CAP",
  "MISSING_SUBJECT_QUOTA",
  "EXCESS_SUBJECT_QUOTA",
  "P1_NOT_MAIN",
  "SATURDAY_SPECIAL_MISSING",
  "SUBJECT_MAX_PER_DAY",
  "EXTRA_DUPLICATE_DAY",
  "FIXED_SLOT_MODIFIED",
  "TEACHER_SUBJECT_MISMATCH",
  "ASSIGNMENT_MISMATCH",
  "ROOM_MISSING",
  "TEACHER_DAY_OVER_TARGET",
] as const;
export type TimetableConflictCode = (typeof TIMETABLE_CONFLICT_CODES)[number];

export const TIMETABLE_CONFLICT_LABELS: Record<TimetableConflictCode, string> = {
  MISSING_SLOT: "Missing slot",
  DUPLICATE_SLOT: "Duplicate slot",
  TEACHER_DOUBLE_BOOKED: "Teacher double-booked",
  MISSING_TEACHER: "Missing teacher",
  TEACHER_OVER_WEEKLY_CAP: "Weekly cap exceeded",
  TEACHER_OVER_DAY_CAP: "Daily cap exceeded",
  MISSING_SUBJECT_QUOTA: "Subject quota short",
  EXCESS_SUBJECT_QUOTA: "Subject quota exceeded",
  P1_NOT_MAIN: "P1 is not a main subject",
  SATURDAY_SPECIAL_MISSING: "Saturday special missing",
  SUBJECT_MAX_PER_DAY: "Too many periods in a day",
  EXTRA_DUPLICATE_DAY: "Activity repeated on a day",
  FIXED_SLOT_MODIFIED: "Fixed slot changed",
  TEACHER_SUBJECT_MISMATCH: "Teacher-subject mismatch",
  ASSIGNMENT_MISMATCH: "Assignment changed",
  ROOM_MISSING: "Room missing",
  TEACHER_DAY_OVER_TARGET: "Heavy teaching day",
};

/* ------------------------------------------------------------------ */
/* Phase 6 — leave, substitutions, and fairness                        */
/* ------------------------------------------------------------------ */

export const LEAVE_TYPES = ["casual", "sick", "comp_off", "other"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  casual: "Casual leave",
  sick: "Sick leave",
  comp_off: "Comp off",
  other: "Other",
};

export const LEAVE_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export const SUBSTITUTION_STATUSES = [
  "pending",
  "accepted",
  "completed",
  "missed",
  "uncovered",
  "self_study",
  "combined",
  "cancelled",
] as const;
export type SubstitutionStatus = (typeof SUBSTITUTION_STATUSES)[number];

export const SUBSTITUTION_STATUS_LABELS: Record<SubstitutionStatus, string> = {
  pending: "Awaiting acceptance",
  accepted: "Accepted",
  completed: "Completed",
  missed: "Missed",
  uncovered: "Uncovered",
  self_study: "Self study",
  combined: "Combined class",
  cancelled: "Cancelled",
};

/** Statuses that still occupy the substitute's free period. */
export const ACTIVE_SUBSTITUTION_STATUSES: readonly SubstitutionStatus[] = [
  "pending",
  "accepted",
] as const;

export const SUBSTITUTION_REASONS = [
  "teacher_absent",
  "leave",
  "manual",
  "reassignment",
] as const;
export type SubstitutionReason = (typeof SUBSTITUTION_REASONS)[number];

export const SUBSTITUTION_REASON_LABELS: Record<SubstitutionReason, string> = {
  teacher_absent: "Teacher absent",
  leave: "Approved leave",
  manual: "Manual assignment",
  reassignment: "Reassignment",
};

export const SUBSTITUTION_ASSIGNERS = ["auto", "admin"] as const;
export type SubstitutionAssigner = (typeof SUBSTITUTION_ASSIGNERS)[number];

/**
 * Fair-cover policy. Teachers stay at exactly 36 assigned periods; cover uses
 * their free periods, so the weekly substitution cap is a separate guard rail.
 * Daily caps match the timetable caps (7 weekdays, 5 Saturday).
 */
export const FAIRNESS_POLICY = {
  maxWeeklySubstitutions: 6,
  weekdayDailyCap: 7,
  saturdayDailyCap: 5,
  targetWeeklyPeriods: 36,
  totalWeeklyPeriods: 48,
  recencyWindowDays: 14,
  maxLeaveDays: 30,
  weights: {
    subjectMatch: 40,
    freePeriods: 25,
    substitutionsTaken: 20,
    loadRatio: 10,
    recency: 5,
  },
} as const;

/**
 * Bell times used by cover generation. Periods already under way are excluded
 * when a teacher is marked absent during the school day. The last period ends
 * at 13:00, matching the published workflow timeline; the campus day continues
 * to 16:00 for duty and preparation.
 */
export const PERIOD_TIMES: Record<number, { start: string; end: string }> = {
  1: { start: "08:20", end: "09:00" },
  2: { start: "09:00", end: "09:30" },
  3: { start: "09:30", end: "10:00" },
  4: { start: "10:00", end: "10:30" },
  5: { start: "11:00", end: "11:30" },
  6: { start: "11:30", end: "12:00" },
  7: { start: "12:00", end: "12:30" },
  8: { start: "12:30", end: "13:00" },
};

export const WEEK_START_DAY = 1;

/* ------------------------------------------------------------------ */
/* Phase 7 — notifications, settings, and reports                      */
/* ------------------------------------------------------------------ */

export const NOTIFICATION_TYPES = [
  "teacher_registered",
  "teacher_approved",
  "teacher_rejected",
  "teacher_suspended",
  "attendance_marked",
  "short_duty",
  "substitution_assigned",
  "substitution_accepted",
  "substitution_declined",
  "substitution_uncovered",
  "timetable_published",
  "leave_submitted",
  "leave_decided",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  teacher_registered: "New registration",
  teacher_approved: "Account approved",
  teacher_rejected: "Registration rejected",
  teacher_suspended: "Account suspended",
  attendance_marked: "Attendance update",
  short_duty: "Short duty",
  substitution_assigned: "Cover assigned",
  substitution_accepted: "Cover accepted",
  substitution_declined: "Cover declined",
  substitution_uncovered: "Cover needed",
  timetable_published: "Timetable published",
  leave_submitted: "Leave request",
  leave_decided: "Leave decision",
};

/** Notification types each role receives; admins only see operational types. */
export const ADMIN_NOTIFICATION_TYPES: NotificationType[] = [
  "teacher_registered",
  "short_duty",
  "substitution_uncovered",
  "leave_submitted",
];

export const REPORT_DEFAULTS = {
  maxRangeDays: 366,
  defaultRangeDays: 30,
  maxRows: 500,
} as const;

export const FAIRNESS_WEIGHT_KEYS = [
  "subjectMatch",
  "freePeriods",
  "substitutionsTaken",
  "loadRatio",
  "recency",
] as const;
export type FairnessWeightKey = (typeof FAIRNESS_WEIGHT_KEYS)[number];

export const FAIRNESS_WEIGHT_LABELS: Record<FairnessWeightKey, string> = {
  subjectMatch: "Subject match",
  freePeriods: "Free periods",
  substitutionsTaken: "Substitutions taken",
  loadRatio: "Load headroom",
  recency: "Recency balance",
};

/**
 * Default settings mirror the fixed v1 school policy. The settings module can
 * tune these values; the client renders the same defaults before the first
 * request resolves.
 */
export const DEFAULT_SCHOOL_SETTINGS = {
  schoolName: "ClassPulse Public School",
  timezone: "Asia/Kolkata",
  workingDays: [1, 2, 3, 4, 5, 6],
  dayStart: ATTENDANCE_POLICY.dayStart,
  dayEnd: ATTENDANCE_POLICY.dayEnd,
  campusMinutesPerDay: SCHOOL_DAY.campusMinutes,
  officialBreakMinutes: SCHOOL_DAY.officialBreakMinutes,
  assemblyMinutes: 10,
  firstPeriodStart: "08:20",
  periods: PERIODS.map((period) => ({ ...period })),
  lunch: { afterPeriod: SCHOOL_DAY.lunchAfterPeriod, durationMinutes: SCHOOL_DAY.lunchMinutes },
  attendanceCutoff: ATTENDANCE_POLICY.cutoff,
  requiredDutyMinutes: SCHOOL_DAY.activeDutyMinutes,
  maxPeriodsPerDay: TEACHING_LOAD.maxPeriodsPerDay,
  maxPeriodsPerWeek: TEACHING_LOAD.maxPeriodsPerWeek,
  allowOverloadForSubstitution: false,
  allowGeneralCover: true,
  fairnessWeights: { ...FAIRNESS_POLICY.weights },
  extraSubjectsPerWeek: WEEKLY_QUOTA.extraPeriodsPerSubject,
  mainSubjectsStartDay: true,
  saturday: {
    yogaPeriod: SATURDAY_RULES.yogaPeriod,
    activityPeriods: [...SATURDAY_RULES.activityPeriods],
  },
  autoCloseAttendance: false,
  notificationToggles: {
    substitutions: true,
    leaves: true,
    attendance: true,
    timetables: true,
  },
} as const;

export type SchoolSettingsDefaults = typeof DEFAULT_SCHOOL_SETTINGS;
