import { Router } from "express";
import { serveAvatar } from "./profile.controller.js";

export const avatarRouter = Router();

// Public by design: <img> tags cannot send bearer tokens. The random public id
// keeps photos unguessable, and responses are safe, immutable-ish image bytes.
avatarRouter.get("/:publicId", serveAvatar);
