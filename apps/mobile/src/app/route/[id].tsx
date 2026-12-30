import { useMemo, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  DIFFICULTY_META,
  formatDistanceMeters,
  formatDuration,
  RIDE_TYPE_META,
  type RouteDetailDTO,
} from "@ridee/shared";
import { AmapGate } from "@/components/AmapGate";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ElevationBars } from "@/components/ElevationBars";
import { ErrorView, LoadingView } from "@/components/Feedback";
import { MapPolyline } from "@/components/MapPolyline";
import { Metric } from "@/components/Metric";
import { RequireAuth } from "@/components/RequireAuth";
import { Screen, ScreenHeader } from "@/components/Screen";
import { openRouteNavigation } from "@/lib/amap";
import { getErrorMessage } from "@/lib/errors";
import { useTRPC } from "@/lib/trpc";
import { useAmap } from "@/providers/AmapProvider";
import { useRecorder } from "@/providers/RecorderProvider";
import { colors, radius, spacing } from "@/theme";

function RouteDetailContent() {
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const trpc = useTRPC();
  const { ready: amapReady } = useAmap();
  const { activeRide, startRide, isStarting } = useRecorder();

  const routeId = Number(params.id);
  const [navigating, setNavigating] = useState(false);

  const routeQuery = useQuery({
    ...trpc.routes.get.queryOptions({ id: routeId }),
    enabled: Number.isFinite(routeId) && routeId > 0,
    staleTime: 5 * 60_000,
  });

  const route = routeQuery.data;

  const mapSegments = useMemo(
    () => (route ? [route.path] : []),
    [route],
  );
  const mapMarkers = useMemo(() => {
    if (!route) return [];
    return [
      { lat: route.startPoint.lat, lng: route.startPoint.lng, title: route.startName },
      { lat: route.endPoint.lat, lng: route.endPoint.lng, title: route.endName },
      ...route.waypoints.map((waypoint) => ({
        lat: waypoint.lat,
        lng: waypoint.lng,
        title: waypoint.name,
      })),
    ];
  }, [route]);

  if (routeQuery.isLoading) return <LoadingView />;
  if (routeQuery.isError || !route) {
    return (
      <ErrorView
        title="路线加载失败"
        message={
          routeQuery.isError
            ? getErrorMessage(routeQuery.error)
            : "路线不存在或已被删除"
        }
        onRetry={() => void routeQuery.refetch()}
      />
    );
  }

  const difficulty = DIFFICULTY_META[route.difficulty];
  const typeMeta = RIDE_TYPE_META[route.routeType];
  const hasActiveRide = Boolean(activeRide);
  const activeOnThisRoute = activeRide?.routeId === route.id;

  const handleStartRide = async () => {
    if (!amapReady) {
      router.push("/consent");
      return;
    }
    if (activeRide) {
      router.push("/(tabs)/record");
      return;
    }
    try {
      await startRide({
        mode: "route",
        routeId: route.id,
        routeName: route.name,
      });
      router.push("/(tabs)/record");
    } catch (cause) {
      Alert.alert("无法开始骑行", getErrorMessage(cause));
    }
  };

  const handleNavigate = async () => {
    if (!amapReady) {
      router.push("/consent");
      return;
    }
    setNavigating(true);
    try {
      await openRouteNavigation(route);
    } catch (cause) {
      Alert.alert("无法打开导航", getErrorMessage(cause));
    } finally {
      setNavigating(false);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: [
          route.name,
          `${formatDistanceMeters(route.distanceM)} · ${formatDuration(route.estimatedDurationMin * 60)} · 爬升 ${Math.round(route.elevationGainM)}m`,
          "来自 Ridee",
        ].join("\n"),
      });
    } catch {
      // The user cancelled or sharing is unavailable.
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <ScreenHeader
        title={route.name}
        subtitle={`${typeMeta.label} · ${difficulty.label}`}
        right={
          <Pressable
            onPress={() => void handleShare()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="分享路线"
            style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}
          >
            <Ionicons name="share-outline" size={22} color={colors.text} />
          </Pressable>
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {amapReady ? (
          <MapPolyline
            segments={mapSegments}
            markers={mapMarkers}
            focusPoint={route.startPoint}
            height={250}
          />
        ) : (
          <AmapGate />
        )}

        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{route.name}</Text>
            <View
              style={[
                styles.difficulty,
                { backgroundColor: `${difficulty.color}22`, borderColor: `${difficulty.color}55` },
              ]}
            >
              <Text style={[styles.difficultyText, { color: difficulty.color }]}>
                {difficulty.label}
              </Text>
            </View>
          </View>
          <Text style={styles.description}>{route.description}</Text>
        </View>

        <View style={styles.metricsGrid}>
          <Card style={styles.metricCard}>
            <Metric
              label="距离"
              value={(route.distanceM / 1000).toFixed(1)}
              unit="km"
              icon="map-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="预计用时"
              value={formatDuration(route.estimatedDurationMin * 60)}
              icon="time-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="累计爬升"
              value={`${Math.round(route.elevationGainM)}`}
              unit="m"
              icon="trending-up-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="风景评分"
              value={route.sceneryRating.toFixed(1)}
              unit="/5"
              icon="star"
            />
          </Card>
        </View>

        {route.elevationProfile.length > 1 ? (
          <Card style={styles.profileCard}>
            <ElevationBars profile={route.elevationProfile} />
          </Card>
        ) : null}

        <View style={styles.tags}>
          {route.tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>

        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoIconStart}>
              <Ionicons name="flag-outline" size={18} color={colors.success} />
            </View>
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>起点</Text>
              <Text style={styles.infoValue}>{route.startName}</Text>
              <Text style={styles.infoCoords}>
                {route.startPoint.lat.toFixed(4)}, {route.startPoint.lng.toFixed(4)}
              </Text>
            </View>
          </View>
          <View style={styles.infoDivider} />
          <View style={styles.infoRow}>
            <View style={styles.infoIconEnd}>
              <Ionicons name="flag" size={18} color={colors.accent} />
            </View>
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>终点</Text>
              <Text style={styles.infoValue}>{route.endName}</Text>
              <Text style={styles.infoCoords}>
                {route.endPoint.lat.toFixed(4)}, {route.endPoint.lng.toFixed(4)}
              </Text>
            </View>
          </View>
          <View style={styles.infoDivider} />
          <View style={styles.infoRow}>
            <View style={styles.infoIconWaypoint}>
              <Ionicons name="trail-sign-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>途经点</Text>
              <Text style={styles.infoValue}>
                {route.waypoints.length > 0
                  ? route.waypoints.map((waypoint) => waypoint.name).join(" → ")
                  : "无"}
              </Text>
            </View>
          </View>
        </Card>

        <Card style={styles.tipsCard}>
          <Text style={styles.tipsTitle}>骑行提示</Text>
          {[
            "出发前检查自行车状况和车灯。",
            "佩戴头盔，遵守交通规则。",
            "携带足够的水和补给。",
          ].map((tip) => (
            <View key={tip} style={styles.tipRow}>
              <Ionicons
                name="checkmark-circle-outline"
                size={16}
                color={colors.primary}
              />
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))}
        </Card>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={
            hasActiveRide
              ? activeOnThisRoute
                ? "继续当前骑行"
                : "返回当前骑行"
              : "开始骑行"
          }
          icon="bicycle"
          onPress={() => void handleStartRide()}
          loading={isStarting && !hasActiveRide}
          style={styles.footerButton}
          size="lg"
        />
        {Platform.OS !== "web" ? (
          <Button
            title="高德导航"
            icon="navigate-outline"
            variant="secondary"
            onPress={() => void handleNavigate()}
            loading={navigating}
            style={styles.footerButton}
            size="lg"
          />
        ) : null}
      </View>
    </Screen>
  );
}

export default function RouteDetailScreen() {
  return (
    <RequireAuth>
      <RouteDetailContent />
    </RequireAuth>
  );
}

const styles = StyleSheet.create({
  shareButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -spacing.sm,
  },
  pressed: {
    opacity: 0.65,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  titleBlock: {
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
    flex: 1,
  },
  difficulty: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  difficultyText: {
    fontSize: 11,
    fontWeight: "700",
  },
  description: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  metricCard: {
    width: "48%",
    paddingVertical: spacing.sm,
  },
  profileCard: {
    padding: spacing.lg,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  tag: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  infoCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  infoIconStart: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(74, 222, 128, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  infoIconEnd: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  infoIconWaypoint: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  infoText: {
    flex: 1,
    gap: 1,
  },
  infoLabel: {
    color: colors.textFaint,
    fontSize: 11,
  },
  infoValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  infoCoords: {
    color: colors.textMuted,
    fontSize: 11,
    fontVariant: ["tabular-nums"],
  },
  infoDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  tipsCard: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  tipsTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: spacing.xs,
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  tipText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  footerButton: {
    flex: 1,
  },
});
