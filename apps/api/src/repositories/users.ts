import { eq } from "drizzle-orm";
import type { PreferencesSaveInput } from "@ridee/shared";
import { db } from "../db/client";
import { userPreferences, users } from "../db/schema";

export type UserRow = typeof users.$inferSelect;
export type PreferenceRow = typeof userPreferences.$inferSelect;

export async function findUserByEmail(email: string): Promise<UserRow | undefined> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return rows[0];
}

export async function findUserById(id: string): Promise<UserRow | undefined> {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0];
}

export async function createUser(input: {
  email: string;
  passwordHash: string;
  displayName: string;
}): Promise<UserRow> {
  const rows = await db.insert(users).values(input).returning();
  const row = rows[0];
  if (!row) throw new Error("Failed to create user");
  return row;
}

export async function getPreferences(
  userId: string,
): Promise<PreferenceRow | undefined> {
  const rows = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  return rows[0];
}

export async function upsertPreferences(
  userId: string,
  input: PreferencesSaveInput,
): Promise<PreferenceRow> {
  const now = new Date();
  const rows = await db
    .insert(userPreferences)
    .values({ userId, ...input, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: { ...input, updatedAt: now },
    })
    .returning();
  const row = rows[0];
  if (!row) throw new Error("Failed to save preferences");
  return row;
}

export function hasCompletePreferences(
  preferences: PreferenceRow | null | undefined,
): boolean {
  return Boolean(
    preferences &&
      preferences.rideType &&
      preferences.routeLength &&
      preferences.terrainPreference &&
      preferences.sceneryPreference,
  );
}
