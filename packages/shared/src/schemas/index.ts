import { z } from "zod";
import { parseLoginIdentifier } from "../utils/index.js";
import {
  ASSIGNMENT_SCOPES,
  ASSIGNMENT_STRATEGIES,
  ATTENDANCE_STATUSES,
  LEAVE_STATUSES,
  LEAVE_TYPES,
  NOTIFICATION_TYPES,
  STAGES,
  SUBSTITUTION_STATUSES,
} from "../constants/index.js";

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Choose a valid record.");

export const optionalObjectIdSchema = z
  .union([objectIdSchema, z.literal("")])
  .optional()
  .transform((value) => (value ? value : undefined));

export const dateKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date such as 2026-11-29.");

export const monthKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}$/, "Use a month such as 2026-11.");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .regex(/[A-Z]/, "Include at least one uppercase letter.")
  .regex(/[a-z]/, "Include at least one lowercase letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const indianMobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.");

/**
 * `identifier` is the canonical login field (email or linked mobile number).
 * `email` remains accepted as a legacy alias so existing clients keep working.
 */
export const loginSchema = z
  .object({
    identifier: z.string().trim().max(160).optional(),
    email: z.string().trim().max(160).optional(),
    password: z.string().min(1, "Password is required."),
  })
  .refine((data) => Boolean(data.identifier?.trim() || data.email?.trim()), {
    message: "Enter your email or mobile number.",
    path: ["identifier"],
  })
  .refine(
    (data) => parseLoginIdentifier(data.identifier?.trim() || data.email?.trim() || "") !== null,
    {
      message: "Enter a valid email address or 10-digit mobile number.",
      path: ["identifier"],
    },
  );

export const accountUpdateSchema = z.object({
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  phone: indianMobileSchema,
  currentPassword: z.string().min(1, "Enter your current password to save sign-in changes."),
});

export const avatarUploadSchema = z.object({
  dataUrl: z
    .string()
    .trim()
    .min(32, "Choose an image to upload.")
    .max(700_000, "The processed image is too large. Choose a different photo.")
    .regex(
      /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/,
      "Choose a JPEG, PNG, or WebP image.",
    ),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name must be at most 80 characters."),
    email: z.email("Enter a valid email address.").trim().toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
    qualification: z.string().trim().max(120).optional().or(z.literal("")),
    mainSubjectId: optionalObjectIdSchema,
    experienceYears: z.number().int().min(0).max(60).optional(),
    preferredStages: z.array(z.enum(STAGES)).max(4).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: passwordSchema,
    confirmNewPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Passwords do not match.",
    path: ["confirmNewPassword"],
  });

export const teacherStatusUpdateSchema = z
  .object({
    status: z.enum(["active", "rejected", "suspended", "pending"]),
    note: z.string().trim().max(500, "Keep the note under 500 characters.").optional(),
  })
  .refine((data) => data.status !== "rejected" || (data.note?.length ?? 0) >= 3, {
    message: "Add a short reason for the rejection.",
    path: ["note"],
  });

export const teacherUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.")
    .optional(),
  qualification: z.string().trim().max(120).optional(),
  experienceYears: z.number().int().min(0).max(60).optional(),
  mainSubjectId: z.union([objectIdSchema, z.null()]).optional(),
  extraSubjectIds: z.array(objectIdSchema).max(8).optional(),
  preferredStages: z.array(z.enum(STAGES)).max(4).optional(),
  gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).nullable().optional(),
  dateOfBirth: z.string().trim().nullable().optional(),
  joiningDate: z.string().trim().nullable().optional(),
  address: z.string().trim().max(240).optional(),
  emergencyContact: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.")
    .optional()
    .or(z.literal("")),
  bio: z.string().trim().max(400).optional(),
});

export const teacherCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the teacher's name.").max(80),
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
  password: passwordSchema,
  mainSubjectId: optionalObjectIdSchema,
  qualification: z.string().trim().max(120).optional().or(z.literal("")),
  experienceYears: z.number().int().min(0).max(60).optional(),
});

export const teacherProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name.").max(80).optional(),
  qualification: z.string().trim().max(120).optional(),
  experienceYears: z.number().int().min(0).max(60).optional(),
  address: z.string().trim().max(240).optional(),
  emergencyContact: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.")
    .optional()
    .or(z.literal("")),
  bio: z.string().trim().max(400).optional(),
  preferredStages: z.array(z.enum(STAGES)).max(4).optional(),
});

export const subjectUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  shortName: z.string().trim().min(1).max(20).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #6366f1.")
    .optional(),
  applicableStages: z.array(z.enum(STAGES)).min(1).max(4).optional(),
  active: z.boolean().optional(),
});

export const classLevelUpdateSchema = z.object({
  name: z.string().trim().min(2).max(40).optional(),
  sectionCount: z.coerce.number().int().min(1).max(10).optional(),
  active: z.boolean().optional(),
});

export const sectionCreateSchema = z.object({
  classLevelId: objectIdSchema,
  name: z.string().trim().min(1, "Enter a section name.").max(4),
  room: z.string().trim().max(20).optional().or(z.literal("")),
  capacity: z.coerce.number().int().min(1).max(120).optional(),
});

export const sectionUpdateSchema = z.object({
  room: z.string().trim().max(20).optional(),
  capacity: z.coerce.number().int().min(1).max(120).optional(),
  classTeacherId: z.union([objectIdSchema, z.null()]).optional(),
  active: z.boolean().optional(),
});

export const curriculumRuleUpdateSchema = z.object({
  weeklyPeriods: z.coerce.number().int().min(0).max(48).optional(),
  maxPerDay: z.coerce.number().int().min(1).max(8).optional(),
  firstPeriodEligible: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const teacherListQuerySchema = z.object({
  status: z.enum(["all", "pending", "active", "suspended", "rejected"]).optional().default("all"),
  search: z.string().trim().max(80).optional(),
  subjectId: optionalObjectIdSchema,
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const auditListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(30),
    entityType: z.string().trim().max(40).optional(),
    action: z.string().trim().max(60).optional(),
    actorId: optionalObjectIdSchema,
    entityId: z.string().trim().max(60).optional(),
    search: z.string().trim().max(80).optional(),
    from: dateKeySchema.optional(),
    to: dateKeySchema.optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "The start date must be on or before the end date.",
    path: ["to"],
  });

export const academicYearQuerySchema = z.object({
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Use an academic year such as 2026-27.")
    .optional(),
});

/* ------------------------------------------------------------------ */
/* Phase 3 — attendance schemas                                        */
/* ------------------------------------------------------------------ */

export const attendanceStatusSchema = z.enum(ATTENDANCE_STATUSES);

export const adminAttendanceUpsertSchema = z.object({
  dateKey: dateKeySchema,
  status: attendanceStatusSchema,
  note: z.string().trim().max(300, "Keep the note under 300 characters.").optional(),
  checkInAt: z.union([z.iso.datetime({ offset: true }), z.null()]).optional(),
  checkOutAt: z.union([z.iso.datetime({ offset: true }), z.null()]).optional(),
  dutyMinutes: z.coerce.number().int().min(0).max(720).optional(),
  autoCover: z.boolean().optional().default(false),
});

export const adminAttendanceBulkSchema = z.object({
  dateKey: dateKeySchema,
  entries: z
    .array(
      z.object({
        teacherId: objectIdSchema,
        status: attendanceStatusSchema,
        note: z.string().trim().max(300).optional(),
      }),
    )
    .min(1, "Add at least one attendance entry.")
    .max(200, "A bulk update is limited to 200 entries."),
  autoCover: z.boolean().optional().default(false),
});

export const adminAttendanceListQuerySchema = z.object({
  dateKey: dateKeySchema.optional(),
  status: z
    .enum(["all", ...ATTENDANCE_STATUSES] as const)
    .optional()
    .default("all"),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const teacherAttendanceHistoryQuerySchema = z.object({
  from: dateKeySchema.optional(),
  to: dateKeySchema.optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const teacherAttendanceMonthQuerySchema = z.object({
  month: monthKeySchema.optional(),
});

export const attendanceRangeQuerySchema = z.object({
  from: dateKeySchema.optional(),
  to: dateKeySchema.optional(),
  format: z.enum(["csv"]).optional().default("csv"),
});

export const holidayCreateSchema = z.object({
  dateKey: dateKeySchema,
  name: z.string().trim().min(2, "Name the holiday.").max(80),
});

export const holidayRangeQuerySchema = z.object({
  from: dateKeySchema.optional(),
  to: dateKeySchema.optional(),
});

/* ------------------------------------------------------------------ */
/* Phase 4 — teaching assignment schemas                               */
/* ------------------------------------------------------------------ */

export const assignmentUpsertSchema = z.object({
  teacherId: objectIdSchema.nullable(),
});

export const autoAllocateAssignmentsSchema = z.object({
  scope: z.enum(ASSIGNMENT_SCOPES).optional().default("all"),
  strategy: z.enum(ASSIGNMENT_STRATEGIES).optional().default("replace"),
  apply: z.boolean().optional().default(false),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type AccountUpdateInput = z.infer<typeof accountUpdateSchema>;
export type AvatarUploadInput = z.infer<typeof avatarUploadSchema>;
export type TeacherStatusUpdateInput = z.infer<typeof teacherStatusUpdateSchema>;
export type TeacherUpdateInput = z.infer<typeof teacherUpdateSchema>;
export type TeacherCreateInput = z.infer<typeof teacherCreateSchema>;
export type TeacherProfileUpdateInput = z.infer<typeof teacherProfileUpdateSchema>;
export type SubjectUpdateInput = z.infer<typeof subjectUpdateSchema>;
export type ClassLevelUpdateInput = z.infer<typeof classLevelUpdateSchema>;
export type SectionCreateInput = z.infer<typeof sectionCreateSchema>;
export type SectionUpdateInput = z.infer<typeof sectionUpdateSchema>;
export type CurriculumRuleUpdateInput = z.infer<typeof curriculumRuleUpdateSchema>;
export type TeacherListQuery = z.infer<typeof teacherListQuerySchema>;
export type AuditListQuery = z.infer<typeof auditListQuerySchema>;
export type AdminAttendanceUpsertInput = z.infer<typeof adminAttendanceUpsertSchema>;
export type AdminAttendanceBulkInput = z.infer<typeof adminAttendanceBulkSchema>;
export type AdminAttendanceListQuery = z.infer<typeof adminAttendanceListQuerySchema>;
export type TeacherAttendanceHistoryQuery = z.infer<typeof teacherAttendanceHistoryQuerySchema>;
export type TeacherAttendanceMonthQuery = z.infer<typeof teacherAttendanceMonthQuerySchema>;
export type AttendanceRangeQuery = z.infer<typeof attendanceRangeQuerySchema>;
export type HolidayCreateInput = z.infer<typeof holidayCreateSchema>;
export type AssignmentUpsertInput = z.infer<typeof assignmentUpsertSchema>;
export type AutoAllocateAssignmentsInput = z.infer<typeof autoAllocateAssignmentsSchema>;

/* ------------------------------------------------------------------ */
/* Phase 5 — timetable schemas                                         */
/* ------------------------------------------------------------------ */

export const timetableGenerateSchema = z.object({
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Use an academic year such as 2026-27.")
    .optional(),
  effectiveFrom: dateKeySchema,
  seed: z.coerce.number().int().min(0).max(2_147_483_647).optional(),
  replaceDraftId: optionalObjectIdSchema,
  name: z.string().trim().max(80).optional(),
});

export const timetablePublishSchema = z.object({
  confirmSoftWarnings: z.boolean().optional().default(false),
  effectiveFrom: dateKeySchema.optional(),
});

export const timetableSlotQuerySchema = z.object({
  sectionId: optionalObjectIdSchema,
  teacherId: optionalObjectIdSchema,
  dayOfWeek: z.coerce.number().int().min(1).max(6).optional(),
});

export const timetableSlotUpdateSchema = z
  .object({
    subjectId: objectIdSchema.optional(),
    teacherId: z.union([objectIdSchema, z.null()]).optional(),
    room: z.string().trim().max(20).optional(),
    label: z.string().trim().max(60).optional(),
    swapWithSlotId: objectIdSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one slot field.",
  });

export const timetableWeekQuerySchema = z.object({
  weekStart: dateKeySchema.optional(),
});

export type TimetableGenerateInputSchema = z.infer<typeof timetableGenerateSchema>;
export type TimetablePublishInputSchema = z.infer<typeof timetablePublishSchema>;
export type TimetableSlotQuery = z.infer<typeof timetableSlotQuerySchema>;
export type TimetableSlotUpdateInputSchema = z.infer<typeof timetableSlotUpdateSchema>;
export type TimetableWeekQuery = z.infer<typeof timetableWeekQuerySchema>;

/* ------------------------------------------------------------------ */
/* Phase 6 — leave and substitution schemas                            */
/* ------------------------------------------------------------------ */

export const leaveCreateSchema = z
  .object({
    fromDateKey: dateKeySchema,
    toDateKey: dateKeySchema,
    type: z.enum(LEAVE_TYPES),
    reason: z
      .string()
      .trim()
      .min(3, "Add a short reason.")
      .max(300, "Keep the reason under 300 characters."),
  })
  .refine((value) => value.fromDateKey <= value.toDateKey, {
    message: "The start date must be on or before the end date.",
    path: ["toDateKey"],
  });

export const leaveReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewNote: z.string().trim().max(300).optional(),
});

export const leaveListQuerySchema = z.object({
  status: z.enum(LEAVE_STATUSES).optional(),
  teacherId: optionalObjectIdSchema,
  from: dateKeySchema.optional(),
  to: dateKeySchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const teacherLeaveListQuerySchema = z.object({
  status: z.enum(LEAVE_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const substitutionListQuerySchema = z.object({
  dateKey: dateKeySchema.optional(),
  status: z.enum(SUBSTITUTION_STATUSES).optional(),
  teacherId: optionalObjectIdSchema,
  sectionId: optionalObjectIdSchema,
});

export const substitutionGenerateSchema = z.object({
  dateKey: dateKeySchema,
  teacherId: optionalObjectIdSchema,
  force: z.boolean().optional().default(false),
});

export const substitutionUpdateSchema = z
  .object({
    substituteTeacherId: optionalObjectIdSchema,
    status: z.enum(["cancelled", "self_study", "combined"]).optional(),
    allowOverload: z.boolean().optional().default(false),
    notes: z.string().trim().max(300).optional(),
  })
  .refine(
    (value) => Boolean(value.substituteTeacherId) !== Boolean(value.status),
    "Choose either a substitute or a fallback status.",
  );

export const substitutionCandidatesQuerySchema = z.object({
  allowOverload: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export const teacherSubstitutionListQuerySchema = z
  .object({
    from: dateKeySchema.optional(),
    to: dateKeySchema.optional(),
    status: z.enum(SUBSTITUTION_STATUSES).optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "The start date must be on or before the end date.",
    path: ["to"],
  });

export const substitutionDeclineSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Add a short reason.")
    .max(300, "Keep the reason under 300 characters."),
});

export const fairnessQuerySchema = z.object({
  weekStart: dateKeySchema.optional(),
});

export type LeaveCreateInputSchema = z.infer<typeof leaveCreateSchema>;
export type LeaveReviewInputSchema = z.infer<typeof leaveReviewSchema>;
export type LeaveListQuery = z.infer<typeof leaveListQuerySchema>;
export type TeacherLeaveListQuery = z.infer<typeof teacherLeaveListQuerySchema>;
export type SubstitutionListQuery = z.infer<typeof substitutionListQuerySchema>;
export type SubstitutionGenerateInputSchema = z.infer<typeof substitutionGenerateSchema>;
export type SubstitutionUpdateInputSchema = z.infer<typeof substitutionUpdateSchema>;
export type SubstitutionCandidatesQuery = z.infer<typeof substitutionCandidatesQuerySchema>;
export type TeacherSubstitutionListQuery = z.infer<typeof teacherSubstitutionListQuerySchema>;
export type SubstitutionDeclineInput = z.infer<typeof substitutionDeclineSchema>;
export type FairnessQuery = z.infer<typeof fairnessQuerySchema>;

/* ------------------------------------------------------------------ */
/* Phase 7 — notifications, settings, and reports                      */
/* ------------------------------------------------------------------ */

export const notificationListQuerySchema = z.object({
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
  type: z.enum(NOTIFICATION_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const reportFormatSchema = z.enum(["json", "csv"]).optional().default("json");

export const reportRangeQuerySchema = z
  .object({
    from: dateKeySchema.optional(),
    to: dateKeySchema.optional(),
    teacherId: optionalObjectIdSchema,
    format: reportFormatSchema,
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "The start date must be on or before the end date.",
    path: ["to"],
  });

export const reportWeekQuerySchema = z.object({
  weekStart: dateKeySchema.optional(),
  format: reportFormatSchema,
});

export const coverageReportQuerySchema = z.object({
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Use an academic year such as 2026-27.")
    .optional(),
  format: reportFormatSchema,
});

export const teacherWorkloadQuerySchema = z.object({
  weekStart: dateKeySchema.optional(),
});

export const teacherAttendanceReportQuerySchema = z
  .object({
    month: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}$/, "Use a month such as 2026-12.")
      .optional(),
    from: dateKeySchema.optional(),
    to: dateKeySchema.optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "The start date must be on or before the end date.",
    path: ["to"],
  });

const timeOfDaySchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time such as 08:20.");

const fairnessWeightsSchema = z.object({
  subjectMatch: z.coerce.number().int().min(0).max(100),
  freePeriods: z.coerce.number().int().min(0).max(100),
  substitutionsTaken: z.coerce.number().int().min(0).max(100),
  loadRatio: z.coerce.number().int().min(0).max(100),
  recency: z.coerce.number().int().min(0).max(100),
});

export const schoolSettingsUpdateSchema = z.object({
  schoolName: z.string().trim().min(2).max(120).optional(),
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Use an academic year such as 2026-27.")
    .optional(),
  timezone: z.string().trim().min(3).max(60).optional(),
  workingDays: z.array(z.number().int().min(1).max(6)).min(1).max(6).optional(),
  dayStart: timeOfDaySchema.optional(),
  dayEnd: timeOfDaySchema.optional(),
  campusMinutesPerDay: z.coerce.number().int().min(60).max(1440).optional(),
  officialBreakMinutes: z.coerce.number().int().min(0).max(600).optional(),
  assemblyMinutes: z.coerce.number().int().min(0).max(120).optional(),
  firstPeriodStart: timeOfDaySchema.optional(),
  periods: z
    .array(
      z.object({
        periodNo: z.coerce.number().int().min(1).max(12),
        durationMinutes: z.coerce.number().int().min(5).max(180),
      }),
    )
    .min(1)
    .max(12)
    .optional(),
  lunch: z
    .object({
      afterPeriod: z.coerce.number().int().min(1).max(12),
      durationMinutes: z.coerce.number().int().min(0).max(180),
    })
    .optional(),
  attendanceCutoff: timeOfDaySchema.optional(),
  requiredDutyMinutes: z.coerce.number().int().min(0).max(1440).optional(),
  maxPeriodsPerDay: z.coerce.number().int().min(1).max(12).optional(),
  maxPeriodsPerWeek: z.coerce.number().int().min(1).max(60).optional(),
  allowOverloadForSubstitution: z.boolean().optional(),
  allowGeneralCover: z.boolean().optional(),
  fairnessWeights: fairnessWeightsSchema.optional(),
  extraSubjectsPerWeek: z.coerce.number().int().min(0).max(12).optional(),
  mainSubjectsStartDay: z.boolean().optional(),
  saturday: z
    .object({
      yogaPeriod: z.coerce.number().int().min(1).max(12),
      activityPeriods: z.array(z.number().int().min(1).max(12)).min(1).max(6),
    })
    .optional(),
  autoCloseAttendance: z.boolean().optional(),
  notificationToggles: z
    .object({
      substitutions: z.boolean(),
      leaves: z.boolean(),
      attendance: z.boolean(),
      timetables: z.boolean(),
    })
    .optional(),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
export type ReportRangeQuery = z.infer<typeof reportRangeQuerySchema>;
export type ReportWeekQuery = z.infer<typeof reportWeekQuerySchema>;
export type CoverageReportQuery = z.infer<typeof coverageReportQuerySchema>;
export type TeacherWorkloadQuery = z.infer<typeof teacherWorkloadQuerySchema>;
export type TeacherAttendanceReportQuery = z.infer<typeof teacherAttendanceReportQuerySchema>;
export type SchoolSettingsUpdateInputSchema = z.infer<typeof schoolSettingsUpdateSchema>;
