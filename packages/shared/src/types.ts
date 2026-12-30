import type {
  Difficulty,
  RideMode,
  RideStatus,
  RideType,
  RouteLength,
  RouteType,
  SceneryPreference,
  TerrainPreference,
} from "./constants";
import type { LatLng } from "./geo";
import type { TrackSample } from "./recording";

export interface UserDTO {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface PreferencesDTO {
  rideType: RideType | null;
  routeLength: RouteLength | null;
  terrainPreference: TerrainPreference | null;
  sceneryPreference: SceneryPreference | null;
  updatedAt: string;
}

export interface AuthMeDTO {
  user: UserDTO;
  preferences: PreferencesDTO | null;
  hasCompletedOnboarding: boolean;
}

export interface AuthResponseDTO {
  token: string;
  user: UserDTO;
  preferences: PreferencesDTO | null;
  hasCompletedOnboarding: boolean;
}

export interface RouteWaypoint extends LatLng {
  name: string;
}

export interface ElevationPoint {
  distanceM: number;
  elevationM: number;
}

export interface RouteSummaryDTO {
  id: number;
  slug: string;
  name: string;
  description: string;
  routeType: RouteType;
  difficulty: Difficulty;
  region: string;
  distanceM: number;
  estimatedDurationMin: number;
  elevationGainM: number;
  sceneryRating: number;
  isPopular: boolean;
  tags: string[];
  scenery: SceneryPreference[];
}

export interface RouteDetailDTO extends RouteSummaryDTO {
  startName: string;
  endName: string;
  startPoint: RouteWaypoint;
  endPoint: RouteWaypoint;
  waypoints: RouteWaypoint[];
  path: LatLng[];
  elevationProfile: ElevationPoint[];
}

export interface RecommendedRouteDTO extends RouteSummaryDTO {
  distanceToStartM: number;
  matchScore: number;
}

export interface RideSummaryDTO {
  id: string;
  clientId: string;
  routeId: number | null;
  routeName: string | null;
  mode: RideMode;
  status: RideStatus;
  startedAt: string;
  endedAt: string | null;
  distanceM: number;
  elapsedTimeSec: number;
  activeTimeSec: number;
  avgSpeedMps: number;
  maxSpeedMps: number;
  elevationGainM: number;
  calories: number;
  sampleCount: number;
}

export interface RideDetailDTO extends RideSummaryDTO {
  track: TrackSample[];
}

export interface HealthDTO {
  ok: boolean;
  database: "up" | "down";
  postgis: boolean;
}
