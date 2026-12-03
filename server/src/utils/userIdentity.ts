import { Types } from "mongoose";
import { User } from "../models/User.js";
import { AppError } from "./AppError.js";

export async function assertEmailAvailable(email: string, excludeUserId?: string): Promise<void> {
  const filter: Record<string, unknown> = { email };
  if (excludeUserId) filter._id = { $ne: new Types.ObjectId(excludeUserId) };

  if (await User.exists(filter)) {
    throw AppError.conflict("An account with this email already exists.", "EMAIL_IN_USE");
  }
}

/**
 * Mobile numbers double as sign-in identifiers, so they must be unique across
 * every role. The database index is non-unique for backwards compatibility;
 * this check is the authoritative guard for new writes.
 */
export async function assertPhoneAvailable(phone: string, excludeUserId?: string): Promise<void> {
  const filter: Record<string, unknown> = { phone };
  if (excludeUserId) filter._id = { $ne: new Types.ObjectId(excludeUserId) };

  if (await User.exists(filter)) {
    throw AppError.conflict("An account with this mobile number already exists.", "PHONE_IN_USE");
  }
}
