import type { RouteDetailDTO } from "@ridee/shared";

/**
 * Web preview shim. The web build is for quick UI review only: it uses the
 * browser's Geolocation API and a canvas-drawn route map instead of AMap's
 * native SDK. Native builds resolve amap.ts instead of this file.
 */
export interface LocationSubscription {
  remove: () => void;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  altitude: number;
  accuracy: number;
  heading: number;
  speed: number;
  timestamp: number;
}

const WEB_PRIVACY_STATUS = {
  hasShow: true,
  hasContainsPrivacy: true,
  hasAgree: true,
  isReady: true,
  privacyVersion: "web-preview",
  agreedPrivacyVersion: "web-preview",
  restoredFromStorage: false,
};

export function getPrivacyStatus() {
  return WEB_PRIVACY_STATUS;
}

export function initializeAmapSdk(): void {
  // No native SDK on web.
}

export async function ensureLocationPermission(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return false;
  }
  try {
    const provider = (navigator as unknown as {
      permissions?: {
        query: (descriptor: { name: PermissionName }) => Promise<{
          state: string;
        }>;
      };
    }).permissions;
    if (provider?.query) {
      const status = await provider.query({ name: "geolocation" });
      if (status.state === "denied") return false;
    }
  } catch {
    // Permissions API may reject the Geolocation descriptor; continue and let
    // getCurrentPosition trigger the normal prompt.
  }
  return true;
}

export async function ensureBackgroundLocationPermission(): Promise<boolean> {
  return false;
}

export function configureRideTracking(_background: boolean): void {
  // Browser geolocation is managed directly in startLocationUpdates.
}

export function startLocationUpdates(
  onLocation: (location: Coordinates) => void,
): LocationSubscription {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("当前浏览器不支持定位");
  }

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      const { coords } = position;
      onLocation({
        latitude: coords.latitude,
        longitude: coords.longitude,
        altitude: coords.altitude ?? 0,
        accuracy: coords.accuracy ?? 0,
        heading: coords.heading ?? 0,
        speed: coords.speed ?? -1,
        timestamp: position.timestamp,
      });
    },
    (error) => {
      console.warn("[web-preview] geolocation error", error);
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
  );

  return {
    remove: () => {
      try {
        navigator.geolocation.clearWatch(watchId);
      } catch {
        // Ignore cleanup failures.
      }
    },
  };
}

export function stopLocationUpdates(
  subscription: LocationSubscription | null,
): void {
  subscription?.remove();
}

export async function getCurrentCoordinate(): Promise<Coordinates | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return null;
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { coords } = position;
        resolve({
          latitude: coords.latitude,
          longitude: coords.longitude,
          altitude: coords.altitude ?? 0,
          accuracy: coords.accuracy ?? 0,
          heading: coords.heading ?? 0,
          speed: coords.speed ?? -1,
          timestamp: position.timestamp,
        });
      },
      () => resolve(null),
      { enableHighAccuracy: true, maximumAge: 60000, timeout: 15000 },
    );
  });
}

export async function openRouteNavigation(
  _route: RouteDetailDTO,
): Promise<boolean> {
  throw new Error("网页预览不包含高德导航，请在原生 App 中使用。");
}
