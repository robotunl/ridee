import type {
  Difficulty,
  RideType,
  RouteLength,
  SceneryPreference,
  TerrainPreference,
} from "./constants";

export interface RouteCandidate {
  routeType: RideType;
  distanceM: number;
  elevationGainM: number;
  sceneryRating: number | null;
  isPopular: boolean;
  scenery: readonly SceneryPreference[];
  tags: readonly string[];
}

export interface RecommendationPreferences {
  rideType?: RideType | null;
  routeLength?: RouteLength | null;
  terrainPreference?: TerrainPreference | null;
  sceneryPreference?: SceneryPreference | null;
}

export interface ScoredRoute<T> {
  route: T;
  score: number;
  distanceToStartM: number;
}

export const RECOMMENDATION_WEIGHTS = {
  closeness: 25,
  rideType: 30,
  routeLength: 20,
  terrain: 20,
  scenery: 15,
  popularity: 3,
  rating: 5,
  maxStartDistanceM: 30_000,
} as const;

export const RECOMMENDATION_MAX_SCORE =
  RECOMMENDATION_WEIGHTS.closeness +
  RECOMMENDATION_WEIGHTS.rideType +
  RECOMMENDATION_WEIGHTS.routeLength +
  RECOMMENDATION_WEIGHTS.terrain +
  RECOMMENDATION_WEIGHTS.scenery +
  RECOMMENDATION_WEIGHTS.popularity +
  RECOMMENDATION_WEIGHTS.rating;

/** Convert the internal weighted score to a 0-100 display percentage. */
export function toMatchPercent(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return Math.max(
    0,
    Math.min(100, Math.round((score / RECOMMENDATION_MAX_SCORE) * 100)),
  );
}

export function getRouteLengthCategory(distanceM: number): RouteLength {
  if (distanceM < 10_000) return "short";
  if (distanceM <= 30_000) return "medium";
  return "long";
}

export function getTerrainCategory(
  elevationGainM: number,
): TerrainPreference {
  if (elevationGainM < 150) return "flat";
  if (elevationGainM > 400) return "hilly";
  return "mixed";
}

function closenessScore(distanceToStartM: number): number {
  const normalised = Math.max(
    0,
    1 - distanceToStartM / RECOMMENDATION_WEIGHTS.maxStartDistanceM,
  );
  return normalised * RECOMMENDATION_WEIGHTS.closeness;
}

/**
 * Score a route for one user. The score is intentionally explainable: each
 * preference contributes a fixed, bounded amount.
 */
export function scoreRoute(
  route: RouteCandidate,
  preferences: RecommendationPreferences | null | undefined,
  distanceToStartM: number,
): number {
  let score = closenessScore(distanceToStartM);

  if (route.isPopular) score += RECOMMENDATION_WEIGHTS.popularity;
  if (route.sceneryRating != null && Number.isFinite(route.sceneryRating)) {
    score += Math.max(0, Math.min(5, route.sceneryRating));
  }

  if (!preferences) return score;

  if (preferences.rideType && route.routeType === preferences.rideType) {
    score += RECOMMENDATION_WEIGHTS.rideType;
  }

  if (
    preferences.routeLength &&
    getRouteLengthCategory(route.distanceM) === preferences.routeLength
  ) {
    score += RECOMMENDATION_WEIGHTS.routeLength;
  }

  if (
    preferences.terrainPreference &&
    getTerrainCategory(route.elevationGainM) === preferences.terrainPreference
  ) {
    score += RECOMMENDATION_WEIGHTS.terrain;
  }

  if (
    preferences.sceneryPreference &&
    route.scenery.includes(preferences.sceneryPreference)
  ) {
    score += RECOMMENDATION_WEIGHTS.scenery;
  }

  return score;
}

export function recommendRoutes<T extends RouteCandidate>(
  candidates: readonly { route: T; distanceToStartM: number }[],
  preferences: RecommendationPreferences | null | undefined,
  limit: number,
): ScoredRoute<T>[] {
  return candidates
    .map(({ route, distanceToStartM }) => ({
      route,
      distanceToStartM,
      score: scoreRoute(route, preferences, distanceToStartM),
    }))
    .sort(
      (a, b) =>
        b.score - a.score || a.distanceToStartM - b.distanceToStartM,
    )
    .slice(0, Math.max(0, limit));
}

export function isDifficulty(value: unknown): value is Difficulty {
  return value === "easy" || value === "medium" || value === "hard";
}
