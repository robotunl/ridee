import { hashPassword } from "../auth/password";
import { upsertPreferences } from "../repositories/users";
import { db } from "./client";
import { users } from "./schema";
import { seedRoutes } from "./seed-routes";

export const DEMO_USER_EMAIL = "demo@ridee.app";
export const DEMO_USER_PASSWORD =
  process.env.DEMO_USER_PASSWORD ?? "ridee1234";
export const DEMO_USER_DISPLAY_NAME = "Demo Rider";

const DEMO_PREFERENCES = {
  rideType: "urban" as const,
  routeLength: "medium" as const,
  terrainPreference: "flat" as const,
  sceneryPreference: "urban" as const,
};

export async function seedDemoUser(): Promise<{
  id: string;
  email: string;
}> {
  const passwordHash = await hashPassword(DEMO_USER_PASSWORD);
  const now = new Date();
  const rows = await db
    .insert(users)
    .values({
      email: DEMO_USER_EMAIL,
      passwordHash,
      displayName: DEMO_USER_DISPLAY_NAME,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: {
        passwordHash,
        displayName: DEMO_USER_DISPLAY_NAME,
        updatedAt: now,
      },
    })
    .returning({ id: users.id, email: users.email });

  const user = rows[0];
  if (!user) throw new Error("Failed to seed demo user");
  await upsertPreferences(user.id, DEMO_PREFERENCES);
  return user;
}

export async function seedAll(): Promise<{
  routeCount: number;
  demoUserId: string;
}> {
  const routeCount = await seedRoutes();
  const demoUser = await seedDemoUser();
  return { routeCount, demoUserId: demoUser.id };
}
