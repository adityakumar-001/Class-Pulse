import { Types } from "mongoose";
import {
  STAGES,
  STAGE_LABELS,
  getAcademicYear,
  type CatalogData,
  type ClassLevelSummary,
  type CurriculumRuleSummary,
  type RegistrationOptions,
  type SectionSummary,
  type SubjectSummary,
  type SectionCreateInput,
  type SectionUpdateInput,
  type SubjectUpdateInput,
  type ClassLevelUpdateInput,
  type CurriculumRuleUpdateInput,
} from "@classpulse/shared";
import { ClassLevel, type ClassLevelDocument } from "../../models/ClassLevel.js";
import { CurriculumRule } from "../../models/CurriculumRule.js";
import { Section, type SectionDocument } from "../../models/Section.js";
import { Subject, type SubjectDocument } from "../../models/Subject.js";
import { User } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";

export function toSubjectSummary(subject: SubjectDocument): SubjectSummary {
  return {
    id: subject._id.toString(),
    key: subject.key,
    name: subject.name,
    shortName: subject.shortName,
    code: subject.code,
    type: subject.type,
    color: subject.color,
    applicableStages: subject.applicableStages,
    active: subject.active,
    order: subject.order,
  };
}

function sectionPrefix(className: string): string {
  if (className.startsWith("Class ")) return `C${className.slice("Class ".length)}`;
  if (className === "Pre-Nursery") return "PN";
  if (className === "Nursery") return "NUR";
  if (className === "L.K.G.") return "LKG";
  return className.slice(0, 3).toUpperCase();
}

async function sectionSummaries(
  levels: ClassLevelDocument[],
  sections: SectionDocument[],
): Promise<SectionSummary[]> {
  const teacherIds = sections
    .map((section) => section.classTeacherId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const teachers = await User.find({ _id: { $in: teacherIds } }).select("fullName");
  const teacherNames = new Map(
    teachers.map((teacher) => [teacher._id.toString(), teacher.fullName]),
  );
  const levelNames = new Map(
    levels.map((level) => [level._id.toString(), { name: level.name, order: level.order }]),
  );

  return sections
    .map((section) => {
      const level = levelNames.get(section.classLevelId.toString());
      return {
        id: section._id.toString(),
        classLevelId: section.classLevelId.toString(),
        className: level?.name ?? "",
        classOrder: level?.order ?? 0,
        name: section.name,
        code: section.code,
        room: section.room,
        capacity: section.capacity,
        active: section.active,
        classTeacherId: section.classTeacherId?.toString() ?? null,
        classTeacherName: section.classTeacherId
          ? (teacherNames.get(section.classTeacherId.toString()) ?? null)
          : null,
      };
    })
    .sort((a, b) => a.classOrder - b.classOrder || a.name.localeCompare(b.name));
}

export async function listSubjects(activeOnly = false): Promise<SubjectSummary[]> {
  const filter = activeOnly ? { active: true } : {};
  const subjects = await Subject.find(filter).sort({ order: 1, name: 1 });
  return subjects.map(toSubjectSummary);
}

export async function listClassLevels(activeOnly = false): Promise<ClassLevelSummary[]> {
  const levels = await ClassLevel.find(activeOnly ? { active: true } : {}).sort({
    order: 1,
  });
  const sections = await Section.find({
    classLevelId: { $in: levels.map((level) => level._id) },
    ...(activeOnly ? { active: true } : {}),
  });
  const summaries = await sectionSummaries(levels, sections);

  return levels.map((level) => ({
    id: level._id.toString(),
    name: level.name,
    slug: level.slug,
    stage: level.stage,
    order: level.order,
    sectionCount: level.sectionCount,
    active: level.active,
    sections: summaries.filter((section) => section.classLevelId === level._id.toString()),
  }));
}

export async function getRegistrationOptions(): Promise<RegistrationOptions> {
  const [subjects, classLevels] = await Promise.all([listSubjects(true), listClassLevels(true)]);
  return {
    mainSubjects: subjects.filter((subject) => subject.type === "main"),
    classLevels,
    stages: STAGES.map((value) => ({ value, label: STAGE_LABELS[value] })),
  };
}

export async function getCatalog(academicYear = getAcademicYear()): Promise<CatalogData> {
  const [subjects, classLevels, rules] = await Promise.all([
    listSubjects(false),
    listClassLevels(false),
    CurriculumRule.find({ academicYear }).sort({ createdAt: 1 }),
  ]);

  const subjectMap = new Map(subjects.map((subject) => [subject.id, subject]));
  const classMap = new Map(classLevels.map((level) => [level.id, level]));

  const curriculumRules: CurriculumRuleSummary[] = rules
    .map((rule) => {
      const subject = subjectMap.get(rule.subjectId.toString());
      const level = classMap.get(rule.classLevelId.toString());
      return {
        id: rule._id.toString(),
        academicYear: rule.academicYear,
        classLevelId: rule.classLevelId.toString(),
        className: level?.name ?? "",
        subjectId: rule.subjectId.toString(),
        subjectName: subject?.name ?? "",
        subjectShortName: subject?.shortName ?? "",
        subjectType: subject?.type ?? "main",
        subjectColor: subject?.color ?? "#6366f1",
        weeklyPeriods: rule.weeklyPeriods,
        maxPerDay: rule.maxPerDay,
        firstPeriodEligible: rule.firstPeriodEligible,
        fixedDayOfWeek: rule.fixedDayOfWeek,
        fixedPeriods: rule.fixedPeriods,
        active: rule.active,
      };
    })
    .sort((a, b) => {
      const orderDiff =
        (classMap.get(a.classLevelId)?.order ?? 0) - (classMap.get(b.classLevelId)?.order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return (subjectMap.get(a.subjectId)?.order ?? 0) - (subjectMap.get(b.subjectId)?.order ?? 0);
    });

  return { academicYear, subjects, classLevels, curriculumRules };
}

export async function updateSubject(
  id: string,
  input: SubjectUpdateInput,
): Promise<SubjectSummary> {
  const subject = await Subject.findById(id);
  if (!subject) throw AppError.notFound("Subject not found.", "SUBJECT_NOT_FOUND");

  if (input.name !== undefined) subject.name = input.name;
  if (input.shortName !== undefined) subject.shortName = input.shortName;
  if (input.color !== undefined) subject.color = input.color;
  if (input.applicableStages !== undefined) subject.applicableStages = input.applicableStages;
  if (input.active !== undefined) subject.active = input.active;
  await subject.save();

  return toSubjectSummary(subject);
}

export async function updateClassLevel(
  id: string,
  input: ClassLevelUpdateInput,
): Promise<ClassLevelSummary> {
  const level = await ClassLevel.findById(id);
  if (!level) throw AppError.notFound("Class level not found.", "CLASS_LEVEL_NOT_FOUND");

  if (input.sectionCount !== undefined) {
    const activeSections = await Section.countDocuments({
      classLevelId: level._id,
      active: true,
    });
    if (input.sectionCount < activeSections) {
      throw AppError.conflict(
        `${level.name} already has ${activeSections} active sections. Deactivate a section before lowering the count.`,
        "SECTION_COUNT_CONFLICT",
      );
    }
    level.sectionCount = input.sectionCount;
  }
  if (input.name !== undefined) level.name = input.name;
  if (input.active !== undefined) level.active = input.active;
  await level.save();

  const levels = await listClassLevels(false);
  const updated = levels.find((item) => item.id === level._id.toString());
  if (!updated) throw AppError.notFound("Class level not found.", "CLASS_LEVEL_NOT_FOUND");
  return updated;
}

export async function createSection(input: SectionCreateInput): Promise<SectionSummary> {
  const level = await ClassLevel.findById(input.classLevelId);
  if (!level) throw AppError.notFound("Class level not found.", "CLASS_LEVEL_NOT_FOUND");

  const activeSections = await Section.countDocuments({
    classLevelId: level._id,
    active: true,
  });
  if (activeSections >= level.sectionCount) {
    throw AppError.conflict(
      `${level.name} is planned for ${level.sectionCount} sections. Raise the section count before adding another.`,
      "SECTION_CAPACITY_REACHED",
    );
  }

  const name = input.name.trim().toUpperCase();
  const code = `${sectionPrefix(level.name)}-${name}`;
  const existing = await Section.findOne({ code });
  if (existing) {
    throw AppError.conflict("A section with this code already exists.", "SECTION_EXISTS");
  }

  const section = await Section.create({
    classLevelId: level._id,
    name,
    code,
    room: input.room || code,
    capacity: input.capacity ?? 40,
    classTeacherId: null,
    active: true,
  });

  const summaries = await sectionSummaries([level], [section]);
  const summary = summaries[0];
  if (!summary) throw AppError.notFound("Section not found.", "SECTION_NOT_FOUND");
  return summary;
}

export async function updateSection(
  id: string,
  input: SectionUpdateInput,
): Promise<SectionSummary> {
  const section = await Section.findById(id);
  if (!section) throw AppError.notFound("Section not found.", "SECTION_NOT_FOUND");

  if (input.classTeacherId !== undefined) {
    if (input.classTeacherId) {
      const teacher = await User.findOne({
        _id: input.classTeacherId,
        role: "teacher",
        status: "active",
      });
      if (!teacher) {
        throw AppError.badRequest(
          "Choose an active teacher for the class teacher role.",
          "INVALID_CLASS_TEACHER",
        );
      }
      section.classTeacherId = teacher._id;
    } else {
      section.classTeacherId = null;
    }
  }
  if (input.room !== undefined) section.room = input.room;
  if (input.capacity !== undefined) section.capacity = input.capacity;
  if (input.active !== undefined) section.active = input.active;
  await section.save();

  const level = await ClassLevel.findById(section.classLevelId);
  if (!level) throw AppError.notFound("Class level not found.", "CLASS_LEVEL_NOT_FOUND");
  const summaries = await sectionSummaries([level], [section]);
  const summary = summaries[0];
  if (!summary) throw AppError.notFound("Section not found.", "SECTION_NOT_FOUND");
  return summary;
}

export async function updateCurriculumRule(
  id: string,
  input: CurriculumRuleUpdateInput,
): Promise<CurriculumRuleSummary[]> {
  const rule = await CurriculumRule.findById(id);
  if (!rule) throw AppError.notFound("Curriculum rule not found.", "RULE_NOT_FOUND");

  if (input.weeklyPeriods !== undefined) rule.weeklyPeriods = input.weeklyPeriods;
  if (input.maxPerDay !== undefined) rule.maxPerDay = input.maxPerDay;
  if (input.firstPeriodEligible !== undefined) {
    rule.firstPeriodEligible = input.firstPeriodEligible;
  }
  if (input.active !== undefined) rule.active = input.active;
  await rule.save();

  const catalog = await getCatalog(rule.academicYear);
  return catalog.curriculumRules.filter(
    (item) => item.classLevelId === rule.classLevelId.toString(),
  );
}
