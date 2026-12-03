import { Schema, model, Types, type HydratedDocument } from "mongoose";

export const AVATAR_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AvatarContentType = (typeof AVATAR_CONTENT_TYPES)[number];

export interface AvatarShape {
  userId: Types.ObjectId;
  publicId: string;
  contentType: AvatarContentType;
  data: Buffer;
  byteSize: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Avatars live in MongoDB so they survive container restarts and are covered by
 * database backups. The random public id is used in the URL instead of the user
 * id, so profile photos are not enumerable.
 */
const avatarSchema = new Schema<AvatarShape>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    publicId: { type: String, required: true, unique: true, index: true },
    contentType: { type: String, enum: AVATAR_CONTENT_TYPES, required: true },
    data: { type: Buffer, required: true },
    byteSize: { type: Number, required: true },
  },
  { timestamps: true, versionKey: false },
);

export type AvatarDocument = HydratedDocument<AvatarShape>;

export const Avatar = model<AvatarShape>("Avatar", avatarSchema);
