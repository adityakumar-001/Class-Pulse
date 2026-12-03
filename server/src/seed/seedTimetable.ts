import { getAcademicYear, toDateKey } from "@classpulse/shared";
import { Timetable } from "../models/Timetable.js";
import { TimetableSlot } from "../models/TimetableSlot.js";
import { User } from "../models/User.js";
import {
  generateTimetableDraft,
  publishTimetable,
} from "../modules/timetables/timetable.service.js";

export interface TimetableSeedResult {
  academicYear: string;
  created: boolean;
  published: boolean;
  version: number | null;
  slots: number;
  seed: number | null;
  durationMs: number | null;
  hardConflicts: number;
  softWarnings: number;
}

export async function seedTimetable(): Promise<TimetableSeedResult> {
  const academicYear = getAcademicYear();
  const existing = await Timetable.findOne({ academicYear, status: "published" }).lean();

  if (existing) {
    const slots = await TimetableSlot.countDocuments({ timetableId: existing._id });
    return {
      academicYear,
      created: false,
      published: true,
      version: existing.version,
      slots,
      seed: existing.generationMeta?.seed ?? null,
      durationMs: existing.generationMeta?.durationMs ?? null,
      hardConflicts: existing.validationSummary?.hardConflicts ?? 0,
      softWarnings: existing.validationSummary?.softWarnings ?? 0,
    };
  }

  const admin = await User.findOne({ role: "admin", status: "active" })
    .sort({ createdAt: 1 })
    .select("_id")
    .lean();
  if (!admin) {
    throw new Error("Admin account is missing. Run the admin seed first.");
  }

  const draft = await generateTimetableDraft(admin._id.toString(), {
    academicYear,
    effectiveFrom: toDateKey(),
    seed: 20261130,
    name: `Academic year ${academicYear}`,
  });

  const published = await publishTimetable(admin._id.toString(), draft.timetable.id, {
    confirmSoftWarnings: true,
  });

  return {
    academicYear,
    created: true,
    published: true,
    version: published.timetable.version,
    slots: draft.counts.slots,
    seed: draft.counts.seed,
    durationMs: draft.counts.durationMs,
    hardConflicts: draft.validation.summary.hardConflicts,
    softWarnings: draft.validation.summary.softWarnings,
  };
}
