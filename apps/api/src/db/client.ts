import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { requireDatabaseUrl } from "../env";
import * as schema from "./schema";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: requireDatabaseUrl(),
  max: 10,
});

export const db = drizzle(pool, { schema });

export async function closeDatabase(): Promise<void> {
  await pool.end();
}

export async function checkDatabase(): Promise<boolean> {
  try {
    await pool.query("select 1");
    return true;
  } catch {
    return false;
  }
}
