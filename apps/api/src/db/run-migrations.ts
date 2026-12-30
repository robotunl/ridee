import { pathToFileURL } from "node:url";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDatabase, db } from "./client";

export const migrationsFolder = fileURLToPath(
  new URL("../../drizzle", import.meta.url),
);

export async function runMigrations(): Promise<void> {
  await migrate(db, { migrationsFolder });
}

const isMain =
  process.argv[1] !== undefined &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isMain) {
  try {
    await runMigrations();
    console.log("Database migrations complete.");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  } finally {
    await closeDatabase();
  }
}
