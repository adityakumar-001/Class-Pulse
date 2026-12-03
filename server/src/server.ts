import { createServer } from "node:http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { createApp } from "./app.js";
import { disconnectSocketClients, initSocket } from "./realtime/socket.js";
import { ensureSchoolSettings } from "./config/schoolSettings.js";
import { startSchedulers, stopSchedulers } from "./jobs/scheduler.js";
import { seedAdmin } from "./seed/seedAdmin.js";

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await ensureSchoolSettings();
  const seeded = await seedAdmin();

  if (seeded.created) {
    logger.info(
      { email: seeded.email },
      "Admin account created. Change the seeded password after first sign-in.",
    );
  }

  const app = createApp();
  const server = createServer(app);
  initSocket(server);
  if (env.isProduction && !env.COOKIE_SECURE) {
    logger.warn(
      "COOKIE_SECURE is false in production. Set it to true behind TLS before exposing the app.",
    );
  }
  server.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, environment: env.NODE_ENV },
      `ClassPulse API listening on http://localhost:${env.PORT}${"/api/v1/health"}`,
    );
    startSchedulers();
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down");

    const forceExit = setTimeout(() => {
      logger.error("Graceful shutdown timed out");
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    stopSchedulers();
    disconnectSocketClients();
    server.close(async () => {
      try {
        await disconnectDatabase();
        process.exit(0);
      } catch (error) {
        logger.error({ err: error }, "Shutdown failed");
        process.exit(1);
      }
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  logger.error({ err: error }, "Failed to start the server");
  process.exit(1);
});
