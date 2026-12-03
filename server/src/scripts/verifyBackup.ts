import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { assertCountsMatch, captureDatabase, restorePayload, writeBackup } from "./backupLib.js";

async function main(): Promise<void> {
  await connectDatabase();
  const sourceDb = mongoose.connection.db;
  if (!sourceDb) throw new Error("MongoDB connection is not ready.");

  const sourceDatabase = sourceDb.databaseName;
  const payload = await captureDatabase(sourceDb);

  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "classpulse-backup-"));
  const file = path.join(tempDirectory, "backup.json.gz");
  const bytes = writeBackup(payload, file);
  const targetDatabase = `cp_check_${Date.now().toString(36)}`;

  try {
    const result = await restorePayload(payload, targetDatabase, { drop: true });
    assertCountsMatch(payload, result);

    for (const [name, indexList] of Object.entries(payload.indexes)) {
      if ((result.indexes[name] ?? 0) !== indexList.length) {
        throw new Error(`Indexes for ${name} did not round-trip.`);
      }
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          source: sourceDatabase,
          target: targetDatabase,
          bytes,
          collections: payload.manifest.collections,
          indexes: result.indexes,
        },
        null,
        2,
      ),
    );
  } finally {
    await mongoose.connection
      .getClient()
      .db(targetDatabase)
      .dropDatabase()
      .catch(() => undefined);
    fs.rmSync(tempDirectory, { recursive: true, force: true });
    await disconnectDatabase();
  }
}

main().catch(async (error) => {
  console.error("Backup verification failed:", error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
