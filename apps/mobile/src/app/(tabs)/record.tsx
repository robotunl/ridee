import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  formatClock,
  formatDistanceMeters,
  formatDuration,
  haversineDistanceMeters,
  type RideStats,
} from "@ridee/shared";
import { AmapGate } from "@/components/AmapGate";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { SectionHeading } from "@/components/Feedback";
import { Metric } from "@/components/Metric";
import { Screen } from "@/components/Screen";
import { getErrorMessage } from "@/lib/errors";
import { openRouteNavigation } from "@/lib/amap";
import { formatDateTime } from "@/lib/format";
import { useTRPC } from "@/lib/trpc";
import { useAmap } from "@/providers/AmapProvider";
import { useRecorder } from "@/providers/RecorderProvider";
import type { ActiveRide } from "@/lib/rideTypes";
import { colors, radius, spacing } from "@/theme";

function currentSpeedMps(ride: ActiveRide | null): number {
  if (!ride || ride.samples.length === 0) return 0;
  const last = ride.samples[ride.samples.length - 1];
  if (last.speedMps != null) return last.speedMps;
  const previous = ride.samples[ride.samples.length - 2];
  if (!previous || previous.segment !== last.segment) return 0;
  const dt = (last.recordedAt - previous.recordedAt) / 1000;
  if (dt <= 0 || dt > 10) return 0;
  const distance = haversineDistanceMeters(previous, last);
  return distance / dt;
}

function StatGrid({ stats, elapsedTimeSec }: { stats: RideStats; elapsedTimeSec: number }) {
  return (
    <View style={styles.metricsGrid}>
      <Card style={styles.metricCard}>
        <Metric
          label="用时"
          value={formatClock(elapsedTimeSec)}
          icon="time-outline"
        />
      </Card>
      <Card style={styles.metricCard}>
        <Metric
          label="距离"
          value={(stats.distanceM / 1000).toFixed(2)}
          unit="km"
          icon="map-outline"
        />
      </Card>
      <Card style={styles.metricCard}>
        <Metric
          label="平均速度"
          value={(stats.avgSpeedMps * 3.6).toFixed(1)}
          unit="km/h"
          icon="speedometer-outline"
        />
      </Card>
      <Card style={styles.metricCard}>
        <Metric
          label="累计爬升"
          value={`${Math.round(stats.elevationGainM)}`}
          unit="m"
          icon="trending-up-outline"
        />
      </Card>
    </View>
  );
}

export default function RecordScreen() {
  const router = useRouter();
  const trpc = useTRPC();
  const { ready: amapReady } = useAmap();
  const {
    activeRide,
    stats,
    elapsedTimeSec,
    pending,
    lastCompleted,
    lastCompletedStatus,
    isSyncing,
    isStarting,
    startRide,
    pauseRide,
    resumeRide,
    stopRide,
    discardRide,
    syncPending,
  } = useRecorder();

  const [resuming, setResuming] = useState(false);
  const [navigating, setNavigating] = useState(false);

  const routeQuery = useQuery({
    ...trpc.routes.get.queryOptions({ id: activeRide?.routeId ?? 0 }),
    enabled: Boolean(activeRide?.routeId),
    staleTime: 5 * 60_000,
  });

  const myPending = useMemo(
    () => pending.filter((ride) => ride.userId === lastCompleted?.userId),
    [lastCompleted?.userId, pending],
  );

  const speed = currentSpeedMps(activeRide);
  const kph = speed * 3.6;
  const isRecording = activeRide?.status === "recording";

  const handleStartFree = async () => {
    try {
      await startRide({ mode: "free" });
    } catch (cause) {
      Alert.alert("无法开始骑行", getErrorMessage(cause));
    }
  };

  const handleResume = async () => {
    if (resuming) return;
    setResuming(true);
    try {
      await resumeRide();
    } catch (cause) {
      Alert.alert("无法继续骑行", getErrorMessage(cause));
    } finally {
      setResuming(false);
    }
  };

  const handleStop = () => {
    Alert.alert("结束骑行", "结束后会保存本次骑行记录。", [
      { text: "继续骑行", style: "cancel" },
      {
        text: "结束并保存",
        style: "destructive",
        onPress: () => {
          stopRide();
        },
      },
    ]);
  };

  const handleDiscard = () => {
    Alert.alert("丢弃这次骑行", "未保存的轨迹会被删除，且无法恢复。", [
      { text: "保留", style: "cancel" },
      {
        text: "丢弃",
        style: "destructive",
        onPress: () => discardRide(),
      },
    ]);
  };

  const handleNavigate = async () => {
    if (!amapReady) {
      router.push("/consent");
      return;
    }
    const route = routeQuery.data;
    if (!route) {
      Alert.alert("路线加载中", "请稍后再试");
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

  if (activeRide) {
    return (
      <Screen>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.activeHeader}>
            <View style={styles.headerText}>
              <Text style={styles.eyebrow}>
                {isRecording ? "RECORDING" : "PAUSED"}
              </Text>
              <Text style={styles.title}>
                {isRecording ? "骑行中" : "已暂停"}
              </Text>
              <Text style={styles.subtitle}>
                {activeRide.routeName ?? "自由骑行"}
              </Text>
            </View>
            <View
              style={[
                styles.statusPill,
                isRecording ? styles.statusRecording : styles.statusPaused,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  isRecording
                    ? styles.statusDotRecording
                    : styles.statusDotPaused,
                ]}
              />
              <Text style={styles.statusText}>
                {isRecording ? "记录中" : "已暂停"}
              </Text>
            </View>
          </View>

          {activeRide.recovered ? (
            <Card style={styles.recoveryCard}>
              <View style={styles.recoveryRow}>
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={colors.accent}
                />
                <Text style={styles.recoveryText}>
                  检测到上次未结束的骑行，已暂停。继续记录或结束保存。
                </Text>
              </View>
              <Pressable onPress={handleDiscard} hitSlop={8}>
                <Text style={styles.discardText}>丢弃这次骑行</Text>
              </Pressable>
            </Card>
          ) : null}

          <LinearGradient
            colors={["#0F766E", "#0B1728"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.speedCard}
          >
            <Text style={styles.speedLabel}>当前速度</Text>
            <View style={styles.speedRow}>
              <Text style={styles.speedValue}>
                {isRecording ? kph.toFixed(1) : "0.0"}
              </Text>
              <Text style={styles.speedUnit}>km/h</Text>
            </View>
          </LinearGradient>

          <StatGrid stats={stats} elapsedTimeSec={elapsedTimeSec} />

          <View style={styles.metricsStrip}>
            <Metric
              label="最高速度"
              value={(stats.maxSpeedMps * 3.6).toFixed(1)}
              unit="km/h"
              icon="flash-outline"
            />
            <Metric
              label="消耗"
              value={`${stats.calories}`}
              unit="kcal"
              icon="flame-outline"
            />
            <Metric
              label="轨迹点"
              value={`${stats.sampleCount}`}
              icon="location-outline"
            />
          </View>

          {Platform.OS !== "web" && activeRide.mode === "route" && activeRide.routeId ? (
            <Button
              title="打开高德导航"
              icon="navigate-outline"
              variant="secondary"
              onPress={() => void handleNavigate()}
              loading={navigating}
            />
          ) : null}

          <Text style={styles.hint}>
            记录会先保存在本机；结束后自动同步到你的账号。骑行时请保持定位权限开启。
          </Text>
        </ScrollView>

        <View style={styles.controls}>
          {isRecording ? (
            <Button
              title="暂停"
              icon="pause"
              variant="secondary"
              onPress={pauseRide}
              style={styles.controlButton}
            />
          ) : (
            <Button
              title="继续"
              icon="play"
              onPress={() => void handleResume()}
              loading={resuming}
              style={styles.controlButton}
            />
          )}
          <Button
            title="结束"
            icon="stop"
            variant="danger"
            onPress={handleStop}
            style={styles.controlButton}
          />
        </View>
      </Screen>
    );
  }

  if (lastCompleted) {
    return (
      <Screen>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.activeHeader}>
            <View style={styles.headerText}>
              <Text style={styles.eyebrow}>FINISHED</Text>
              <Text style={styles.title}>骑行完成</Text>
              <Text style={styles.subtitle}>
                {lastCompleted.routeName ?? "自由骑行"} ·{" "}
                {formatDateTime(lastCompleted.startedAt)}
              </Text>
            </View>
            <View style={styles.doneIcon}>
              <Ionicons name="checkmark" size={24} color={colors.onPrimary} />
            </View>
          </View>

          <StatGrid
            stats={lastCompleted.stats}
            elapsedTimeSec={lastCompleted.elapsedTimeSec}
          />

          <SyncStatusCard
            status={lastCompletedStatus}
            pendingCount={myPending.length}
            isSyncing={isSyncing}
            onSync={() => void syncPending()}
          />

          <Card style={styles.summaryNote}>
            <View style={styles.summaryRow}>
              <Ionicons
                name="bicycle-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.summaryText}>
                本次骑行共 {formatDistanceMeters(lastCompleted.stats.distanceM)}，用时{" "}
                {formatDuration(lastCompleted.elapsedTimeSec)}，消耗约{" "}
                {lastCompleted.stats.calories} 千卡。
              </Text>
            </View>
          </Card>

          <View style={styles.doneActions}>
            <Button
              title="查看记录"
              icon="stats-chart-outline"
              variant="secondary"
              onPress={() => router.push("/(tabs)/rides")}
              style={styles.doneButton}
            />
            <Button
              title="再骑一次"
              icon="bicycle"
              onPress={() => void handleStartFree()}
              loading={isStarting}
              style={styles.doneButton}
            />
          </View>
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>RIDE</Text>
          <Text style={styles.title}>准备出发</Text>
          <Text style={styles.subtitle}>
            开始一段骑行，Ridee 会记录速度、距离、海拔和轨迹。
          </Text>
        </View>

        {!amapReady ? <AmapGate /> : null}

        <Card style={styles.readyCard}>
          <View style={styles.readyIcon}>
            <Ionicons name="bicycle" size={34} color={colors.primary} />
          </View>
          <Text style={styles.readyTitle}>准备好了吗？</Text>
          <Text style={styles.readyText}>
            骑行记录先保存在本机，结束后自动同步。没有信号时也不会丢失。
          </Text>
          {amapReady ? (
            <Button
              title="开始自由骑行"
              icon="play"
              size="lg"
              onPress={() => void handleStartFree()}
              loading={isStarting}
              fullWidth
              style={styles.startButton}
            />
          ) : null}
          <Button
            title="从路线开始"
            icon="map-outline"
            variant="ghost"
            onPress={() => router.push("/(tabs)/routes")}
            fullWidth
          />
        </Card>

        <View>
          <SectionHeading title="骑行小贴士" />
          <Card style={styles.tips}>
            {[
              "出发前检查轮胎、刹车和车灯。",
              "佩戴头盔，遵守交通规则。",
              "长距离骑行记得带水和补给。",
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
        </View>
      </ScrollView>
    </Screen>
  );
}

function SyncStatusCard({
  status,
  pendingCount,
  isSyncing,
  onSync,
}: {
  status: "synced" | "pending" | "syncing" | null;
  pendingCount: number;
  isSyncing: boolean;
  onSync: () => void;
}) {
  const synced = status === "synced";
  return (
    <Card style={styles.syncCard}>
      <View style={styles.syncRow}>
        {synced ? (
          <Ionicons
            name="cloud-done-outline"
            size={20}
            color={colors.success}
          />
        ) : isSyncing ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <Ionicons
            name="cloud-offline-outline"
            size={20}
            color={colors.accent}
          />
        )}
        <View style={styles.syncText}>
          <Text style={styles.syncTitle}>
            {synced
              ? "已同步到云端"
              : isSyncing
                ? "正在同步..."
                : "已保存在本机，待同步"}
          </Text>
          <Text style={styles.syncSubtitle}>
            {pendingCount > 0
              ? `本机共有 ${pendingCount} 条记录待上传`
              : "骑行记录已安全保存"}
          </Text>
        </View>
        {!synced ? (
          <Button
            title="重试"
            variant="ghost"
            size="sm"
            icon="refresh-outline"
            onPress={onSync}
            disabled={isSyncing}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  activeHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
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
    lineHeight: 19,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  statusRecording: {
    backgroundColor: colors.primarySoft,
    borderColor: "rgba(45, 212, 191, 0.35)",
  },
  statusPaused: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusDotRecording: {
    backgroundColor: colors.primary,
  },
  statusDotPaused: {
    backgroundColor: colors.textFaint,
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
  },
  recoveryCard: {
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.accentSoft,
    borderColor: "rgba(251, 146, 60, 0.35)",
  },
  recoveryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  recoveryText: {
    flex: 1,
    color: colors.accent,
    fontSize: 12,
    lineHeight: 18,
  },
  discardText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: "700",
    alignSelf: "flex-end",
  },
  speedCard: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.xs,
    overflow: "hidden",
  },
  speedLabel: {
    color: "#A7F3EA",
    fontSize: 12,
    fontWeight: "700",
  },
  speedRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: spacing.sm,
  },
  speedValue: {
    color: colors.text,
    fontSize: 64,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
    letterSpacing: -2,
  },
  speedUnit: {
    color: "#C5DDDA",
    fontSize: 16,
    fontWeight: "700",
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
  metricsStrip: {
    flexDirection: "row",
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: {
    color: colors.textFaint,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
  },
  controls: {
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  controlButton: {
    flex: 1,
  },
  doneIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  syncCard: {
    padding: spacing.lg,
  },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  syncText: {
    flex: 1,
    gap: 2,
  },
  syncTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  syncSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
  },
  summaryNote: {
    padding: spacing.lg,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  summaryText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  doneActions: {
    flexDirection: "row",
    gap: spacing.md,
  },
  doneButton: {
    flex: 1,
  },
  readyCard: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
  },
  readyIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  readyTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
  },
  readyText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
  startButton: {
    marginTop: spacing.sm,
  },
  tips: {
    padding: spacing.lg,
    gap: spacing.md,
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
});
