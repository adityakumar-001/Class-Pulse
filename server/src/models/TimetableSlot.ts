import { Schema, model, Types, type HydratedDocument } from "mongoose";
import { TIMETABLE_SLOT_TYPES, type TimetableSlotType } from "@classpulse/shared";

export interface TimetableSlotShape {
  timetableId: Types.ObjectId;
  academicYear: string;
  sectionId: Types.ObjectId;
  classLevelId: Types.ObjectId;
  dayOfWeek: number;
  periodNo: number;
  subjectId: Types.ObjectId;
  teacherId: Types.ObjectId | null;
  room: string;
  slotType: TimetableSlotType;
  label: string;
  isFixed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const timetableSlotSchema = new Schema<TimetableSlotShape>(
  {
    timetableId: { type: Schema.Types.ObjectId, ref: "Timetable", required: true, index: true },
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: "Section", required: true, index: true },
    classLevelId: { type: Schema.Types.ObjectId, ref: "ClassLevel", required: true, index: true },
    dayOfWeek: { type: Number, required: true, min: 1, max: 6 },
    periodNo: { type: Number, required: true, min: 1, max: 8 },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    room: { type: String, default: "", trim: true, maxlength: 20 },
    slotType: { type: String, enum: TIMETABLE_SLOT_TYPES, required: true },
    label: { type: String, default: "", trim: true, maxlength: 60 },
    isFixed: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, versionKey: false },
);

timetableSlotSchema.index(
  { timetableId: 1, sectionId: 1, dayOfWeek: 1, periodNo: 1 },
  { unique: true },
);
timetableSlotSchema.index(
  { timetableId: 1, teacherId: 1, dayOfWeek: 1, periodNo: 1 },
  { unique: true, partialFilterExpression: { teacherId: { $type: "objectId" } } },
);
timetableSlotSchema.index({ timetableId: 1, dayOfWeek: 1, periodNo: 1 });

export type TimetableSlotDocument = HydratedDocument<TimetableSlotShape>;

export const TimetableSlot = model<TimetableSlotShape>("TimetableSlot", timetableSlotSchema);
