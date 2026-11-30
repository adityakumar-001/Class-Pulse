import { Schema, model, type HydratedDocument } from "mongoose";
import { STAGES, type Stage } from "@classpulse/shared";

export interface ClassLevelShape {
  name: string;
  slug: string;
  stage: Stage;
  order: number;
  sectionCount: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const classLevelSchema = new Schema<ClassLevelShape>(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 60,
    },
    stage: { type: String, enum: STAGES, required: true, index: true },
    order: { type: Number, required: true, unique: true },
    sectionCount: { type: Number, required: true, min: 1, max: 10 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);

export type ClassLevelDocument = HydratedDocument<ClassLevelShape>;

export const ClassLevel = model<ClassLevelShape>("ClassLevel", classLevelSchema);
