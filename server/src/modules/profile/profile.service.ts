import { randomBytes } from "node:crypto";
import {
  API_PREFIX,
  type AccountUpdateInput,
  type AvatarUploadInput,
  type ProfileAccountResult,
} from "@classpulse/shared";
import { Avatar, type AvatarContentType, type AvatarShape } from "../../models/Avatar.js";
import { User } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { verifyPassword } from "../../utils/password.js";
import { assertEmailAvailable, assertPhoneAvailable } from "../../utils/userIdentity.js";
import { revokeOtherSessions, toAuthUser } from "../auth/auth.service.js";

const MAX_AVATAR_BYTES = 500 * 1024;

const contentSignature: Record<AvatarContentType, (buffer: Buffer) => boolean> = {
  "image/jpeg": (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  "image/png": (buffer) =>
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/webp": (buffer) =>
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP",
};

function duplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function decodeAvatar(input: AvatarUploadInput): {
  contentType: AvatarContentType;
  data: Buffer;
} {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(input.dataUrl);
  if (!match) {
    throw AppError.badRequest("Choose a JPEG, PNG, or WebP image.", "INVALID_AVATAR");
  }

  const contentType = match[1] as AvatarContentType;
  const data = Buffer.from(match[2] ?? "", "base64");

  if (data.length === 0 || data.length > MAX_AVATAR_BYTES) {
    throw AppError.badRequest(
      "The processed image is too large. Choose a different photo.",
      "AVATAR_TOO_LARGE",
    );
  }

  if (!contentSignature[contentType](data)) {
    throw AppError.badRequest("The uploaded file is not a valid image.", "INVALID_AVATAR");
  }

  return { contentType, data };
}

export async function updateAccount(
  userId: string,
  sessionId: string,
  input: AccountUpdateInput,
): Promise<ProfileAccountResult> {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user) {
    throw AppError.unauthorized("This account no longer exists.", "ACCOUNT_NOT_FOUND");
  }

  const matches = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!matches) {
    throw AppError.badRequest("Your current password is incorrect.", "INVALID_CURRENT_PASSWORD");
  }

  const emailChanged = input.email !== user.email;
  const phoneChanged = input.phone !== user.phone;

  if (!emailChanged && !phoneChanged) {
    return {
      user: toAuthUser(user),
      message: "Your sign-in details are already up to date.",
    };
  }

  if (emailChanged) await assertEmailAvailable(input.email, userId);
  if (phoneChanged) await assertPhoneAvailable(input.phone, userId);

  user.email = input.email;
  user.phone = input.phone;

  try {
    await user.save();
  } catch (error) {
    if (duplicateKey(error)) {
      throw AppError.conflict(
        "That email or mobile number is already used by another account.",
        "IDENTIFIER_IN_USE",
      );
    }
    throw error;
  }

  await revokeOtherSessions(userId, sessionId);

  return {
    user: toAuthUser(user),
    message: "Sign-in details updated. Other devices have been signed out.",
  };
}

export async function saveAvatar(
  userId: string,
  input: AvatarUploadInput,
): Promise<ProfileAccountResult> {
  const user = await User.findById(userId);
  if (!user) {
    throw AppError.unauthorized("This account no longer exists.", "ACCOUNT_NOT_FOUND");
  }

  const { contentType, data } = decodeAvatar(input);
  const publicId = randomBytes(16).toString("hex");

  await Avatar.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        publicId,
        contentType,
        data,
        byteSize: data.length,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  user.avatarUrl = `${API_PREFIX}/avatars/${publicId}?v=${Date.now()}`;
  await user.save();

  return {
    user: toAuthUser(user),
    message: "Profile photo updated.",
  };
}

export async function removeAvatar(userId: string): Promise<ProfileAccountResult> {
  const user = await User.findById(userId);
  if (!user) {
    throw AppError.unauthorized("This account no longer exists.", "ACCOUNT_NOT_FOUND");
  }

  await Avatar.deleteOne({ userId: user._id });
  user.avatarUrl = null;
  await user.save();

  return {
    user: toAuthUser(user),
    message: "Profile photo removed.",
  };
}

export async function findAvatarByPublicId(
  publicId: string,
): Promise<Pick<AvatarShape, "contentType" | "data" | "byteSize"> | null> {
  return Avatar.findOne({ publicId })
    .select("contentType data byteSize")
    .lean<Pick<AvatarShape, "contentType" | "data" | "byteSize"> | null>();
}
