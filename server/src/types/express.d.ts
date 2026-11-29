import type { Role } from "@classpulse/shared";
import type { UserDocument } from "../models/User.js";

declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
      auth?: {
        userId: string;
        role: Role;
        sessionId: string;
      };
    }
  }
}

export {};
