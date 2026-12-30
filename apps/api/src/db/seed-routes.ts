import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import type {
  Difficulty,
  ElevationPoint,
  LatLng,
  RideType,
  RouteWaypoint,
  SceneryPreference,
} from "@ridee/shared";
import { db } from "./client";
import { routes } from "./schema";

interface SeedRoute {
  slug: string;
  name: string;
  description: string;
  routeType: RideType;
  difficulty: Difficulty;
  region: string;
  tags: string[];
  scenery: SceneryPreference[];
  isPopular: boolean;
  sceneryRating: number;
  startName: string;
  endName: string;
  startPoint: RouteWaypoint;
  endPoint: RouteWaypoint;
  waypoints: RouteWaypoint[];
  path: LatLng[];
  distanceM: number;
  estimatedDurationMin: number;
  elevationGainM: number;
  elevationProfile: ElevationPoint[];
  source: string;
}

function loadSeedRoutes(): SeedRoute[] {
  const file = new URL("./seed-routes.json", import.meta.url);
  return JSON.parse(readFileSync(file, "utf8")) as SeedRoute[];
}

export async function seedRoutes(): Promise<number> {
  const seedRows = loadSeedRoutes();
  if (seedRows.length === 0) return 0;

  const now = new Date();
  const excluded = (column: string) => sql.raw(`excluded."${column}"`);
  const rows = seedRows.map((route) => ({
    slug: route.slug,
    name: route.name,
    description: route.description,
    routeType: route.routeType,
    difficulty: route.difficulty,
    region: route.region,
    distanceM: route.distanceM,
    estimatedDurationMin: route.estimatedDurationMin,
    elevationGainM: route.elevationGainM,
    sceneryRating: route.sceneryRating,
    isPopular: route.isPopular,
    tags: route.tags,
    scenery: route.scenery,
    startName: route.startName,
    endName: route.endName,
    startLat: route.startPoint.lat,
    startLng: route.startPoint.lng,
    endLat: route.endPoint.lat,
    endLng: route.endPoint.lng,
    waypoints: route.waypoints,
    path: route.path,
    elevationProfile: route.elevationProfile,
    dataSource: route.source,
    updatedAt: now,
  }));

  await db
    .insert(routes)
    .values(rows)
    .onConflictDoUpdate({
      target: routes.slug,
      set: {
        name: excluded("name"),
        description: excluded("description"),
        routeType: excluded("route_type"),
        difficulty: excluded("difficulty"),
        region: excluded("region"),
        distanceM: excluded("distance_m"),
        estimatedDurationMin: excluded("estimated_duration_min"),
        elevationGainM: excluded("elevation_gain_m"),
        sceneryRating: excluded("scenery_rating"),
        isPopular: excluded("is_popular"),
        tags: excluded("tags"),
        scenery: excluded("scenery"),
        startName: excluded("start_name"),
        endName: excluded("end_name"),
        startLat: excluded("start_lat"),
        startLng: excluded("start_lng"),
        endLat: excluded("end_lat"),
        endLng: excluded("end_lng"),
        waypoints: excluded("waypoints"),
        path: excluded("path"),
        elevationProfile: excluded("elevation_profile"),
        dataSource: excluded("data_source"),
        updatedAt: now,
      },
    });

  return rows.length;
}
