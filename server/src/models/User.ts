import { Schema, model, type HydratedDocument } from "mongoose";
import { ROLES, USER_STATUSES, type Role, type UserStatus } from "@classpulse/shared";

export interface UserShape {
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: Role;
  status: UserStatus;
  avatarUrl: string | null;
  rejectionReason: string | null;
  lastLoginAt: Date | null;
  passwordChangedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserShape>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "teacher", required: true },
    status: { type: String, enum: USER_STATUSES, default: "pending", required: true },
    avatarUrl: { type: String, default: null },
    rejectionReason: { type: String, default: null, trim: true, maxlength: 500 },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ status: 1, createdAt: -1 });
userSchema.index({ phone: 1 });

export type UserDocument = HydratedDocument<UserShape>;

export const User = model<UserShape>("User", userSchema);
