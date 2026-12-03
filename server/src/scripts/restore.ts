import path from "node:path";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { argValue, hasFlag, readBackup, restorePayload } from "./backupLib.js";

async function main(): Promise<void> {
  const source = argValue("--in");
  const target = argValue("--db");

  if (!source || !target) {
    console.error(
      "Usage: npm run db:restore -- --in <backup.json.gz> --db <target-database> [--drop] [--force]",
    );
    process.exit(1);
  }

  await connectDatabase();
  const payload = readBackup(path.resolve(source));
  const result = await restorePayload(payload, target, {
    drop: hasFlag("--drop"),
    force: hasFlag("--force"),
  });

  console.log(
    JSON.stringify(
      {
        source: path.resolve(source),
        manifest: payload.manifest,
        restored: result,
      },
      null,
      2,
    ),
  );

  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error("Restore failed:", error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
