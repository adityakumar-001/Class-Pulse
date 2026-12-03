import crypto from "node:crypto";
import { Types, type QueryFilter } from "mongoose";
import type {
  AdminOverview,
  AuditLogData,
  Stage,
  TeacherCreateInput,
  TeacherDetailData,
  TeacherListItem,
  TeacherListData,
  TeacherListQuery,
  TeacherProfileData,
  TeacherProfileDetail,
  TeacherProfileUpdateInput,
  TeacherStatusResult,
  TeacherStatusUpdateInput,
  TeacherSubjectRef,
  TeacherUpdateInput,
  UserStatus,
  AuditListQuery,
} from "@classpulse/shared";
import { dateKeyToDate, getAcademicYear } from "@classpulse/shared";
import { AuthSession } from "../../models/AuthSession.js";
import { AuditLog } from "../../models/AuditLog.js";
import { ClassLevel } from "../../models/ClassLevel.js";
import { Section } from "../../models/Section.js";
import { Subject, type SubjectDocument } from "../../models/Subject.js";
import {
  TeacherProfile,
  type TeacherGender,
  type TeacherProfileDocument,
} from "../../models/TeacherProfile.js";
import { User, type UserDocument, type UserShape } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { hashPassword } from "../../utils/password.js";
import { assertEmailAvailable, assertPhoneAvailable } from "../../utils/userIdentity.js";
import { getTeacherAssignmentData } from "../assignments/assignment.service.js";
import { toAuthUser } from "../auth/auth.service.js";
import { createNotification } from "../notifications/notification.service.js";

interface TeacherUserLike {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  phone: string;
  role: "admin" | "teacher";
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: Date;
  lastLoginAt: Date | null;
}

interface TeacherProfileLike {
  employeeCode: string | null;
  mainSubjectId: Types.ObjectId | null;
  extraSubjectIds: Types.ObjectId[];
  qualification: string;
  experienceYears: number;
  dateOfBirth: Date | null;
  gender: TeacherGender | null;
  address: string;
  emergencyContact: string;
  bio: string;
  preferredStages: Stage[];
  joiningDate: Date | null;
  approvedAt: Date | null;
  createdAt: Date;
}

const ALLOWED_TRANSITIONS: Record<UserStatus, UserStatus[]> = {
  pending: ["active", "rejected"],
  active: ["suspended"],
  suspended: ["active"],
  rejected: ["pending"],
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toSubjectRef(subject: SubjectDocument): TeacherSubjectRef {
  return {
    id: subject._id.toString(),
    key: subject.key,
    name: subject.name,
    shortName: subject.shortName,
    color: subject.color,
  };
}

function toTeacherListItem(
  user: TeacherUserLike,
  profile: TeacherProfileLike | null,
  subjectMap: Map<string, TeacherSubjectRef>,
): TeacherListItem {
  const mainSubject = profile?.mainSubjectId
    ? (subjectMap.get(profile.mainSubjectId.toString()) ?? null)
    : null;

  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    avatarUrl: user.avatarUrl ?? null,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    employeeCode: profile?.employeeCode ?? null,
    mainSubject,
    qualification: profile?.qualification ?? "",
    experienceYears: profile?.experienceYears ?? 0,
    preferredStages: profile?.preferredStages ?? [],
  };
}

async function subjectMapFor(
  profiles: TeacherProfileLike[],
): Promise<Map<string, TeacherSubjectRef>> {
  const ids = new Set<string>();
  for (const profile of profiles) {
    if (profile.mainSubjectId) ids.add(profile.mainSubjectId.toString());
    for (const extraId of profile.extraSubjectIds) ids.add(extraId.toString());
  }
  const subjects = await Subject.find({ _id: { $in: [...ids] } });
  return new Map(subjects.map((subject) => [subject._id.toString(), toSubjectRef(subject)]));
}

async function getOrCreateProfile(userId: Types.ObjectId): Promise<TeacherProfileDocument> {
  const existing = await TeacherProfile.findOne({ userId });
  if (existing) return existing;
  return TeacherProfile.create({ userId });
}

async function getTeacherDocument(id: string): Promise<UserDocument> {
  if (!Types.ObjectId.isValid(id)) {
    throw AppError.notFound("Teacher not found.", "TEACHER_NOT_FOUND");
  }
  const user = await User.findOne({ _id: id, role: "teacher" });
  if (!user) throw AppError.notFound("Teacher not found.", "TEACHER_NOT_FOUND");
  return user;
}

function parseDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value.trim() === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw AppError.badRequest("Enter a valid date.", "INVALID_DATE");
  }
  return date;
}

async function generateEmployeeCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CP-${year}-`;
  const latest = await TeacherProfile.findOne({ employeeCode: new RegExp(`^${prefix}`) })
    .sort({ employeeCode: -1 })
    .select("employeeCode")
    .lean();

  let sequence = latest?.employeeCode
    ? Number.parseInt(latest.employeeCode.slice(prefix.length), 10) + 1
    : 1;
  if (!Number.isFinite(sequence) || sequence < 1) sequence = 1;

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const code = `${prefix}${String(sequence).padStart(4, "0")}`;
    const exists = await TeacherProfile.exists({ employeeCode: code });
    if (!exists) return code;
    sequence += 1;
  }

  throw new AppError(500, "EMPLOYEE_CODE_ERROR", "Could not generate an employee code.");
}

export async function listTeachers(query: TeacherListQuery): Promise<TeacherListData> {
  const filter: QueryFilter<UserShape> = { role: "teacher" };
  if (query.status !== "all") filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
  }
  if (query.subjectId) {
    const userIds = await TeacherProfile.find({ mainSubjectId: query.subjectId }).distinct(
      "userId",
    );
    filter._id = { $in: userIds };
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  const [profiles, subjects] = await Promise.all([
    TeacherProfile.find({ userId: { $in: users.map((user) => user._id) } }),
    Subject.find({ active: true }),
  ]);
  const profileMap = new Map(profiles.map((profile) => [profile.userId.toString(), profile]));
  const subjectMap = new Map(
    subjects.map((subject) => [subject._id.toString(), toSubjectRef(subject)]),
  );

  return {
    items: users.map((user) =>
      toTeacherListItem(user, profileMap.get(user._id.toString()) ?? null, subjectMap),
    ),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getTeacherDetail(id: string): Promise<TeacherDetailData> {
  const user = await getTeacherDocument(id);
  const profile = await getOrCreateProfile(user._id);
  const subjectMap = await subjectMapFor([profile]);
  const extraSubjects = profile.extraSubjectIds
    .map((subjectId) => subjectMap.get(subjectId.toString()))
    .filter((subject): subject is TeacherSubjectRef => Boolean(subject));

  const profileDetail: TeacherProfileDetail = {
    employeeCode: profile.employeeCode ?? null,
    mainSubject: profile.mainSubjectId
      ? (subjectMap.get(profile.mainSubjectId.toString()) ?? null)
      : null,
    extraSubjects,
    qualification: profile.qualification,
    experienceYears: profile.experienceYears,
    dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.toISOString() : null,
    gender: profile.gender,
    address: profile.address,
    emergencyContact: profile.emergencyContact,
    bio: profile.bio,
    preferredStages: profile.preferredStages,
    joiningDate: profile.joiningDate ? profile.joiningDate.toISOString() : null,
    approvedAt: profile.approvedAt ? profile.approvedAt.toISOString() : null,
    createdAt: profile.createdAt.toISOString(),
  };

  const assignmentData = await getTeacherAssignmentData(user._id.toString());

  return {
    user: toTeacherListItem(user, profile, subjectMap),
    profile: profileDetail,
    assignments: assignmentData.assignments,
    weeklyLoad: assignmentData.weeklyLoad,
  };
}

export async function updateTeacherStatus(
  actor: UserDocument,
  id: string,
  input: TeacherStatusUpdateInput,
): Promise<TeacherStatusResult> {
  const user = await getTeacherDocument(id);

  if (user.status === input.status) {
    throw AppError.conflict("This account already has that status.", "STATUS_UNCHANGED");
  }

  if (!ALLOWED_TRANSITIONS[user.status].includes(input.status)) {
    throw AppError.conflict(
      `A ${user.status} account cannot be moved to ${input.status}.`,
      "INVALID_STATUS_TRANSITION",
    );
  }

  const profile = await getOrCreateProfile(user._id);

  if (input.status === "active") {
    if (!profile.mainSubjectId) {
      throw AppError.badRequest(
        "Assign a main subject to this teacher before approving the account.",
        "MAIN_SUBJECT_REQUIRED",
      );
    }
    if (!profile.employeeCode) {
      profile.employeeCode = await generateEmployeeCode();
    }
    profile.approvedAt = new Date();
    profile.approvedBy = actor._id;
    if (!profile.joiningDate) profile.joiningDate = new Date();
    user.rejectionReason = null;
  }

  if (input.status === "rejected") {
    user.rejectionReason = input.note ?? "Registration was not approved.";
  }

  if (input.status === "pending") {
    user.rejectionReason = null;
  }

  user.status = input.status;
  await Promise.all([user.save(), profile.save()]);

  if (input.status === "suspended" || input.status === "rejected") {
    await AuthSession.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  if (input.status === "active" || input.status === "rejected" || input.status === "suspended") {
    const copy = {
      active: {
        type: "teacher_approved" as const,
        title: "Your account is approved",
        body: "You can now sign in to ClassPulse and view your timetable.",
        link: "/teacher",
      },
      rejected: {
        type: "teacher_rejected" as const,
        title: "Registration not approved",
        body: input.note ?? "Contact the school office for more information.",
        link: "/pending",
      },
      suspended: {
        type: "teacher_suspended" as const,
        title: "Account suspended",
        body: "Contact the school office to restore access.",
        link: "/pending",
      },
    }[input.status];
    await createNotification({
      userId: user._id,
      type: copy.type,
      title: copy.title,
      body: copy.body,
      data: { link: copy.link },
    });
  }

  const subjectMap = await subjectMapFor([profile]);
  const message =
    input.status === "active"
      ? "Teacher approved. They can now sign in."
      : input.status === "rejected"
        ? "Registration rejected and the applicant has been notified."
        : input.status === "suspended"
          ? "Teacher suspended and signed out of all sessions."
          : "Application reopened for review.";

  return {
    user: toTeacherListItem(user, profile, subjectMap),
    message,
  };
}

export async function resetTeacherPassword(id: string): Promise<TeacherStatusResult> {
  const user = await getTeacherDocument(id);
  const temporaryPassword = `Cp${crypto.randomBytes(5).toString("hex")}9a`;

  user.passwordHash = await hashPassword(temporaryPassword);
  user.passwordChangedAt = new Date();
  await user.save();

  await AuthSession.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  const profile = await getOrCreateProfile(user._id);
  const subjectMap = await subjectMapFor([profile]);

  return {
    user: toTeacherListItem(user, profile, subjectMap),
    message: "A temporary password was generated. Share it privately with the teacher.",
    temporaryPassword,
  };
}

export async function createTeacher(input: TeacherCreateInput): Promise<TeacherDetailData> {
  await assertEmailAvailable(input.email);
  await assertPhoneAvailable(input.phone);

  let mainSubjectId: Types.ObjectId | null = null;
  if (input.mainSubjectId) {
    const subject = await Subject.findOne({ _id: input.mainSubjectId, type: "main" });
    if (!subject) {
      throw AppError.badRequest("Choose a valid main subject.", "INVALID_MAIN_SUBJECT");
    }
    mainSubjectId = subject._id;
  }

  const passwordHash = await hashPassword(input.password);
  const user = await User.create({
    fullName: input.fullName,
    email: input.email,
    phone: input.phone,
    passwordHash,
    role: "teacher",
    status: "active",
  });

  try {
    await TeacherProfile.create({
      userId: user._id,
      employeeCode: await generateEmployeeCode(),
      mainSubjectId,
      qualification: input.qualification ?? "",
      experienceYears: input.experienceYears ?? 0,
      approvedAt: new Date(),
      joiningDate: new Date(),
    });
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  return getTeacherDetail(user._id.toString());
}

export async function updateTeacher(
  id: string,
  input: TeacherUpdateInput,
): Promise<TeacherDetailData> {
  const user = await getTeacherDocument(id);
  const profile = await getOrCreateProfile(user._id);

  if (input.fullName !== undefined) user.fullName = input.fullName;
  if (input.phone !== undefined && input.phone !== user.phone) {
    await assertPhoneAvailable(input.phone, user._id.toString());
    user.phone = input.phone;
  }

  if (input.qualification !== undefined) profile.qualification = input.qualification;
  if (input.experienceYears !== undefined) profile.experienceYears = input.experienceYears;
  if (input.address !== undefined) profile.address = input.address;
  if (input.emergencyContact !== undefined) profile.emergencyContact = input.emergencyContact;
  if (input.bio !== undefined) profile.bio = input.bio;
  if (input.preferredStages !== undefined) profile.preferredStages = input.preferredStages;
  if (input.gender !== undefined) profile.gender = input.gender;

  const dateOfBirth = parseDate(input.dateOfBirth);
  if (dateOfBirth !== undefined) profile.dateOfBirth = dateOfBirth;
  const joiningDate = parseDate(input.joiningDate);
  if (joiningDate !== undefined) profile.joiningDate = joiningDate;

  if (input.mainSubjectId !== undefined) {
    if (input.mainSubjectId === null) {
      profile.mainSubjectId = null;
    } else {
      const subject = await Subject.findOne({ _id: input.mainSubjectId, type: "main" });
      if (!subject) {
        throw AppError.badRequest("Choose a valid main subject.", "INVALID_MAIN_SUBJECT");
      }
      profile.mainSubjectId = subject._id;
    }
  }

  if (input.extraSubjectIds !== undefined) {
    const subjects = await Subject.find({
      _id: { $in: input.extraSubjectIds },
      type: "extra",
      active: true,
    });
    if (subjects.length !== input.extraSubjectIds.length) {
      throw AppError.badRequest(
        "One or more activity subjects are invalid.",
        "INVALID_EXTRA_SUBJECT",
      );
    }
    profile.extraSubjectIds = subjects.map((subject) => subject._id);
  }

  await Promise.all([user.save(), profile.save()]);
  return getTeacherDetail(user._id.toString());
}

export async function softDeactivateTeacher(id: string): Promise<TeacherStatusResult> {
  const user = await getTeacherDocument(id);
  if (user.status === "suspended") {
    throw AppError.conflict("This teacher is already suspended.", "ALREADY_SUSPENDED");
  }

  user.status = "suspended";
  await user.save();
  await AuthSession.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  const profile = await getOrCreateProfile(user._id);
  const subjectMap = await subjectMapFor([profile]);
  return {
    user: toTeacherListItem(user, profile, subjectMap),
    message: "Teacher suspended. History is retained and access can be restored later.",
  };
}

export async function getMyProfile(userId: string): Promise<TeacherProfileData> {
  const user = await User.findOne({ _id: userId, role: "teacher" });
  if (!user) throw AppError.notFound("Teacher profile not found.", "PROFILE_NOT_FOUND");
  const detail = await getTeacherDetail(user._id.toString());
  return {
    user: toAuthUser(user),
    profile: detail.profile,
  };
}

export async function updateMyProfile(
  userId: string,
  input: TeacherProfileUpdateInput,
): Promise<TeacherProfileData> {
  const user = await User.findOne({ _id: userId, role: "teacher" });
  if (!user) throw AppError.notFound("Teacher profile not found.", "PROFILE_NOT_FOUND");

  if (input.fullName !== undefined) user.fullName = input.fullName;

  const profile = await getOrCreateProfile(user._id);
  if (input.qualification !== undefined) profile.qualification = input.qualification;
  if (input.experienceYears !== undefined) profile.experienceYears = input.experienceYears;
  if (input.address !== undefined) profile.address = input.address;
  if (input.emergencyContact !== undefined) profile.emergencyContact = input.emergencyContact;
  if (input.bio !== undefined) profile.bio = input.bio;
  if (input.preferredStages !== undefined) profile.preferredStages = input.preferredStages;

  await Promise.all([user.save(), profile.save()]);
  return getMyProfile(user._id.toString());
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const [
    teacherStatusCounts,
    classLevels,
    sections,
    subjects,
    mainSubjects,
    mainSubjectDocs,
    counts,
    recent,
  ] = await Promise.all([
    User.aggregate<{ _id: string; count: number }>([
      { $match: { role: "teacher" } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    ClassLevel.countDocuments({ active: true }),
    Section.countDocuments({ active: true }),
    Subject.countDocuments({ active: true }),
    Subject.countDocuments({ active: true, type: "main" }),
    Subject.find({ type: "main", active: true }).sort({ order: 1 }),
    TeacherProfile.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { mainSubjectId: { $ne: null } } },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      { $match: { "user.status": "active" } },
      { $group: { _id: "$mainSubjectId", count: { $sum: 1 } } },
    ]),
    listTeachers({ status: "all", subjectId: undefined, page: 1, limit: 5 }),
  ]);

  const statusCounts = new Map(
    teacherStatusCounts.map((entry) => [entry._id, entry.count] as const),
  );
  const total = teacherStatusCounts.reduce((sum, entry) => sum + entry.count, 0);
  const active = statusCounts.get("active") ?? 0;
  const pending = statusCounts.get("pending") ?? 0;
  const suspended = statusCounts.get("suspended") ?? 0;
  const rejected = statusCounts.get("rejected") ?? 0;

  const countMap = new Map(counts.map((entry) => [entry._id.toString(), entry.count]));

  return {
    teachers: { total, active, pending, suspended, rejected },
    masterData: { classLevels, sections, subjects, mainSubjects },
    bySubject: mainSubjectDocs.map((subject) => ({
      subjectId: subject._id.toString(),
      name: subject.name,
      shortName: subject.shortName,
      color: subject.color,
      teacherCount: countMap.get(subject._id.toString()) ?? 0,
    })),
    recentTeachers: recent.items,
    academicYear: getAcademicYear(),
  };
}

export async function listAuditLogs(query: AuditListQuery): Promise<AuditLogData> {
  const filter: Record<string, unknown> = {};
  if (query.entityType) filter.entityType = query.entityType;
  if (query.action) filter.action = query.action;
  if (query.actorId) filter.actorId = new Types.ObjectId(query.actorId);
  if (query.entityId) filter.entityId = query.entityId;
  if (query.search) {
    const safe = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { summary: { $regex: safe, $options: "i" } },
      { actorName: { $regex: safe, $options: "i" } },
      { action: { $regex: safe, $options: "i" } },
      { entityType: { $regex: safe, $options: "i" } },
    ];
  }
  if (query.from || query.to) {
    const range: Record<string, Date> = {};
    if (query.from) range.$gte = dateKeyToDate(query.from, "00:00");
    if (query.to) range.$lte = dateKeyToDate(query.to, "23:59");
    filter.createdAt = range;
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 30;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items: logs.map((log) => ({
      id: log._id.toString(),
      actorId: log.actorId?.toString() ?? null,
      actorName: log.actorName,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      summary: log.summary,
      metadata: (log.metadata as Record<string, unknown> | null) ?? null,
      ip: log.ip,
      createdAt: log.createdAt.toISOString(),
    })),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
