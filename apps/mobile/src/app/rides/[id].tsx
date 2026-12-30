import { useEffect, useMemo, useState } from "react";
import {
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
  formatClock,
  formatDistanceMeters,
  formatDuration,
  haversineDistanceMeters,
  prepareTrack,
  type ElevationPoint,
  type LatLng,
  type RideDetailDTO,
  type TrackSample,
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
import { useTRPC } from "@/lib/trpc";
import { formatDateTime } from "@/lib/format";
import { useAmap } from "@/providers/AmapProvider";
import { useRecorder } from "@/providers/RecorderProvider";
import type { LocalRide } from "@/lib/rideTypes";
import { colors, radius, spacing } from "@/theme";

const EMPTY_TRACK: TrackSample[] = [];

interface RideDisplay {
  title: string;
  startedAt: string;
  track: TrackSample[];
  distanceM: number;
  elapsedTimeSec: number;
  activeTimeSec: number;
  avgSpeedMps: number;
  maxSpeedMps: number;
  elevationGainM: number;
  calories: number;
  local: boolean;
}

function fromServer(ride: RideDetailDTO): RideDisplay {
  return {
    title: ride.routeName ?? "自由骑行",
    startedAt: ride.startedAt,
    track: ride.track,
    distanceM: ride.distanceM,
    elapsedTimeSec: ride.elapsedTimeSec,
    activeTimeSec: ride.activeTimeSec,
    avgSpeedMps: ride.avgSpeedMps,
    maxSpeedMps: ride.maxSpeedMps,
    elevationGainM: ride.elevationGainM,
    calories: ride.calories,
    local: false,
  };
}

function fromLocal(ride: LocalRide): RideDisplay {
  return {
    title: ride.routeName ?? "自由骑行",
    startedAt: ride.startedAt,
    track: ride.samples,
    distanceM: ride.stats.distanceM,
    elapsedTimeSec: ride.elapsedTimeSec,
    activeTimeSec: ride.stats.activeTimeSec,
    avgSpeedMps: ride.stats.avgSpeedMps,
    maxSpeedMps: ride.stats.maxSpeedMps,
    elevationGainM: ride.stats.elevationGainM,
    calories: ride.stats.calories,
    local: true,
  };
}

function RideDetailContent() {
  const params = useLocalSearchParams<{ id: string; local?: string }>();
  const router = useRouter();
  const trpc = useTRPC();
  const { ready: amapReady } = useAmap();
  const { pending, syncPending, isSyncing } = useRecorder();

  const rideId = params.id;
  const isLocal = params.local === "1";

  const [localSnapshot, setLocalSnapshot] = useState<LocalRide | null>(() => {
    if (!isLocal) return null;
    return pending.find((ride) => ride.clientId === rideId) ?? null;
  });

  useEffect(() => {
    if (!isLocal) return;
    const found = pending.find((ride) => ride.clientId === rideId);
    if (found) setLocalSnapshot(found);
  }, [isLocal, pending, rideId]);

  const serverQuery = useQuery({
    ...trpc.rides.get.queryOptions({ id: rideId }),
    enabled: !isLocal && Boolean(rideId),
    staleTime: 0,
  });

  const localRide = isLocal ? localSnapshot : null;
  const isStillPending =
    isLocal && pending.some((ride) => ride.clientId === rideId);

  const track = useMemo(() => {
    if (isLocal) return localRide?.samples ?? EMPTY_TRACK;
    return serverQuery.data?.track ?? EMPTY_TRACK;
  }, [isLocal, localRide?.samples, serverQuery.data?.track]);

  const prepared = useMemo(() => prepareTrack(track), [track]);

  const mapSegments = useMemo(() => {
    const groups = new Map<number, LatLng[]>();
    for (const sample of prepared) {
      const segment = sample.segment ?? 0;
      const points = groups.get(segment);
      if (points) {
        points.push({ lat: sample.lat, lng: sample.lng });
      } else {
        groups.set(segment, [{ lat: sample.lat, lng: sample.lng }]);
      }
    }
    return [...groups.values()].filter((points) => points.length > 0);
  }, [prepared]);

  const mapMarkers = useMemo(() => {
    if (prepared.length === 0) return [];
    const first = prepared[0];
    const last = prepared[prepared.length - 1];
    return [
      { lat: first.lat, lng: first.lng, title: "起点" },
      { lat: last.lat, lng: last.lng, title: "终点" },
    ];
  }, [prepared]);

  const elevationProfile = useMemo<ElevationPoint[]>(() => {
    const points: ElevationPoint[] = [];
    let distanceM = 0;
    let previous: TrackSample | null = null;
    for (const sample of prepared) {
      if (previous && previous.segment === sample.segment) {
        distanceM += haversineDistanceMeters(previous, sample);
      }
      if (typeof sample.altitudeM === "number") {
        points.push({
          distanceM: Math.round(distanceM),
          elevationM: sample.altitudeM,
        });
      }
      previous = sample;
    }
    return points;
  }, [prepared]);

  if (isLocal && !localRide) {
    return (
      <ErrorView
        title="记录不存在"
        message="这条本机记录可能已经同步完成，请返回骑行记录查看。"
        onRetry={() => router.back()}
        retryLabel="返回"
      />
    );
  }

  if (!isLocal && serverQuery.isLoading) {
    return <LoadingView />;
  }

  if (!isLocal && (serverQuery.isError || !serverQuery.data)) {
    return (
      <ErrorView
        title="记录加载失败"
        message="骑行记录不存在，或当前账号无权查看。"
        onRetry={() => void serverQuery.refetch()}
      />
    );
  }

  const ride = isLocal
    ? fromLocal(localRide as LocalRide)
    : fromServer(serverQuery.data as RideDetailDTO);

  const share = async () => {
    try {
      await Share.share({
        message: [
          ride.title,
          `${formatDateTime(ride.startedAt)} · ${formatDistanceMeters(ride.distanceM)} · ${formatDuration(ride.elapsedTimeSec)}`,
          "来自 Ridee",
        ].join("\n"),
      });
    } catch {
      // ignore cancelled share
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <ScreenHeader
        title="骑行详情"
        subtitle={formatDateTime(ride.startedAt)}
        right={
          <Pressable
            onPress={() => void share()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="分享骑行"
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
        <View style={styles.titleBlock}>
          <View style={styles.badgeRow}>
            <View style={styles.rideBadge}>
              <Text style={styles.rideBadgeText}>{ride.title}</Text>
            </View>
            {isLocal ? (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingText}>
                  {isStillPending ? "待同步" : "已同步"}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.title}>
            {formatDistanceMeters(ride.distanceM)} ·{" "}
            {formatDuration(ride.elapsedTimeSec)}
          </Text>
          <Text style={styles.subtitle}>
            {formatDateTime(ride.startedAt)}
            {isLocal && isStillPending ? " · 仅保存在本机" : ""}
          </Text>
        </View>

        {isLocal && isStillPending ? (
          <Card style={styles.syncCard}>
            <View style={styles.syncRow}>
              <Ionicons
                name="cloud-upload-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.syncText}>
                这条记录尚未同步到云端，同步后会出现在其他设备上。
              </Text>
              <Button
                title="同步"
                size="sm"
                variant="ghost"
                icon="sync-outline"
                loading={isSyncing}
                onPress={() => void syncPending()}
              />
            </View>
          </Card>
        ) : null}

        {prepared.length === 0 ? (
          <Card style={styles.noteCard}>
            <Text style={styles.noteText}>这次骑行没有可显示的轨迹数据。</Text>
          </Card>
        ) : amapReady ? (
          <Card style={styles.mapCard}>
            <MapPolyline
              segments={mapSegments}
              markers={mapMarkers}
              height={250}
            />
          </Card>
        ) : (
          <AmapGate />
        )}

        <View style={styles.metricsGrid}>
          <Card style={styles.metricCard}>
            <Metric
              label="距离"
              value={(ride.distanceM / 1000).toFixed(2)}
              unit="km"
              icon="map-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="总用时"
              value={formatClock(ride.elapsedTimeSec)}
              icon="time-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="运动时间"
              value={formatClock(ride.activeTimeSec)}
              icon="bicycle-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="平均速度"
              value={(ride.avgSpeedMps * 3.6).toFixed(1)}
              unit="km/h"
              icon="speedometer-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="最高速度"
              value={(ride.maxSpeedMps * 3.6).toFixed(1)}
              unit="km/h"
              icon="flash-outline"
            />
          </Card>
          <Card style={styles.metricCard}>
            <Metric
              label="累计爬升"
              value={`${Math.round(ride.elevationGainM)}`}
              unit="m"
              icon="trending-up-outline"
            />
          </Card>
        </View>

        {elevationProfile.length > 1 ? (
          <Card style={styles.profileCard}>
            <ElevationBars profile={elevationProfile} />
          </Card>
        ) : null}

        <Card style={styles.noteCard}>
          <View style={styles.noteRow}>
            <Ionicons name="flame-outline" size={18} color={colors.accent} />
            <Text style={styles.noteText}>
              本次骑行消耗约 {ride.calories} 千卡，共记录{" "}
              {prepared.length} 个轨迹点。
            </Text>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}

export default function RideDetailScreen() {
  return (
    <RequireAuth>
      <RideDetailContent />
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
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  titleBlock: {
    gap: spacing.xs,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  rideBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(45, 212, 191, 0.25)",
  },
  rideBadgeText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  pendingBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.accentSoft,
  },
  pendingText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
  },
  syncCard: {
    padding: spacing.md,
    borderColor: "rgba(45, 212, 191, 0.25)",
    backgroundColor: colors.primarySoft,
  },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  syncText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  mapCard: {
    padding: spacing.xs,
    overflow: "hidden",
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
  noteCard: {
    padding: spacing.lg,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  noteText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
});
