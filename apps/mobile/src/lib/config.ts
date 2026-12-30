import Constants from "expo-constants";
import { Platform } from "react-native";

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

/**
 * Use EXPO_PUBLIC_API_URL when provided. Otherwise derive the host from the
 * Expo dev server (so a physical phone can reach the API on the same LAN) and
 * fall back to the emulator/simulator defaults.
 */
export function getApiBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicit) return trimTrailingSlash(explicit);

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoClient?: { hostUri?: string } } } })
      .manifest2?.extra?.expoClient?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host) return `http://${host}:4000`;
  }

  return Platform.OS === "android"
    ? "http://10.0.2.2:4000"
    : "http://localhost:4000";
}

export const API_BASE_URL = getApiBaseUrl();

export const AMAP_ANDROID_KEY =
  process.env.EXPO_PUBLIC_AMAP_ANDROID_KEY?.trim() ?? "";
export const AMAP_IOS_KEY =
  process.env.EXPO_PUBLIC_AMAP_IOS_KEY?.trim() ?? "";
export const AMAP_WEB_KEY = process.env.EXPO_PUBLIC_AMAP_WEB_KEY?.trim() ?? "";

export const AMAP_PRIVACY_VERSION = "2026-12-30";

export function isAmapConfigured(): boolean {
  // The web preview uses a browser-geolocation/canvas shim, not the native SDK.
  if (Platform.OS === "web") return true;
  if (Platform.OS === "ios") return Boolean(AMAP_IOS_KEY);
  if (Platform.OS === "android") return Boolean(AMAP_ANDROID_KEY);
  return Boolean(AMAP_ANDROID_KEY || AMAP_IOS_KEY);
}
