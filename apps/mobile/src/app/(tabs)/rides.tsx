import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  formatClock,
  formatDistanceMeters,
  formatDuration,
  formatSpeedKmh,
  type RideSummaryDTO,
} from "@ridee/shared";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/Feedback";
import { Screen } from "@/components/Screen";
import { formatDateTime } from "@/lib/format";
import { useTRPC } from "@/lib/trpc";
import { useAuth } from "@/providers/AuthProvider";
import { useRecorder } from "@/providers/RecorderProvider";
import type { LocalRide } from "@/lib/rideTypes";
import { colors, radius, spacing } from "@/theme";

interface RideListItem {
  key: string;
  id: string;
  local: boolean;
  title: string;
  startedAt: string;
  distanceM: number;
  elapsedTimeSec: number;
  avgSpeedMps: number;
  calories: number;
  elevationGainM: number;
}

function fromServer(ride: RideSummaryDTO): RideListItem {
  return {
    key: ride.id,
    id: ride.id,
    local: false,
    title: ride.routeName ?? "自由骑行",
    startedAt: ride.startedAt,
    distanceM: ride.distanceM,
    elapsedTimeSec: ride.elapsedTimeSec,
    avgSpeedMps: ride.avgSpeedMps,
    calories: ride.calories,
    elevationGainM: ride.elevationGainM,
  };
}

function fromLocal(ride: LocalRide): RideListItem {
  return {
    key: ride.clientId,
    id: ride.clientId,
    local: true,
    title: ride.routeName ?? "自由骑行",
    startedAt: ride.startedAt,
    distanceM: ride.stats.distanceM,
    elapsedTimeSec: ride.elapsedTimeSec,
    avgSpeedMps: ride.stats.avgSpeedMps,
    calories: ride.stats.calories,
    elevationGainM: ride.stats.elevationGainM,
  };
}

export default function RidesScreen() {
  const router = useRouter();
  const trpc = useTRPC();
  const { user } = useAuth();
  const { pending, isSyncing, syncPending } = useRecorder();

  const ridesQuery = useQuery({
    ...trpc.rides.list.queryOptions({ limit: 100 }),
    staleTime: 15_000,
  });

  const serverRides = ridesQuery.data ?? [];
  const myPending = useMemo(
    () => pending.filter((ride) => ride.userId === user?.id),
    [pending, user?.id],
  );

  const serverClientIds = useMemo(
    () => new Set(serverRides.map((ride) => ride.clientId)),
    [serverRides],
  );

  const pendingOnly = useMemo(
    () => myPending.filter((ride) => !serverClientIds.has(ride.clientId)),
    [myPending, serverClientIds],
  );

  const items = useMemo(() => {
    const merged: RideListItem[] = [
      ...serverRides.map(fromServer),
      ...pendingOnly.map(fromLocal),
    ];
    return merged.sort(
      (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
    );
  }, [pendingOnly, serverRides]);

  const totals = useMemo(() => {
    const all = [
      ...serverRides.map((ride) => ({
        distanceM: ride.distanceM,
        elapsedTimeSec: ride.elapsedTimeSec,
      })),
      ...pendingOnly.map((ride) => ({
        distanceM: ride.stats.distanceM,
        elapsedTimeSec: ride.elapsedTimeSec,
      })),
    ];
    return {
      count: all.length,
      distanceM: all.reduce((sum, ride) => sum + ride.distanceM, 0),
      elapsedTimeSec: all.reduce((sum, ride) => sum + ride.elapsedTimeSec, 0),
    };
  }, [pendingOnly, serverRides]);

  const openRide = (item: RideListItem) => {
    router.push({
      pathname: "/rides/[id]",
      params: {
        id: item.id,
        ...(item.local ? { local: "1" } : {}),
      },
    });
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={
              ridesQuery.isRefetching || (isSyncing && pendingOnly.length > 0)
            }
            onRefresh={() => {
              void ridesQuery.refetch();
              void syncPending();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>ACTIVITY</Text>
          <Text style={styles.title}>骑行记录</Text>
          <Text style={styles.subtitle}>每一次出发，都值得被记住</Text>
        </View>

        <Card style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{totals.count}</Text>
            <Text style={styles.summaryLabel}>次骑行</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>
              {(totals.distanceM / 1000).toFixed(1)}
            </Text>
            <Text style={styles.summaryLabel}>公里</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>
              {formatClock(totals.elapsedTimeSec)}
            </Text>
            <Text style={styles.summaryLabel}>总用时</Text>
          </View>
        </Card>

        {myPending.length > 0 ? (
          <Card style={styles.syncCard}>
            <View style={styles.syncIcon}>
              <Ionicons
                name="cloud-upload-outline"
                size={18}
                color={colors.primary}
              />
            </View>
            <View style={styles.syncText}>
              <Text style={styles.syncTitle}>
                {isSyncing
                  ? "正在同步..."
                  : `${myPending.length} 条记录待同步`}
              </Text>
              <Text style={styles.syncSubtitle}>
                已安全保存在本机，联网后会自动重试
              </Text>
            </View>
            {isSyncing ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Button
                title="同步"
                size="sm"
                variant="ghost"
                icon="sync-outline"
                onPress={() => void syncPending()}
              />
            )}
          </Card>
        ) : null}

        {ridesQuery.isError ? (
          <Card style={styles.errorCard}>
            <View style={styles.errorRow}>
              <Ionicons
                name="cloud-offline-outline"
                size={18}
                color={colors.accent}
              />
              <Text style={styles.errorText}>
                云端记录加载失败，下面显示本机待同步的记录。
              </Text>
              <Button
                title="重试"
                size="sm"
                variant="ghost"
                icon="refresh-outline"
                onPress={() => void ridesQuery.refetch()}
              />
            </View>
          </Card>
        ) : null}

        {items.length > 0 ? (
          <View style={styles.list}>
            {items.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => openRide(item)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.rideCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.rideIcon}>
                  <Ionicons
                    name="bicycle-outline"
                    size={20}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.rideText}>
                  <View style={styles.rideTitleRow}>
                    <Text style={styles.rideTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {item.local ? (
                      <View style={styles.pendingBadge}>
                        <Text style={styles.pendingText}>待同步</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.rideDate}>
                    {formatDateTime(item.startedAt)}
                  </Text>
                  <View style={styles.rideMeta}>
                    <Text style={styles.rideMetaText}>
                      {formatDistanceMeters(item.distanceM)}
                    </Text>
                    <Text style={styles.rideMetaDot}>·</Text>
                    <Text style={styles.rideMetaText}>
                      {formatDuration(item.elapsedTimeSec)}
                    </Text>
                    <Text style={styles.rideMetaDot}>·</Text>
                    <Text style={styles.rideMetaText}>
                      {formatSpeedKmh(item.avgSpeedMps)}
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textFaint}
                />
              </Pressable>
            ))}
          </View>
        ) : ridesQuery.isLoading ? (
          <EmptyState
            icon="time-outline"
            title="正在加载骑行记录..."
            description="稍等片刻"
          />
        ) : ridesQuery.isError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="无法加载云端记录"
            description="请检查网络或 API 服务。"
            actionLabel="重试"
            onAction={() => void ridesQuery.refetch()}
          />
        ) : (
          <EmptyState
            icon="bicycle-outline"
            title="还没有骑行记录"
            description="完成第一段骑行后，记录会出现在这里。"
            actionLabel="去骑行"
            onAction={() => router.push("/(tabs)/record")}
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  header: {
    gap: 2,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 2,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "900",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 13,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  summaryValue: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  summaryLabel: {
    color: colors.textMuted,
    fontSize: 11,
  },
  divider: {
    width: 1,
    height: 34,
    backgroundColor: colors.border,
  },
  syncCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderColor: "rgba(45, 212, 191, 0.25)",
    backgroundColor: colors.primarySoft,
  },
  syncIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(45, 212, 191, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  syncText: {
    flex: 1,
    gap: 1,
  },
  syncTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  syncSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
  },
  errorCard: {
    padding: spacing.md,
    borderColor: "rgba(251, 146, 60, 0.35)",
    backgroundColor: colors.accentSoft,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  errorText: {
    flex: 1,
    color: colors.accent,
    fontSize: 12,
    lineHeight: 18,
  },
  list: {
    gap: spacing.md,
  },
  rideCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.75,
  },
  rideIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  rideText: {
    flex: 1,
    gap: 3,
  },
  rideTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  rideTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    flexShrink: 1,
  },
  pendingBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.accentSoft,
  },
  pendingText: {
    color: colors.accent,
    fontSize: 9,
    fontWeight: "800",
  },
  rideDate: {
    color: colors.textMuted,
    fontSize: 11,
  },
  rideMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
  },
  rideMetaText: {
    color: colors.textFaint,
    fontSize: 11,
    fontVariant: ["tabular-nums"],
  },
  rideMetaDot: {
    color: colors.textFaint,
    fontSize: 11,
  },
});
