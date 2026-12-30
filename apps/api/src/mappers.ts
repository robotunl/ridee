import type {
  PreferencesDTO,
  RideDetailDTO,
  RideSummaryDTO,
  RouteDetailDTO,
  RouteSummaryDTO,
  UserDTO,
} from "@ridee/shared";
import type { rideRecords, routes } from "./db/schema";
import type { PreferenceRow, UserRow } from "./repositories/users";

type RouteRow = typeof routes.$inferSelect;
type RideRow = typeof rideRecords.$inferSelect;

export function toUserDTO(
  row: Pick<UserRow, "id" | "email" | "displayName" | "createdAt">,
): UserDTO {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toPreferencesDTO(
  row: PreferenceRow | null | undefined,
): PreferencesDTO | null {
  if (!row) return null;
  return {
    rideType: row.rideType,
    routeLength: row.routeLength,
    terrainPreference: row.terrainPreference,
    sceneryPreference: row.sceneryPreference,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRouteSummaryDTO(row: RouteRow): RouteSummaryDTO {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    routeType: row.routeType,
    difficulty: row.difficulty,
    region: row.region,
    distanceM: row.distanceM,
    estimatedDurationMin: row.estimatedDurationMin,
    elevationGainM: row.elevationGainM,
    sceneryRating: row.sceneryRating,
    isPopular: row.isPopular,
    tags: row.tags,
    scenery: row.scenery,
  };
}

export function toRouteDetailDTO(row: RouteRow): RouteDetailDTO {
  return {
    ...toRouteSummaryDTO(row),
    startName: row.startName,
    endName: row.endName,
    startPoint: {
      name: row.startName,
      lat: row.startLat,
      lng: row.startLng,
    },
    endPoint: {
      name: row.endName,
      lat: row.endLat,
      lng: row.endLng,
    },
    waypoints: row.waypoints,
    path: row.path,
    elevationProfile: row.elevationProfile,
  };
}

type RideSummaryRow = Pick<
  RideRow,
  | "id"
  | "clientId"
  | "routeId"
  | "mode"
  | "status"
  | "startedAt"
  | "endedAt"
  | "distanceM"
  | "elapsedTimeSec"
  | "activeTimeSec"
  | "avgSpeedMps"
  | "maxSpeedMps"
  | "elevationGainM"
  | "calories"
  | "sampleCount"
>;

export function toRideSummaryDTO(
  row: RideSummaryRow,
  routeName: string | null,
): RideSummaryDTO {
  return {
    id: row.id,
    clientId: row.clientId,
    routeId: row.routeId,
    routeName,
    mode: row.mode,
    status: row.status,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    distanceM: row.distanceM,
    elapsedTimeSec: row.elapsedTimeSec,
    activeTimeSec: row.activeTimeSec,
    avgSpeedMps: row.avgSpeedMps,
    maxSpeedMps: row.maxSpeedMps,
    elevationGainM: row.elevationGainM,
    calories: row.calories,
    sampleCount: row.sampleCount,
  };
}

export function toRideDetailDTO(
  row: RideRow,
  routeName: string | null,
): RideDetailDTO {
  return {
    ...toRideSummaryDTO(row, routeName),
    track: row.track,
  };
}
