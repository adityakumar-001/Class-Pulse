import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { argValue, captureDatabase, defaultBackupPath, writeBackup } from "./backupLib.js";

async function main(): Promise<void> {
  await connectDatabase();
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connection is not ready.");

  const payload = await captureDatabase(db);
  const destination = argValue("--out") ?? defaultBackupPath(db.databaseName);
  const bytes = writeBackup(payload, destination);

  console.log(
    JSON.stringify(
      {
        destination,
        bytes,
        database: db.databaseName,
        collections: payload.manifest.collections,
      },
      null,
      2,
    ),
  );

  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error("Backup failed:", error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
