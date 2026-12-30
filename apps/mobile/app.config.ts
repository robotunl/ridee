import type { ExpoConfig } from "expo/config";

const androidKey = process.env.EXPO_PUBLIC_AMAP_ANDROID_KEY?.trim();
const iosKey = process.env.EXPO_PUBLIC_AMAP_IOS_KEY?.trim();
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? "";
// Local development talks to an HTTP API on the LAN. Production builds should
// set an https:// EXPO_PUBLIC_API_URL and keep ATS at its default.
const allowLocalHttp = !apiUrl || apiUrl.startsWith("http://");

const config: ExpoConfig = {
  name: "Ridee",
  slug: "ridee",
  version: "0.2.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "ridee",
  userInterfaceStyle: "dark",
  backgroundColor: "#080E1A",
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.ridee.app",
    infoPlist: {
      NSLocalNetworkUsageDescription:
        "Ridee 需要访问本地网络，以连接开发环境中的 Ridee API 服务。",
      ...(allowLocalHttp
        ? {
            NSAppTransportSecurity: {
              NSAllowsLocalNetworking: true,
              NSAllowsArbitraryLoads: true,
            },
          }
        : {}),
    },
  },
  android: {
    package: "com.ridee.app",
    adaptiveIcon: {
      backgroundColor: "#080E1A",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#080E1A",
        image: "./assets/images/splash-icon.png",
        imageWidth: 140,
      },
    ],
    "expo-secure-store",
    [
      "expo-gaode-map-navigation",
      {
        ...(androidKey ? { androidKey } : {}),
        ...(iosKey ? { iosKey } : {}),
        enableLocation: true,
        enableBackgroundLocation: true,
        locationDescription:
          "Ridee 需要访问位置信息，用于显示地图、推荐附近路线和记录骑行轨迹。",
        enableBackgroundAudio: false,
        enableNavigationNotification: false,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: false,
  },
};

export default config;
