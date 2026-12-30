import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ActiveRide, LocalRide } from "./rideTypes";

const ACTIVE_KEY = "ridee.activeRide.v1";
const PENDING_KEY = "ridee.pendingRides.v1";

export async function loadActiveRide(): Promise<ActiveRide | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveRide;
  } catch {
    return null;
  }
}

export async function saveActiveRide(ride: ActiveRide): Promise<void> {
  try {
    await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(ride));
  } catch (error) {
    console.warn("[localStore] failed to persist active ride", error);
  }
}

export async function clearActiveRide(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ACTIVE_KEY);
  } catch {
    // Ignore cleanup failures.
  }
}

export async function loadPendingRides(): Promise<LocalRide[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalRide[]) : [];
  } catch {
    return [];
  }
}

export async function savePendingRides(rides: LocalRide[]): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(rides));
  } catch (error) {
    console.warn("[localStore] failed to persist pending rides", error);
  }
}
