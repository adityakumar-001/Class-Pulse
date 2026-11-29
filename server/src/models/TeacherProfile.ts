import { Schema, model, Types, type HydratedDocument } from "mongoose";

export interface TeacherProfileShape {
  userId: Types.ObjectId;
  employeeCode: string | null;
  qualification: string;
  experienceYears: number;
  dateOfBirth: Date | null;
  address: string;
  emergencyContact: string;
  bio: string;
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
    qualification: { type: String, default: "", trim: true, maxlength: 120 },
    experienceYears: { type: Number, default: 0, min: 0, max: 60 },
    dateOfBirth: { type: Date, default: null },
    address: { type: String, default: "", trim: true, maxlength: 240 },
    emergencyContact: { type: String, default: "", trim: true, maxlength: 20 },
    bio: { type: String, default: "", trim: true, maxlength: 400 },
  },
  { timestamps: true, versionKey: false },
);

export type TeacherProfileDocument = HydratedDocument<TeacherProfileShape>;

export const TeacherProfile = model<TeacherProfileShape>("TeacherProfile", teacherProfileSchema);
