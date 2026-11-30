import { Schema, model, Types, type HydratedDocument } from "mongoose";

export interface SectionShape {
  classLevelId: Types.ObjectId;
  name: string;
  code: string;
  room: string;
  capacity: number;
  classTeacherId: Types.ObjectId | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const sectionSchema = new Schema<SectionShape>(
  {
    classLevelId: {
      type: Schema.Types.ObjectId,
      ref: "ClassLevel",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 4 },
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 20,
    },
    room: { type: String, default: "", trim: true, maxlength: 20 },
    capacity: { type: Number, default: 40, min: 1, max: 120 },
    classTeacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);

sectionSchema.index({ classLevelId: 1, name: 1 }, { unique: true });

export type SectionDocument = HydratedDocument<SectionShape>;

export const Section = model<SectionShape>("Section", sectionSchema);
