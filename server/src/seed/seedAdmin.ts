import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { User } from "../models/User.js";
import { hashPassword } from "../utils/password.js";

export interface SeedAdminResult {
  created: boolean;
  email: string;
}

export async function seedAdmin(): Promise<SeedAdminResult> {
  const email = env.SEED_ADMIN_EMAIL.toLowerCase();
  const existing = await User.findOne({ email });

  if (existing) {
    if (existing.role !== "admin") {
      logger.warn(
        { email, role: existing.role },
        "Seed admin email belongs to a non-admin account; leaving it untouched",
      );
    }
    return { created: false, email };
  }

  const passwordHash = await hashPassword(env.SEED_ADMIN_PASSWORD);

  await User.create({
    fullName: env.SEED_ADMIN_NAME,
    email,
    phone: "9999999999",
    passwordHash,
    role: "admin",
    status: "active",
  });

  return { created: true, email };
}
