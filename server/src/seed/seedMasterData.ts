import {
  ALL_SUBJECTS,
  CLASS_LEVELS,
  EXTRA_SUBJECTS,
  MAIN_SUBJECTS,
  STAGES,
  getAcademicYear,
  type SubjectDefinition,
} from "@classpulse/shared";
import { ClassLevel } from "../models/ClassLevel.js";
import { CurriculumRule } from "../models/CurriculumRule.js";
import { Section } from "../models/Section.js";
import { Subject } from "../models/Subject.js";

const SUBJECT_CODES: Record<string, string> = {
  math: "MATH",
  science: "SCIENCE",
  english: "ENGLISH",
  hindi: "HINDI",
  social_science: "SST",
  game: "GAME",
  moral: "MORAL",
  computer: "COMPUTER",
  library: "LIBRARY",
  yoga_pt: "YOGA",
  extra_activity: "ACTIVITY",
};

function subjectType(key: string): "main" | "extra" | "special" {
  if (MAIN_SUBJECTS.some((subject) => subject.key === key)) return "main";
  if (EXTRA_SUBJECTS.some((subject) => subject.key === key)) return "extra";
  return "special";
}

function classSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sectionPrefix(name: string): string {
  if (name.startsWith("Class ")) return `C${name.slice("Class ".length)}`;
  if (name === "Pre-Nursery") return "PN";
  if (name === "Nursery") return "NUR";
  if (name === "L.K.G.") return "LKG";
  return name.slice(0, 3).toUpperCase();
}

function capacityForStage(stage: string): number {
  if (stage === "pre_primary") return 25;
  if (stage === "primary") return 32;
  return 40;
}

export interface MasterDataSeedResult {
  subjects: number;
  classLevels: number;
  sections: number;
  curriculumRules: number;
  academicYear: string;
}

export async function seedMasterData(): Promise<MasterDataSeedResult> {
  const academicYear = getAcademicYear();

  for (const [order, definition] of ALL_SUBJECTS.entries()) {
    const subject: SubjectDefinition = definition;
    await Subject.updateOne(
      { key: subject.key },
      {
        $set: {
          name: subject.name,
          shortName: subject.shortName,
          code: SUBJECT_CODES[subject.key] ?? subject.key.toUpperCase(),
          type: subjectType(subject.key),
          color: subject.color,
          applicableStages: [...STAGES],
          active: true,
          order,
        },
        $setOnInsert: { key: subject.key },
      },
      { upsert: true },
    );
  }

  const subjects = await Subject.find().sort({ order: 1 }).lean();
  const subjectByKey = new Map(subjects.map((subject) => [subject.key, subject]));

  for (const definition of CLASS_LEVELS) {
    await ClassLevel.updateOne(
      { slug: classSlug(definition.name) },
      {
        $set: {
          name: definition.name,
          stage: definition.stage,
          order: definition.order,
          sectionCount: definition.sectionCount,
          active: true,
        },
        $setOnInsert: { slug: classSlug(definition.name) },
      },
      { upsert: true },
    );
  }

  const classLevels = await ClassLevel.find().sort({ order: 1 }).lean();

  for (const level of classLevels) {
    const prefix = sectionPrefix(level.name);
    for (let index = 0; index < level.sectionCount; index += 1) {
      const letter = String.fromCharCode(65 + index);
      await Section.updateOne(
        { code: `${prefix}-${letter}` },
        {
          $setOnInsert: {
            classLevelId: level._id,
            name: letter,
            code: `${prefix}-${letter}`,
            room: `${prefix}-${letter}`,
            capacity: capacityForStage(level.stage),
            classTeacherId: null,
            active: true,
          },
        },
        { upsert: true },
      );
    }
  }

  for (const level of classLevels) {
    const rotation = level.order % MAIN_SUBJECTS.length;

    for (const [index, main] of MAIN_SUBJECTS.entries()) {
      const subject = subjectByKey.get(main.key);
      if (!subject) continue;
      let weeklyPeriods = index === rotation || index === (rotation + 1) % 5 ? 8 : 7;
      // Keep each main subject's period total even so every teacher can land on the
      // 36-period (6 classes/day) weekly load once 2-period activities are added.
      // Class 8 has 3 sections: swapping Math 8→7 and Hindi 7→8 shifts an odd
      // number of sections, which flips both subject totals to even while keeping
      // each section at 37 main periods.
      if (level.order === 10 && main.key === "math") weeklyPeriods = 7;
      if (level.order === 10 && main.key === "hindi") weeklyPeriods = 8;
      await CurriculumRule.updateOne(
        { academicYear, classLevelId: level._id, subjectId: subject._id },
        {
          $set: {
            weeklyPeriods,
            maxPerDay: 2,
            firstPeriodEligible: true,
            fixedDayOfWeek: null,
            fixedPeriods: [],
            active: true,
          },
        },
        { upsert: true },
      );
    }

    for (const extra of EXTRA_SUBJECTS) {
      const subject = subjectByKey.get(extra.key);
      if (!subject) continue;
      await CurriculumRule.updateOne(
        { academicYear, classLevelId: level._id, subjectId: subject._id },
        {
          $set: {
            weeklyPeriods: 2,
            maxPerDay: 1,
            firstPeriodEligible: false,
            fixedDayOfWeek: null,
            fixedPeriods: [],
            active: true,
          },
        },
        { upsert: true },
      );
    }

    const yoga = subjectByKey.get("yoga_pt");
    if (yoga) {
      await CurriculumRule.updateOne(
        { academicYear, classLevelId: level._id, subjectId: yoga._id },
        {
          $set: {
            weeklyPeriods: 1,
            maxPerDay: 1,
            firstPeriodEligible: true,
            fixedDayOfWeek: 6,
            fixedPeriods: [1],
            active: true,
          },
        },
        { upsert: true },
      );
    }

    const activity = subjectByKey.get("extra_activity");
    if (activity) {
      await CurriculumRule.updateOne(
        { academicYear, classLevelId: level._id, subjectId: activity._id },
        {
          $set: {
            weeklyPeriods: 2,
            maxPerDay: 2,
            firstPeriodEligible: false,
            fixedDayOfWeek: 6,
            fixedPeriods: [7, 8],
            active: true,
          },
        },
        { upsert: true },
      );
    }
  }

  const [subjectCount, classLevelCount, sectionCount, ruleCount] = await Promise.all([
    Subject.countDocuments({ active: true }),
    ClassLevel.countDocuments({ active: true }),
    Section.countDocuments({ active: true }),
    CurriculumRule.countDocuments({ academicYear, active: true }),
  ]);

  return {
    subjects: subjectCount,
    classLevels: classLevelCount,
    sections: sectionCount,
    curriculumRules: ruleCount,
    academicYear,
  };
}
