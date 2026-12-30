import {
  and,
  asc,
  desc,
  eq,
  sql,
  type SQL,
} from "drizzle-orm";
import {
  haversineDistanceMeters,
  type Difficulty,
  type RideType,
} from "@ridee/shared";
import { db, pool } from "../db/client";
import { routes } from "../db/schema";

export type RouteRow = typeof routes.$inferSelect;

export interface RouteListFilters {
  search?: string;
  difficulty?: Difficulty;
  routeType?: RideType;
  limit?: number;
}

export interface PostgisCapabilities {
  postgis: boolean;
  startPointColumn: boolean;
}

let cachedCapabilities: PostgisCapabilities | null = null;

export async function getPostgisCapabilities(): Promise<PostgisCapabilities> {
  if (cachedCapabilities) return cachedCapabilities;
  const extension = await pool.query<{ exists: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') AS exists",
  );
  const column = await pool.query<{ exists: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'routes' AND column_name = 'start_point') AS exists",
  );
  cachedCapabilities = {
    postgis: extension.rows[0]?.exists === true,
    startPointColumn: column.rows[0]?.exists === true,
  };
  return cachedCapabilities;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export async function listRouteRows(
  filters: RouteListFilters,
): Promise<RouteRow[]> {
  const conditions: SQL[] = [];
  if (filters.difficulty) {
    conditions.push(eq(routes.difficulty, filters.difficulty));
  }
  if (filters.routeType) {
    conditions.push(eq(routes.routeType, filters.routeType));
  }
  if (filters.search?.trim()) {
    const pattern = `%${escapeLikePattern(filters.search.trim())}%`;
    conditions.push(
      sql`(${routes.name} ILIKE ${pattern} OR ${routes.description} ILIKE ${pattern} OR ${routes.slug} ILIKE ${pattern} OR array_to_string(${routes.tags}, ' ') ILIKE ${pattern})`,
    );
  }

  return db
    .select()
    .from(routes)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(routes.isPopular), desc(routes.sceneryRating), asc(routes.name))
    .limit(filters.limit ?? 50);
}

export async function getAllRouteRows(): Promise<RouteRow[]> {
  return db
    .select()
    .from(routes)
    .orderBy(desc(routes.isPopular), desc(routes.sceneryRating), asc(routes.name));
}

export async function getRouteRowById(
  id: number,
): Promise<RouteRow | undefined> {
  const rows = await db.select().from(routes).where(eq(routes.id, id)).limit(1);
  return rows[0];
}

/**
 * Uses PostGIS when the extension is installed. The schema itself stores
 * lat/lng so the app also works on a plain PostgreSQL instance; in that case
 * the same query is evaluated with the shared Haversine helper.
 */
export async function getNearbyRouteRows(
  lat: number,
  lng: number,
  radiusMeters: number,
): Promise<RouteRow[]> {
  const capabilities = await getPostgisCapabilities();
  if (capabilities.postgis) {
    try {
      if (capabilities.startPointColumn) {
        return await db
          .select()
          .from(routes)
          .where(
            sql`ST_DWithin(start_point, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radiusMeters})`,
          );
      }
      return await db
        .select()
        .from(routes)
        .where(
          sql`ST_DWithin(ST_SetSRID(ST_MakePoint(${routes.startLng}, ${routes.startLat}), 4326)::geography, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radiusMeters})`,
        );
    } catch (error) {
      console.warn(
        "[routes] PostGIS query failed; falling back to Haversine:",
        error,
      );
    }
  }

  const allRows = await db.select().from(routes);
  const origin = { lat, lng };
  return allRows.filter(
    (route) =>
      haversineDistanceMeters(origin, {
        lat: route.startLat,
        lng: route.startLng,
      }) <= radiusMeters,
  );
}
