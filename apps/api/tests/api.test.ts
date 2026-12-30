import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createContextFromToken } from "../src/context";
import { closeDatabase, db } from "../src/db/client";
import { runMigrations } from "../src/db/run-migrations";
import { users } from "../src/db/schema";
import { seedRoutes } from "../src/db/seed-routes";
import { appRouter } from "../src/routers";

const email = `test-${randomUUID()}@ridee.test`;
const password = "test-password-123";
let userId: string | null = null;

const unauthenticated = appRouter.createCaller({
  user: null,
  sessionToken: null,
});

beforeAll(async () => {
  await runMigrations();
  await seedRoutes();
});

afterAll(async () => {
  if (userId) {
    await db.delete(users).where(eq(users.id, userId));
  }
  await closeDatabase();
});

describe("Ridee API", () => {
  it("protects route and ride procedures", async () => {
    await expect(
      unauthenticated.routes.list({ limit: 5 }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      unauthenticated.rides.list({ limit: 5 }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("registers, saves preferences and recommends routes", async () => {
    const registered = await unauthenticated.auth.register({
      email,
      password,
      displayName: "Test Rider",
    });
    userId = registered.user.id;
    expect(registered.token).toBeTruthy();
    expect(registered.hasCompletedOnboarding).toBe(false);

    const context = await createContextFromToken(registered.token);
    const caller = appRouter.createCaller(context);

    const beforeOnboarding = await caller.auth.me();
    expect(beforeOnboarding.user.email).toBe(email);
    expect(beforeOnboarding.hasCompletedOnboarding).toBe(false);

    await caller.preferences.save({
      rideType: "urban",
      routeLength: "medium",
      terrainPreference: "flat",
      sceneryPreference: "urban",
    });

    const afterOnboarding = await caller.auth.me();
    expect(afterOnboarding.hasCompletedOnboarding).toBe(true);

    const routes = await caller.routes.list({ limit: 10 });
    expect(routes.length).toBeGreaterThan(0);
    expect(routes[0].name).toBeTruthy();

    const detail = await caller.routes.get({ id: routes[0].id });
    expect(detail.path.length).toBeGreaterThan(1);
    expect(detail.elevationProfile.length).toBeGreaterThan(0);

    const recommended = await caller.routes.recommend({
      lat: 39.9042,
      lng: 116.4074,
      limit: 3,
    });
    expect(recommended).toHaveLength(3);
    expect(recommended[0].matchScore).toBeGreaterThan(0);
    expect(recommended[0].distanceToStartM).toBeGreaterThanOrEqual(0);
  });

  it("persists rides idempotently and returns a detail track", async () => {
    const login = await unauthenticated.auth.login({ email, password });
    const context = await createContextFromToken(login.token);
    const caller = appRouter.createCaller(context);

    const routes = await caller.routes.list({ limit: 1 });
    const routeId = routes[0].id;
    const clientId = randomUUID();
    const startedAtMs = Date.now() - 10_000;
    const samples = Array.from({ length: 6 }, (_, index) => ({
      lat: 39.9 + index * 0.0001,
      lng: 116.4,
      recordedAt: startedAtMs + index * 1000,
      altitudeM: 50 + index * 10,
      accuracyM: 4,
      speedMps: 11,
      segment: 0,
    }));

    const saved = await caller.rides.save({
      clientId,
      routeId,
      mode: "route",
      startedAt: new Date(startedAtMs).toISOString(),
      endedAt: new Date(startedAtMs + 5_000).toISOString(),
      samples,
    });
    expect(saved.distanceM).toBeGreaterThan(40);
    expect(saved.routeName).toBe(routes[0].name);
    expect(saved.status).toBe("completed");

    await caller.rides.save({
      clientId,
      routeId,
      mode: "route",
      startedAt: new Date(startedAtMs).toISOString(),
      endedAt: new Date(startedAtMs + 5_000).toISOString(),
      samples,
    });

    const list = await caller.rides.list({ limit: 10 });
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(saved.id);

    const detail = await caller.rides.get({ id: saved.id });
    expect(detail.track).toHaveLength(samples.length);
    expect(detail.track[0].segment).toBe(0);
  });
});
