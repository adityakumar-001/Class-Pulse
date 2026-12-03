import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { API_PREFIX } from "@classpulse/shared";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { errorHandler } from "./middleware/error.js";
import { generalLimiter } from "./middleware/rateLimit.js";
import { notFound } from "./middleware/notFound.js";
import { requestId } from "./middleware/requestId.js";
import { apiRouter } from "./routes/index.js";

export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);

  app.use(
    helmet({
      contentSecurityPolicy: env.isProduction
        ? {
            useDefaults: false,
            directives: {
              defaultSrc: ["'self'"],
              baseUri: ["'self'"],
              fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
              formAction: ["'self'"],
              frameAncestors: ["'self'"],
              imgSrc: ["'self'", "data:"],
              objectSrc: ["'none'"],
              scriptSrc: ["'self'"],
              scriptSrcAttr: ["'none'"],
              styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
              connectSrc: ["'self'"],
              upgradeInsecureRequests: [],
            },
          }
        : false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => res.locals.requestId as string,
      autoLogging: {
        ignore: (req) => req.url === `${API_PREFIX}/health`,
      },
    }),
  );

  app.use(
    API_PREFIX,
    generalLimiter,
    (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store");
      next();
    },
    apiRouter,
  );

  // In production the same Node process serves the built SPA.
  if (env.isProduction) {
    const clientDist = path.resolve(import.meta.dirname, "../../client/dist");
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
      app.use((req, res, next) => {
        if (req.method !== "GET" || req.path.startsWith(API_PREFIX)) {
          next();
          return;
        }
        res.sendFile(path.join(clientDist, "index.html"));
      });
    } else {
      logger.warn({ clientDist }, "Client build not found; API-only mode");
    }
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
