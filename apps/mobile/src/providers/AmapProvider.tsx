import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { Coordinates } from "expo-gaode-map-navigation";
import {
  getCurrentCoordinate,
  getPrivacyStatus,
  initializeAmapSdk,
} from "@/lib/amap";
import { isAmapConfigured } from "@/lib/config";

interface AmapContextValue {
  configured: boolean;
  ready: boolean;
  initializing: boolean;
  error: string | null;
  requestConsent: () => void;
  getCurrentLocation: () => Promise<Coordinates | null>;
}

const AmapContext = createContext<AmapContextValue | undefined>(undefined);

const MISSING_KEY_MESSAGE =
  "未检测到高德地图 Key。请在 apps/mobile/.env 配置 EXPO_PUBLIC_AMAP_IOS_KEY / EXPO_PUBLIC_AMAP_ANDROID_KEY，然后重新执行 prebuild 并构建 development build。";
const EXPO_GO_MESSAGE =
  "高德地图原生 SDK 无法在 Expo Go 中运行。请使用 npx expo run:ios / run:android 或 EAS development build。";

export function AmapProvider({ children }: { children: ReactNode }) {
  const configured = isAmapConfigured();
  const platformSupported =
    Platform.OS === "ios" || Platform.OS === "android" || Platform.OS === "web";
  const isExpoGo =
    Platform.OS !== "web" &&
    Constants.executionEnvironment === "storeClient";

  const [ready, setReady] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tryInitialize = useCallback((): boolean => {
    try {
      initializeAmapSdk();
      setReady(true);
      setError(null);
      return true;
    } catch (cause) {
      setReady(false);
      setError(
        cause instanceof Error
          ? `高德地图初始化失败：${cause.message}`
          : "高德地图初始化失败",
      );
      return false;
    }
  }, []);

  useEffect(() => {
    if (!platformSupported) {
      setError("当前平台不支持高德原生地图，请在 iOS 或 Android 设备上运行。");
      return;
    }
    if (isExpoGo) {
      setError(EXPO_GO_MESSAGE);
      return;
    }
    if (!configured) {
      setError(MISSING_KEY_MESSAGE);
      return;
    }
    const privacy = getPrivacyStatus();
    if (privacy?.isReady) {
      tryInitialize();
    }
  }, [configured, isExpoGo, platformSupported, tryInitialize]);

  const requestConsent = useCallback(() => {
    if (!platformSupported) {
      setError("当前平台不支持高德原生地图。");
      return;
    }
    if (isExpoGo) {
      setError(EXPO_GO_MESSAGE);
      return;
    }
    if (!configured) {
      setError(MISSING_KEY_MESSAGE);
      return;
    }
    setInitializing(true);
    try {
      tryInitialize();
    } finally {
      setInitializing(false);
    }
  }, [configured, isExpoGo, platformSupported, tryInitialize]);

  const getCurrentLocation = useCallback(async () => {
    if (!ready) {
      throw new Error("请先启用地图与定位");
    }
    return getCurrentCoordinate();
  }, [ready]);

  const value = useMemo<AmapContextValue>(
    () => ({
      configured,
      ready,
      initializing,
      error,
      requestConsent,
      getCurrentLocation,
    }),
    [
      configured,
      error,
      getCurrentLocation,
      initializing,
      ready,
      requestConsent,
    ],
  );

  return <AmapContext.Provider value={value}>{children}</AmapContext.Provider>;
}

export function useAmap(): AmapContextValue {
  const context = useContext(AmapContext);
  if (!context) {
    throw new Error("useAmap must be used inside AmapProvider");
  }
  return context;
}
