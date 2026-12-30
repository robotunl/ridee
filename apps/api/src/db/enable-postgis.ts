import { pathToFileURL } from "node:url";
import { closeDatabase, pool } from "./client";

export async function enablePostgis(): Promise<void> {
  const available = await pool.query<{ name: string }>(
    "SELECT name FROM pg_available_extensions WHERE name = 'postgis'",
  );
  if (available.rows.length === 0) {
    throw new Error(
      "PostGIS is not available in this PostgreSQL installation. Install PostGIS (or use a postgis/postgis Docker image), then run this command again. The application still works without it using a Haversine fallback.",
    );
  }

  await pool.query("CREATE EXTENSION IF NOT EXISTS postgis");
  console.log("PostGIS extension is enabled.");

  try {
    await pool.query(`
      ALTER TABLE routes
      ADD COLUMN IF NOT EXISTS start_point geography(Point, 4326)
      GENERATED ALWAYS AS (
        ST_SetSRID(ST_MakePoint(start_lng, start_lat), 4326)::geography
      ) STORED
    `);
    await pool.query(
      "CREATE INDEX IF NOT EXISTS routes_start_point_gix ON routes USING GIST (start_point)",
    );
    console.log(
      "Optional routes.start_point generated column and GiST index are ready.",
    );
  } catch (error) {
    console.warn(
      "PostGIS is enabled, but the optional start_point column/index could not be created. Nearby queries will use ST_MakePoint instead:",
      error,
    );
  }
}

const isMain =
  process.argv[1] !== undefined &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isMain) {
  try {
    await enablePostgis();
  } catch (error) {
    console.error("PostGIS setup failed:", error);
    process.exitCode = 1;
  } finally {
    await closeDatabase();
  }
}
