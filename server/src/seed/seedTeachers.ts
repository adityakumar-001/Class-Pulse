import { getAcademicYear, type Stage } from "@classpulse/shared";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { ClassLevel } from "../models/ClassLevel.js";
import { Section } from "../models/Section.js";
import { Subject } from "../models/Subject.js";
import { TeacherProfile } from "../models/TeacherProfile.js";
import { User } from "../models/User.js";
import { hashPassword } from "../utils/password.js";

const FIRST_NAMES = [
  "Ananya",
  "Rohan",
  "Priya",
  "Arjun",
  "Kavya",
  "Vikram",
  "Meera",
  "Aditya",
  "Sneha",
  "Rahul",
  "Isha",
  "Karan",
  "Nandini",
  "Siddharth",
  "Pooja",
] as const;

const LAST_NAMES = ["Sharma", "Verma", "Iyer", "Khan"] as const;

const MAIN_SUBJECT_KEYS = ["math", "science", "english", "hindi", "social_science"] as const;
const EXTRA_SUBJECT_KEYS = ["game", "moral", "computer", "library"] as const;

const QUALIFICATIONS: Record<string, string[]> = {
  math: ["M.Sc. Mathematics, B.Ed.", "M.A. Mathematics, B.Ed.", "M.Sc. Statistics, B.Ed."],
  science: ["M.Sc. Physics, B.Ed.", "M.Sc. Chemistry, B.Ed.", "M.Sc. Biology, B.Ed."],
  english: ["M.A. English, B.Ed.", "M.A. English Literature, B.Ed.", "M.A. English, TEFL"],
  hindi: ["M.A. Hindi, B.Ed.", "M.A. Hindi Literature, B.Ed.", "M.A. Sanskrit, B.Ed."],
  social_science: ["M.A. History, B.Ed.", "M.A. Geography, B.Ed.", "M.A. Political Science, B.Ed."],
};

const PENDING_APPLICANTS = [
  {
    fullName: "Ritika Bose",
    email: "ritika.bose@classpulse.school",
    phone: "9812345670",
    subject: "english",
    qualification: "M.A. English, B.Ed.",
    experienceYears: 4,
    preferredStages: ["middle", "secondary"] as Stage[],
  },
  {
    fullName: "Farhan Ali",
    email: "farhan.ali@classpulse.school",
    phone: "9812345671",
    subject: "science",
    qualification: "M.Sc. Physics, B.Ed.",
    experienceYears: 6,
    preferredStages: ["secondary"] as Stage[],
  },
  {
    fullName: "Divya Nair",
    email: "divya.nair@classpulse.school",
    phone: "9812345672",
    subject: "math",
    qualification: "M.Sc. Mathematics, B.Ed.",
    experienceYears: 3,
    preferredStages: ["primary", "middle"] as Stage[],
  },
  {
    fullName: "Manav Gupta",
    email: "manav.gupta@classpulse.school",
    phone: "9812345673",
    subject: "social_science",
    qualification: "M.A. History, B.Ed.",
    experienceYears: 8,
    preferredStages: ["middle", "secondary"] as Stage[],
  },
] as const;

function emailFor(fullName: string): string {
  return `${fullName.toLowerCase().replace(/\s+/g, ".")}@classpulse.school`;
}

function phoneFor(index: number): string {
  return `9${String(800000000 + index).padStart(9, "0")}`;
}

function stagePreference(index: number): Stage[] {
  return index % 2 === 0 ? ["pre_primary", "primary"] : ["middle", "secondary"];
}

function employeeCodeFor(year: string, sequence: number): string {
  return `CP-${year}-${String(sequence).padStart(4, "0")}`;
}

export interface TeacherSeedResult {
  activeTeachers: number;
  pendingApplicants: number;
  created: number;
  classTeachersAssigned: number;
  academicYear: string;
}

export async function seedTeachers(): Promise<TeacherSeedResult> {
  const academicYear = getAcademicYear();
  const startYear = academicYear.slice(0, 4);
  const subjects = await Subject.find({ key: { $in: [...MAIN_SUBJECT_KEYS] } }).lean();
  const subjectByKey = new Map(subjects.map((subject) => [subject.key, subject]));
  const extraSubjects = await Subject.find({ key: { $in: [...EXTRA_SUBJECT_KEYS] } })
    .sort({ order: 1 })
    .lean();

  if (subjectByKey.size !== MAIN_SUBJECT_KEYS.length) {
    throw new Error("Main subjects are missing. Run the master data seed first.");
  }

  const extraFor = (index: number) => {
    if (extraSubjects.length === 0) return null;
    return extraSubjects[index % extraSubjects.length]?._id ?? null;
  };

  let created = 0;

  for (let index = 0; index < 60; index += 1) {
    const first = FIRST_NAMES[index % FIRST_NAMES.length];
    const last = LAST_NAMES[Math.floor(index / FIRST_NAMES.length)];
    const fullName = `${first} ${last}`;
    const email = emailFor(fullName);
    const subjectKey = MAIN_SUBJECT_KEYS[Math.floor(index / 12)] ?? "math";
    const subject = subjectByKey.get(subjectKey);
    if (!subject) continue;
    // Rotate the activity cycle per main-subject block so each activity subject
    // gets an even mix of 28- and 30-period main loads. That keeps every activity
    // group's spare capacity exactly equal to its 96 weekly periods.
    const extraId = extraFor(index + Math.floor(index / 12));

    const existing = await User.findOne({ email });
    if (existing) {
      const profile = await TeacherProfile.findOne({ userId: existing._id });
      if (!profile) {
        await TeacherProfile.create({
          userId: existing._id,
          employeeCode: existing.status === "active" ? employeeCodeFor(startYear, index + 1) : null,
          mainSubjectId: subject._id,
          extraSubjectIds: extraId ? [extraId] : [],
          qualification: QUALIFICATIONS[subjectKey]?.[index % 3] ?? "",
          experienceYears: 2 + (index % 12),
          preferredStages: stagePreference(index),
          approvedAt: existing.status === "active" ? existing.createdAt : null,
          joiningDate: new Date(Number(startYear) - 2, 5, 1),
        });
      } else if (existing.status === "active" && extraId) {
        const current = profile.extraSubjectIds.map((id) => id.toString());
        if (current.length !== 1 || current[0] !== extraId.toString()) {
          profile.extraSubjectIds = [extraId];
          await profile.save();
        }
      }
      continue;
    }

    const passwordHash = await hashPassword(env.SEED_TEACHER_PASSWORD);
    const joiningYear = Number(startYear) - (index % 6);
    const user = await User.create({
      fullName,
      email,
      phone: phoneFor(index),
      passwordHash,
      role: "teacher",
      status: "active",
    });

    await TeacherProfile.create({
      userId: user._id,
      employeeCode: employeeCodeFor(startYear, index + 1),
      mainSubjectId: subject._id,
      extraSubjectIds: extraId ? [extraId] : [],
      qualification: QUALIFICATIONS[subjectKey]?.[index % 3] ?? "",
      experienceYears: 2 + (index % 12),
      preferredStages: stagePreference(index),
      joiningDate: new Date(joiningYear, 5, 1),
      approvedAt: new Date(joiningYear, 5, 1),
    });

    created += 1;
  }

  let pendingCreated = 0;
  for (const [index, applicant] of PENDING_APPLICANTS.entries()) {
    const existing = await User.findOne({ email: applicant.email });
    if (existing) continue;

    const subject = subjectByKey.get(applicant.subject);
    if (!subject) continue;

    const passwordHash = await hashPassword(env.SEED_TEACHER_PASSWORD);
    const user = await User.create({
      fullName: applicant.fullName,
      email: applicant.email,
      phone: applicant.phone || phoneFor(60 + index),
      passwordHash,
      role: "teacher",
      status: "pending",
    });

    await TeacherProfile.create({
      userId: user._id,
      mainSubjectId: subject._id,
      qualification: applicant.qualification,
      experienceYears: applicant.experienceYears,
      preferredStages: applicant.preferredStages,
    });

    pendingCreated += 1;
  }

  const activeTeachers = await User.find({ role: "teacher", status: "active" })
    .sort({ fullName: 1 })
    .select("_id")
    .lean();

  let classTeachersAssigned = 0;
  if (activeTeachers.length > 0) {
    const levels = await ClassLevel.find({ active: true }).sort({ order: 1 }).lean();
    const levelOrder = new Map(levels.map((level) => [level._id.toString(), level.order]));
    const sections = await Section.find({ active: true }).lean();
    sections.sort((a, b) => {
      const orderDiff =
        (levelOrder.get(a.classLevelId.toString()) ?? 0) -
        (levelOrder.get(b.classLevelId.toString()) ?? 0);
      return orderDiff !== 0 ? orderDiff : a.name.localeCompare(b.name);
    });

    for (const [index, section] of sections.entries()) {
      if (section.classTeacherId) continue;
      const teacher = activeTeachers[index % activeTeachers.length];
      if (!teacher) continue;
      await Section.updateOne(
        { _id: section._id, classTeacherId: null },
        { $set: { classTeacherId: teacher._id } },
      );
      classTeachersAssigned += 1;
    }
  }

  const [activeCount, pendingCount] = await Promise.all([
    User.countDocuments({ role: "teacher", status: "active" }),
    User.countDocuments({ role: "teacher", status: "pending" }),
  ]);

  logger.debug({ created, pendingCreated }, "Teacher seed complete");

  return {
    activeTeachers: activeCount,
    pendingApplicants: pendingCount,
    created: created + pendingCreated,
    classTeachersAssigned,
    academicYear,
  };
}
