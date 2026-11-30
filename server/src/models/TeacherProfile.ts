import { Schema, model, Types, type HydratedDocument } from "mongoose";
import { STAGES, type Stage } from "@classpulse/shared";

export type TeacherGender = "female" | "male" | "other" | "prefer_not_to_say";

export interface TeacherProfileShape {
  userId: Types.ObjectId;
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
  approvedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const teacherProfileSchema = new Schema<TeacherProfileShape>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    employeeCode: { type: String, trim: true, sparse: true, unique: true },
    mainSubjectId: {
      type: Schema.Types.ObjectId,
      ref: "Subject",
      default: null,
    },
    extraSubjectIds: {
      type: [Schema.Types.ObjectId],
      ref: "Subject",
      default: [],
    },
    qualification: { type: String, default: "", trim: true, maxlength: 120 },
    experienceYears: { type: Number, default: 0, min: 0, max: 60 },
    dateOfBirth: { type: Date, default: null },
    gender: {
      type: String,
      enum: ["female", "male", "other", "prefer_not_to_say"],
      default: null,
    },
    address: { type: String, default: "", trim: true, maxlength: 240 },
    emergencyContact: { type: String, default: "", trim: true, maxlength: 20 },
    bio: { type: String, default: "", trim: true, maxlength: 400 },
    preferredStages: { type: [String], enum: STAGES, default: [] },
    joiningDate: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false },
);

teacherProfileSchema.index({ mainSubjectId: 1 });

export type TeacherProfileDocument = HydratedDocument<TeacherProfileShape>;

export const TeacherProfile = model<TeacherProfileShape>("TeacherProfile", teacherProfileSchema);
