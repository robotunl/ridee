import { describe, expect, it } from "vitest";
import {
  getRouteLengthCategory,
  getTerrainCategory,
  recommendRoutes,
  scoreRoute,
  toMatchPercent,
  type RouteCandidate,
} from "../recommendation";

const baseRoute: RouteCandidate = {
  routeType: "urban",
  distanceM: 20_000,
  elevationGainM: 50,
  sceneryRating: 4,
  isPopular: false,
  scenery: ["urban"],
  tags: [],
};

describe("route classification", () => {
  it("maps distances to onboarding buckets", () => {
    expect(getRouteLengthCategory(9_999)).toBe("short");
    expect(getRouteLengthCategory(10_000)).toBe("medium");
    expect(getRouteLengthCategory(30_000)).toBe("medium");
    expect(getRouteLengthCategory(30_001)).toBe("long");
  });

  it("maps elevation gain to terrain buckets", () => {
    expect(getTerrainCategory(0)).toBe("flat");
    expect(getTerrainCategory(150)).toBe("mixed");
    expect(getTerrainCategory(400)).toBe("mixed");
    expect(getTerrainCategory(401)).toBe("hilly");
  });
});

describe("scoreRoute", () => {
  it("scores a full preference match above a mismatch", () => {
    const match = scoreRoute(
      baseRoute,
      {
        rideType: "urban",
        routeLength: "medium",
        terrainPreference: "flat",
        sceneryPreference: "urban",
      },
      0,
    );
    const mismatch = scoreRoute(
      baseRoute,
      {
        rideType: "training",
        routeLength: "long",
        terrainPreference: "hilly",
        sceneryPreference: "nature",
      },
      0,
    );
    expect(match).toBeGreaterThan(mismatch);
  });

  it("rewards a closer start point", () => {
    const close = scoreRoute(baseRoute, null, 0);
    const far = scoreRoute(baseRoute, null, 25_000);
    expect(close).toBeGreaterThan(far);
  });

  it("does not give closeness credit beyond 30km", () => {
    expect(scoreRoute(baseRoute, null, 30_000)).toBe(
      scoreRoute(baseRoute, null, 60_000),
    );
  });
});

describe("match percentage", () => {
  it("normalizes the internal score to 0-100", () => {
    expect(toMatchPercent(0)).toBe(0);
    expect(toMatchPercent(118)).toBe(100);
    expect(toMatchPercent(300)).toBe(100);
    expect(toMatchPercent(60)).toBeGreaterThan(0);
    expect(toMatchPercent(60)).toBeLessThan(100);
  });
});

describe("recommendRoutes", () => {
  it("ranks matches by score and respects a limit", () => {
    const routes: { route: RouteCandidate; distanceToStartM: number }[] = [
      { route: { ...baseRoute, routeType: "training" as const }, distanceToStartM: 100 },
      { route: { ...baseRoute, routeType: "urban" as const }, distanceToStartM: 2_000 },
      { route: { ...baseRoute, routeType: "scenic" as const }, distanceToStartM: 20_000 },
    ];
    const ranked = recommendRoutes(
      routes,
      {
        rideType: "urban",
        routeLength: "medium",
        terrainPreference: "flat",
        sceneryPreference: "urban",
      },
      2,
    );
    expect(ranked).toHaveLength(2);
    expect(ranked[0].route.routeType).toBe("urban");
    expect(ranked[0].score).toBeGreaterThanOrEqual(ranked[1].score);
  });
});
