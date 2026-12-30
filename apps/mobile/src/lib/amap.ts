import {
  ExpoGaodeMapModule,
  LocationAccuracy,
  LocationMode,
  openOfficialNaviPage,
  type Coordinates,
} from "expo-gaode-map-navigation";
import type { RouteDetailDTO } from "@ridee/shared";
import {
  AMAP_ANDROID_KEY,
  AMAP_IOS_KEY,
  AMAP_PRIVACY_VERSION,
  AMAP_WEB_KEY,
} from "./config";

export interface LocationSubscription {
  remove: () => void;
}

function safeCall(action: () => void): void {
  try {
    action();
  } catch (error) {
    console.warn("[amap] optional configuration failed", error);
  }
}

export function getPrivacyStatus() {
  try {
    return ExpoGaodeMapModule.getPrivacyStatus();
  } catch {
    return null;
  }
}

export function initializeAmapSdk(): void {
  ExpoGaodeMapModule.setPrivacyConfig({
    hasShow: true,
    hasContainsPrivacy: true,
    hasAgree: true,
    privacyVersion: AMAP_PRIVACY_VERSION,
  });

  const config = {
    ...(AMAP_ANDROID_KEY ? { androidKey: AMAP_ANDROID_KEY } : {}),
    ...(AMAP_IOS_KEY ? { iosKey: AMAP_IOS_KEY } : {}),
    ...(AMAP_WEB_KEY ? { webKey: AMAP_WEB_KEY } : {}),
  };
  ExpoGaodeMapModule.initSDK(config);
  safeCall(() => ExpoGaodeMapModule.setLocatingWithReGeocode(false));
}

export async function ensureLocationPermission(): Promise<boolean> {
  try {
    let status = await ExpoGaodeMapModule.checkLocationPermission();
    if (!status.granted) {
      status = await ExpoGaodeMapModule.requestLocationPermission();
    }
    return status.granted;
  } catch (error) {
    console.warn("[amap] location permission failed", error);
    return false;
  }
}

export async function ensureBackgroundLocationPermission(): Promise<boolean> {
  try {
    const status = await ExpoGaodeMapModule.checkLocationPermission();
    if (status.backgroundLocation) return true;
    const result = await ExpoGaodeMapModule.requestBackgroundLocationPermission();
    return result.granted;
  } catch {
    return false;
  }
}

/**
 * Pedestrian-style high-accuracy settings for a cycling recorder. Background
 * updates are optional and depend on the OS permission plus the config plugin.
 */
export function configureRideTracking(background: boolean): void {
  safeCall(() => ExpoGaodeMapModule.setLocatingWithReGeocode(false));
  safeCall(() => ExpoGaodeMapModule.setInterval(1000));
  safeCall(() => ExpoGaodeMapModule.setLocationMode(LocationMode.HighAccuracy));
  safeCall(() =>
    ExpoGaodeMapModule.setDesiredAccuracy(LocationAccuracy.BestForNavigation),
  );
  safeCall(() => ExpoGaodeMapModule.setDistanceFilter(2));
  safeCall(() => ExpoGaodeMapModule.setPausesLocationUpdatesAutomatically(false));
  safeCall(() => ExpoGaodeMapModule.setAllowsBackgroundLocationUpdates(background));
}

export function startLocationUpdates(
  onLocation: (location: Coordinates) => void,
): LocationSubscription {
  const subscription = ExpoGaodeMapModule.addLocationListener((location) => {
    if (
      typeof location.latitude === "number" &&
      typeof location.longitude === "number"
    ) {
      onLocation(location as Coordinates);
    }
  });
  ExpoGaodeMapModule.start();
  return subscription;
}

export function stopLocationUpdates(
  subscription: LocationSubscription | null,
): void {
  try {
    subscription?.remove();
    ExpoGaodeMapModule.stop();
  } catch (error) {
    console.warn("[amap] stopLocationUpdates failed", error);
  }
}

export async function getCurrentCoordinate(): Promise<Coordinates | null> {
  const granted = await ensureLocationPermission();
  if (!granted) return null;
  try {
    safeCall(() => ExpoGaodeMapModule.setLocatingWithReGeocode(false));
    return (await ExpoGaodeMapModule.getCurrentLocation()) as Coordinates;
  } catch (error) {
    console.warn("[amap] getCurrentLocation failed", error);
    return null;
  }
}

/**
 * Opens AMap's native route/navigation page. The curated route waypoints are
 * passed to AMap so the native planner follows the selected route rather than
 * inventing a completely different one. For a loop, `to` already equals the
 * start point, so the start is not duplicated as a waypoint.
 */
export async function openRouteNavigation(
  route: RouteDetailDTO,
): Promise<boolean> {
  const granted = await ensureLocationPermission();
  if (!granted) {
    throw new Error("请先允许定位权限");
  }

  const isLoop =
    Math.abs(route.startPoint.lat - route.endPoint.lat) < 0.000001 &&
    Math.abs(route.startPoint.lng - route.endPoint.lng) < 0.000001;

  const points = [
    ...(isLoop
      ? []
      : [
          {
            latitude: route.startPoint.lat,
            longitude: route.startPoint.lng,
            name: route.startName,
          },
        ]),
    ...route.waypoints.map((waypoint) => ({
      latitude: waypoint.lat,
      longitude: waypoint.lng,
      name: waypoint.name,
    })),
  ];

  return openOfficialNaviPage({
    to: {
      latitude: route.endPoint.lat,
      longitude: route.endPoint.lng,
      name: route.endName,
    },
    waypoints: points,
    pageType: "NAVI",
    officialNaviType: "RIDE",
    startNaviDirectly: true,
    naviMode: 1,
    theme: "BLACK",
    showCrossImage: true,
    showEagleMap: true,
    showVoiceSettings: true,
    secondActionVisible: true,
    trafficEnabled: true,
    useInnerVoice: true,
  });
}
