import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  Difficulty,
  ElevationPoint,
  LatLng,
  RideMode,
  RideStatus,
  RideType,
  RouteLength,
  RouteWaypoint,
  SceneryPreference,
  TerrainPreference,
  TrackSample,
} from "@ridee/shared";

export const rideTypeEnum = pgEnum("ride_type", [
  "leisure",
  "training",
  "scenic",
  "urban",
]);
export const routeLengthEnum = pgEnum("route_length", [
  "short",
  "medium",
  "long",
]);
export const terrainPreferenceEnum = pgEnum("terrain_preference", [
  "flat",
  "mixed",
  "hilly",
]);
export const sceneryPreferenceEnum = pgEnum("scenery_preference", [
  "urban",
  "nature",
  "cultural",
]);
export const difficultyEnum = pgEnum("difficulty", [
  "easy",
  "medium",
  "hard",
]);
export const rideModeEnum = pgEnum("ride_mode", ["free", "route"]);
export const rideStatusEnum = pgEnum("ride_status", [
  "completed",
  "ongoing",
  "paused",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const userPreferences = pgTable("user_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  rideType: rideTypeEnum("ride_type").$type<RideType | null>(),
  routeLength: routeLengthEnum("route_length").$type<RouteLength | null>(),
  terrainPreference: terrainPreferenceEnum("terrain_preference").$type<
    TerrainPreference | null
  >(),
  sceneryPreference: sceneryPreferenceEnum("scenery_preference").$type<
    SceneryPreference | null
  >(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const routes = pgTable(
  "routes",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    routeType: rideTypeEnum("route_type").$type<RideType>().notNull(),
    difficulty: difficultyEnum("difficulty").$type<Difficulty>().notNull(),
    region: text("region").notNull(),
    distanceM: doublePrecision("distance_m").notNull(),
    estimatedDurationMin: integer("estimated_duration_min").notNull(),
    elevationGainM: doublePrecision("elevation_gain_m").notNull(),
    sceneryRating: doublePrecision("scenery_rating").notNull(),
    isPopular: boolean("is_popular").default(false).notNull(),
    tags: text("tags").array().notNull(),
    scenery: sceneryPreferenceEnum("scenery").array().notNull(),
    startName: text("start_name").notNull(),
    endName: text("end_name").notNull(),
    startLat: doublePrecision("start_lat").notNull(),
    startLng: doublePrecision("start_lng").notNull(),
    endLat: doublePrecision("end_lat").notNull(),
    endLng: doublePrecision("end_lng").notNull(),
    waypoints: jsonb("waypoints")
      .$type<RouteWaypoint[]>()
      .notNull()
      .default([]),
    path: jsonb("path").$type<LatLng[]>().notNull().default([]),
    elevationProfile: jsonb("elevation_profile")
      .$type<ElevationPoint[]>()
      .notNull()
      .default([]),
    dataSource: text("data_source"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("routes_slug_unique").on(table.slug),
    index("routes_region_idx").on(table.region),
    index("routes_route_type_idx").on(table.routeType),
    index("routes_difficulty_idx").on(table.difficulty),
  ],
);

export const rideRecords = pgTable(
  "ride_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").notNull(),
    routeId: integer("route_id").references(() => routes.id, {
      onDelete: "set null",
    }),
    mode: rideModeEnum("mode").$type<RideMode>().notNull(),
    status: rideStatusEnum("status").$type<RideStatus>().notNull().default("completed"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    distanceM: doublePrecision("distance_m").notNull().default(0),
    elapsedTimeSec: integer("elapsed_time_sec").notNull().default(0),
    activeTimeSec: integer("active_time_sec").notNull().default(0),
    avgSpeedMps: doublePrecision("avg_speed_mps").notNull().default(0),
    maxSpeedMps: doublePrecision("max_speed_mps").notNull().default(0),
    elevationGainM: doublePrecision("elevation_gain_m").notNull().default(0),
    calories: integer("calories").notNull().default(0),
    sampleCount: integer("sample_count").notNull().default(0),
    track: jsonb("track").$type<TrackSample[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("ride_records_user_client_unique").on(
      table.userId,
      table.clientId,
    ),
    index("ride_records_user_started_idx").on(table.userId, table.startedAt),
    index("ride_records_route_id_idx").on(table.routeId),
  ],
);
