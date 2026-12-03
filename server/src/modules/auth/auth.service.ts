import { Types } from "mongoose";
import {
  parseLoginIdentifier,
  type AuthUser,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
} from "@classpulse/shared";
import { env } from "../../config/env.js";
import { AuthSession } from "../../models/AuthSession.js";
import { Subject } from "../../models/Subject.js";
import { TeacherProfile } from "../../models/TeacherProfile.js";
import { User, type UserDocument } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
import { assertEmailAvailable, assertPhoneAvailable } from "../../utils/userIdentity.js";
import { notifyAdmins } from "../notifications/notification.service.js";
import {
  createRefreshToken,
  hashToken,
  signAccessToken,
  type AccessTokenPayload,
} from "../../utils/tokens.js";

export interface SessionMeta {
  ip: string;
  userAgent: string;
}

export interface AuthResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export function toAuthUser(user: UserDocument): AuthUser {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    avatarUrl: user.avatarUrl ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

async function createSession(user: UserDocument, meta: SessionMeta): Promise<string> {
  const refreshToken = createRefreshToken();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await AuthSession.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    userAgent: meta.userAgent.slice(0, 300),
    ip: meta.ip.slice(0, 80),
    expiresAt,
  });

  return refreshToken;
}

function buildAccessToken(user: UserDocument, sessionId: string): string {
  const payload: AccessTokenPayload = {
    sub: user._id.toString(),
    role: user.role,
    sid: sessionId,
  };
  return signAccessToken(payload);
}

export async function registerUser(
  input: RegisterInput,
): Promise<{ user: AuthUser; message: string }> {
  await assertEmailAvailable(input.email);
  await assertPhoneAvailable(input.phone);

  if (input.mainSubjectId) {
    const subject = await Subject.findOne({ _id: input.mainSubjectId, type: "main" });
    if (!subject) {
      throw AppError.badRequest("Choose a valid main subject.", "INVALID_MAIN_SUBJECT");
    }
  }

  const passwordHash = await hashPassword(input.password);

  const user = await User.create({
    fullName: input.fullName,
    email: input.email,
    phone: input.phone,
    passwordHash,
    role: "teacher",
    status: "pending",
  });

  try {
    await TeacherProfile.create({
      userId: user._id,
      qualification: input.qualification ?? "",
      experienceYears: input.experienceYears ?? 0,
      mainSubjectId: input.mainSubjectId ?? null,
      preferredStages: input.preferredStages ?? [],
    });
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  await notifyAdmins({
    type: "teacher_registered",
    title: "New teacher registration",
    body: `${user.fullName} registered and is waiting for approval.`,
    data: { link: "/admin/approvals", teacherId: user._id.toString() },
  });

  return {
    user: toAuthUser(user),
    message:
      "Registration received. A school admin must approve your account before you can sign in.",
  };
}

export async function loginUser(input: LoginInput, meta: SessionMeta): Promise<AuthResult> {
  const raw = input.identifier?.trim() || input.email?.trim() || "";
  const identity = parseLoginIdentifier(raw);

  if (!identity) {
    throw AppError.unauthorized(
      "Email, mobile number, or password is incorrect.",
      "INVALID_CREDENTIALS",
    );
  }

  const filter = identity.kind === "email" ? { email: identity.value } : { phone: identity.value };
  const user = await User.findOne(filter).select("+passwordHash");

  if (!user) {
    throw AppError.unauthorized(
      "Email, mobile number, or password is incorrect.",
      "INVALID_CREDENTIALS",
    );
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw AppError.unauthorized(
      "Email, mobile number, or password is incorrect.",
      "INVALID_CREDENTIALS",
    );
  }

  if (user.status === "pending") {
    throw AppError.forbidden(
      "Your registration is awaiting admin approval. You will be able to sign in once approved.",
      "ACCOUNT_PENDING",
    );
  }

  if (user.status === "rejected") {
    throw AppError.forbidden(
      "Your registration was not approved. Please contact the school admin.",
      "ACCOUNT_REJECTED",
    );
  }

  if (user.status === "suspended") {
    throw AppError.forbidden(
      "Your account is suspended. Please contact the school admin.",
      "ACCOUNT_SUSPENDED",
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const refreshToken = await createSession(user, meta);
  const session = await AuthSession.findOne({ tokenHash: hashToken(refreshToken) }).lean();
  if (!session) {
    throw new AppError(500, "SESSION_ERROR", "Could not create a session. Please try again.");
  }

  return {
    user: toAuthUser(user),
    accessToken: buildAccessToken(user, session._id.toString()),
    refreshToken,
  };
}

export async function refreshSession(
  rawToken: string | undefined,
  meta: SessionMeta,
): Promise<AuthResult> {
  if (!rawToken) {
    throw AppError.unauthorized(
      "Your session has expired. Please sign in again.",
      "SESSION_EXPIRED",
    );
  }

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  // Claim the session atomically so two concurrent refreshes cannot both rotate it.
  const session = await AuthSession.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now } },
    { returnDocument: "before" },
  );

  if (!session) {
    throw AppError.unauthorized(
      "Your session has expired. Please sign in again.",
      "SESSION_EXPIRED",
    );
  }

  const user = await User.findById(session.userId);
  if (!user) {
    throw AppError.unauthorized("This account no longer exists.", "ACCOUNT_NOT_FOUND");
  }

  if (user.status !== "active") {
    throw AppError.forbidden("This account is not active.", "ACCOUNT_INACTIVE");
  }

  const refreshToken = await createSession(user, meta);
  const newSession = await AuthSession.findOne({ tokenHash: hashToken(refreshToken) }).lean();

  if (!newSession) {
    throw new AppError(500, "SESSION_ERROR", "Could not refresh the session. Please try again.");
  }

  session.replacedBy = newSession._id;
  await session.save();

  return {
    user: toAuthUser(user),
    accessToken: buildAccessToken(user, newSession._id.toString()),
    refreshToken,
  };
}

export async function logoutSession(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  await AuthSession.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

/** Revoke every active session for an account except the current device. */
export async function revokeOtherSessions(userId: string, sessionId: string): Promise<void> {
  const keepSession = Types.ObjectId.isValid(sessionId) ? new Types.ObjectId(sessionId) : null;
  await AuthSession.updateMany(
    {
      userId,
      revokedAt: null,
      ...(keepSession ? { _id: { $ne: keepSession } } : {}),
    },
    { $set: { revokedAt: new Date() } },
  );
}

export async function changePassword(
  userId: string,
  sessionId: string,
  input: ChangePasswordInput,
): Promise<{ message: string }> {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user) {
    throw AppError.unauthorized("This account no longer exists.", "ACCOUNT_NOT_FOUND");
  }

  const matches = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!matches) {
    throw AppError.badRequest("Your current password is incorrect.", "INVALID_CURRENT_PASSWORD");
  }

  if (input.currentPassword === input.newPassword) {
    throw AppError.badRequest(
      "Choose a password that is different from your current password.",
      "PASSWORD_UNCHANGED",
    );
  }

  user.passwordHash = await hashPassword(input.newPassword);
  user.passwordChangedAt = new Date();
  await user.save();

  await revokeOtherSessions(user._id.toString(), sessionId);

  return { message: "Password updated. Other devices have been signed out." };
}
