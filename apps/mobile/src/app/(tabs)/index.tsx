import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  formatDistanceMeters,
  formatDuration,
  RIDE_TYPE_META,
  ROUTE_LENGTH_META,
  SCENERY_META,
  TERRAIN_META,
} from "@ridee/shared";
import { AmapGate } from "@/components/AmapGate";
import { Card } from "@/components/Card";
import { EmptyState, SectionHeading } from "@/components/Feedback";
import { RouteCard } from "@/components/RouteCard";
import { Screen } from "@/components/Screen";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, getGreeting, initials } from "@/lib/format";
import { useTRPC } from "@/lib/trpc";
import { useAmap } from "@/providers/AmapProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useRecorder } from "@/providers/RecorderProvider";
import { colors, radius, spacing } from "@/theme";

interface DeviceLocation {
  latitude: number;
  longitude: number;
}

export default function HomeScreen() {
  const router = useRouter();
  const trpc = useTRPC();
  const { user, preferences } = useAuth();
  const { ready: amapReady, getCurrentLocation } = useAmap();
  const { activeRide } = useRecorder();

  const [location, setLocation] = useState<DeviceLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const refreshLocation = useCallback(async () => {
    if (!amapReady) {
      setLocation(null);
      setLocationError(null);
      return;
    }
    setLocating(true);
    setLocationError(null);
    try {
      const current = await getCurrentLocation();
      if (current) {
        setLocation({
          latitude: current.latitude,
          longitude: current.longitude,
        });
      } else {
        setLocation(null);
        setLocationError("无法获取当前位置，请检查定位权限");
      }
    } catch (cause) {
      setLocation(null);
      setLocationError(getErrorMessage(cause));
    } finally {
      setLocating(false);
    }
  }, [amapReady, getCurrentLocation]);

  useFocusEffect(
    useCallback(() => {
      void refreshLocation();
    }, [refreshLocation]),
  );

  const recommendQuery = useQuery({
    ...trpc.routes.recommend.queryOptions({
      lat: location?.latitude ?? 0,
      lng: location?.longitude ?? 0,
      limit: 5,
    }),
    enabled: Boolean(location) && amapReady,
    staleTime: 60_000,
  });

  const routesQuery = useQuery({
    ...trpc.routes.list.queryOptions({ limit: 6 }),
    staleTime: 5 * 60_000,
  });

  const recentQuery = useQuery({
    ...trpc.rides.list.queryOptions({ limit: 1 }),
    staleTime: 15_000,
  });

  const displayRoutes = useMemo(() => {
    if (location && recommendQuery.data?.length) {
      return recommendQuery.data;
    }
    return routesQuery.data ?? [];
  }, [location, recommendQuery.data, routesQuery.data]);

  const usingRecommendation = Boolean(
    location && recommendQuery.data?.length,
  );
  const recentRide = recentQuery.data?.[0];

  const preferenceLabels = useMemo(() => {
    if (!preferences) return [];
    const labels: string[] = [];
    if (preferences.rideType) {
      labels.push(RIDE_TYPE_META[preferences.rideType].label);
    }
    if (preferences.routeLength) {
      labels.push(ROUTE_LENGTH_META[preferences.routeLength].label);
    }
    if (preferences.terrainPreference) {
      labels.push(TERRAIN_META[preferences.terrainPreference].label);
    }
    if (preferences.sceneryPreference) {
      labels.push(SCENERY_META[preferences.sceneryPreference].label);
    }
    return labels;
  }, [preferences]);

  const refreshing =
    locating ||
    recommendQuery.isRefetching ||
    routesQuery.isRefetching ||
    recentQuery.isRefetching;

  const onRefresh = () => {
    void refreshLocation();
    void recommendQuery.refetch();
    void routesQuery.refetch();
    void recentQuery.refetch();
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>RIDEE</Text>
            <Text style={styles.greeting}>
              {getGreeting()}，{user?.displayName ?? "骑友"}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/(tabs)/profile")}
            accessibilityRole="button"
            accessibilityLabel="打开我的页面"
            style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
          >
            <Text style={styles.avatarText}>
              {initials(user?.displayName ?? "R")}
            </Text>
          </Pressable>
        </View>

        <LinearGradient
          colors={["#0F766E", "#0B1728"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <Text style={styles.heroEyebrow}>智能路线推荐</Text>
            <View style={styles.locationPill}>
              <Ionicons
                name={
                  locating
                    ? "locate-outline"
                    : location
                      ? "checkmark-circle"
                      : "location-outline"
                }
                size={13}
                color="#C8E6E1"
              />
              <Text style={styles.locationText}>
                {locating
                  ? "正在定位..."
                  : location
                    ? "已获取位置"
                    : amapReady
                      ? "等待定位"
                      : "未启用定位"}
              </Text>
            </View>
          </View>
          <Text style={styles.heroTitle}>今天想怎么骑？</Text>
          <Text style={styles.heroSubtitle}>
            {location
              ? "根据你的位置和偏好，为你挑选了附近的路线。"
              : "开启定位后，可按距离和偏好推荐路线。"}
          </Text>
          {preferenceLabels.length > 0 ? (
            <Text style={styles.preferenceText}>
              {preferenceLabels.join(" · ")}
            </Text>
          ) : null}
          {amapReady && locationError ? (
            <Pressable onPress={() => void refreshLocation()} hitSlop={8}>
              <Text style={styles.heroError}>{locationError} · 点击重试</Text>
            </Pressable>
          ) : null}
        </LinearGradient>

        {!amapReady ? <AmapGate /> : null}

        {activeRide ? (
          <Pressable
            onPress={() => router.push("/(tabs)/record")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.activeBanner,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.activeIcon}>
              <Ionicons name="radio-button-on" size={14} color={colors.primary} />
            </View>
            <View style={styles.activeText}>
              <Text style={styles.activeTitle}>正在记录骑行</Text>
              <Text style={styles.activeSubtitle}>
                {activeRide.routeName ?? "自由骑行"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Pressable>
        ) : null}

        <View style={styles.quickRow}>
          <Pressable
            onPress={() => router.push("/(tabs)/record")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.quickCard,
              styles.quickPrimary,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.quickIconPrimary}>
              <Ionicons
                name="bicycle"
                size={24}
                color={colors.onPrimary}
              />
            </View>
            <Text style={styles.quickTitle}>
              {activeRide ? "继续骑行" : "开始骑行"}
            </Text>
            <Text style={styles.quickSubtitle}>自由骑行或按路线骑行</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(tabs)/routes")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.quickCard,
              styles.quickSecondary,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.quickIconSecondary}>
              <Ionicons name="map-outline" size={24} color={colors.primary} />
            </View>
            <Text style={styles.quickTitle}>探索路线</Text>
            <Text style={styles.quickSubtitle}>
              {usingRecommendation ? "按偏好匹配" : "查看全部路线"}
            </Text>
          </Pressable>
        </View>

        <View>
          <SectionHeading
            title={usingRecommendation ? "为你推荐" : "热门路线"}
            action={
              <Pressable
                onPress={() => router.push("/(tabs)/routes")}
                hitSlop={8}
              >
                <Text style={styles.seeAll}>查看全部</Text>
              </Pressable>
            }
          />
          {routesQuery.isLoading && displayRoutes.length === 0 ? (
            <Card style={styles.loadingCard}>
              <Text style={styles.loadingText}>正在寻找附近路线...</Text>
            </Card>
          ) : displayRoutes.length === 0 ? (
            <EmptyState
              title="暂时没有路线"
              description="稍后再来看看，或检查后端是否已执行 seed。"
            />
          ) : (
            <View style={styles.routeList}>
              {displayRoutes.slice(0, 3).map((route) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  onPress={() =>
                    router.push({
                      pathname: "/route/[id]",
                      params: { id: String(route.id) },
                    })
                  }
                />
              ))}
            </View>
          )}
        </View>

        {recentRide ? (
          <View>
            <SectionHeading title="最近骑行" />
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/rides/[id]",
                  params: { id: recentRide.id },
                })
              }
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.recentCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.recentIcon}>
                <Ionicons
                  name="stats-chart-outline"
                  size={20}
                  color={colors.primary}
                />
              </View>
              <View style={styles.recentText}>
                <Text style={styles.recentTitle}>
                  {recentRide.routeName ?? "自由骑行"}
                </Text>
                <Text style={styles.recentSubtitle}>
                  {formatDateTime(recentRide.startedAt)} ·{" "}
                  {formatDistanceMeters(recentRide.distanceM)} ·{" "}
                  {formatDuration(recentRide.elapsedTimeSec)}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textFaint}
              />
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 2,
  },
  greeting: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 2,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: "900",
  },
  pressed: {
    opacity: 0.7,
  },
  hero: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.sm,
    overflow: "hidden",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  heroEyebrow: {
    color: "#A7F3EA",
    fontSize: 12,
    fontWeight: "800",
  },
  locationPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  locationText: {
    color: "#D3F5EF",
    fontSize: 10,
  },
  heroTitle: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
  },
  heroSubtitle: {
    color: "#C5DDDA",
    fontSize: 13,
    lineHeight: 19,
  },
  preferenceText: {
    color: "#A7F3EA",
    fontSize: 12,
    marginTop: spacing.xs,
  },
  heroError: {
    color: "#FED7AA",
    fontSize: 12,
    marginTop: spacing.xs,
  },
  activeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(45, 212, 191, 0.35)",
  },
  activeIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(45, 212, 191, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  activeText: {
    flex: 1,
    gap: 1,
  },
  activeTitle: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  activeSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
  },
  quickRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  quickCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  quickPrimary: {
    backgroundColor: colors.primarySoft,
    borderColor: "rgba(45, 212, 191, 0.24)",
  },
  quickSecondary: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  quickIconPrimary: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  quickIconSecondary: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  quickTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  quickSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  seeAll: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  loadingCard: {
    padding: spacing.xl,
    alignItems: "center",
  },
  loadingText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  routeList: {
    gap: spacing.md,
  },
  recentCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  recentIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  recentText: {
    flex: 1,
    gap: 2,
  },
  recentTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  recentSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
  },
});
