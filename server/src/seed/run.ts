import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { seedAdmin } from "./seedAdmin.js";

async function main(): Promise<void> {
  await connectDatabase();
  const result = await seedAdmin();
  console.log(
    result.created
      ? `Admin seeded: ${result.email}`
      : `Admin already exists: ${result.email} (no changes)`,
  );
  await disconnectDatabase();
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
