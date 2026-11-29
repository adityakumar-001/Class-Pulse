import { Schema, model, Types, type HydratedDocument } from "mongoose";

export interface AuthSessionShape {
  userId: Types.ObjectId;
  tokenHash: string;
  userAgent: string;
  ip: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const authSessionSchema = new Schema<AuthSessionShape>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    userAgent: { type: String, default: "", maxlength: 300 },
    ip: { type: String, default: "", maxlength: 80 },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedBy: { type: Schema.Types.ObjectId, ref: "AuthSession", default: null },
  },
  { timestamps: true, versionKey: false },
);

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
authSessionSchema.index({ userId: 1, revokedAt: 1 });

export type AuthSessionDocument = HydratedDocument<AuthSessionShape>;

export const AuthSession = model<AuthSessionShape>("AuthSession", authSessionSchema);
