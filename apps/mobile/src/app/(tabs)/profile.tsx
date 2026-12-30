import { useMemo } from "react";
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
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  RIDE_TYPE_META,
  ROUTE_LENGTH_META,
  SCENERY_META,
  TERRAIN_META,
} from "@ridee/shared";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { formatDateTime, initials } from "@/lib/format";
import { useAmap } from "@/providers/AmapProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useRecorder } from "@/providers/RecorderProvider";
import { colors, radius, spacing } from "@/theme";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, preferences, hasCompletedOnboarding, logout } = useAuth();
  const { ready: amapReady, error: amapError } = useAmap();
  const { activeRide, pending, isSyncing, syncPending } = useRecorder();
  const isWebPreview = Platform.OS === "web";

  const myPending = useMemo(
    () => pending.filter((ride) => ride.userId === user?.id),
    [pending, user?.id],
  );

  const preferenceItems = useMemo(() => {
    if (!preferences) return [];
    const items: { label: string; value: string }[] = [];
    if (preferences.rideType) {
      items.push({
        label: "骑行类型",
        value: RIDE_TYPE_META[preferences.rideType].label,
      });
    }
    if (preferences.routeLength) {
      items.push({
        label: "距离偏好",
        value: ROUTE_LENGTH_META[preferences.routeLength].label,
      });
    }
    if (preferences.terrainPreference) {
      items.push({
        label: "路况偏好",
        value: TERRAIN_META[preferences.terrainPreference].label,
      });
    }
    if (preferences.sceneryPreference) {
      items.push({
        label: "风景偏好",
        value: SCENERY_META[preferences.sceneryPreference].label,
      });
    }
    return items;
  }, [preferences]);

  const handleLogout = () => {
    if (activeRide) {
      Alert.alert(
        "正在骑行",
        "请先暂停或结束当前骑行，再退出登录。",
      );
      return;
    }
    Alert.alert(
      "退出登录",
      "本机未同步的骑行记录会保留，下次登录后可以继续同步。",
      [
        { text: "取消", style: "cancel" },
        {
          text: "退出登录",
          style: "destructive",
          onPress: () => {
            void (async () => {
              await logout();
              router.replace("/(auth)/login");
            })();
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>我的</Text>

        <LinearGradient
          colors={["#0F766E", "#0B1728"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {initials(user?.displayName ?? "R")}
            </Text>
          </View>
          <View style={styles.heroText}>
            <Text style={styles.name}>{user?.displayName ?? "骑友"}</Text>
            <Text style={styles.email}>{user?.email ?? ""}</Text>
            {user ? (
              <Text style={styles.memberSince}>
                加入于 {formatDateTime(user.createdAt)}
              </Text>
            ) : null}
          </View>
        </LinearGradient>

        <View>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>骑行偏好</Text>
            {hasCompletedOnboarding ? (
              <Pressable
                onPress={() => router.push("/onboarding")}
                hitSlop={8}
              >
                <Text style={styles.link}>修改</Text>
              </Pressable>
            ) : null}
          </View>
          <Card style={styles.card}>
            {preferenceItems.length > 0 ? (
              <View style={styles.prefGrid}>
                {preferenceItems.map((item) => (
                  <View key={item.label} style={styles.prefItem}>
                    <Text style={styles.prefLabel}>{item.label}</Text>
                    <Text style={styles.prefValue}>{item.value}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>还没有设置骑行偏好。</Text>
            )}
            <Button
              title={preferenceItems.length > 0 ? "调整偏好" : "设置偏好"}
              icon="options-outline"
              variant="secondary"
              size="sm"
              onPress={() => router.push("/onboarding")}
              style={styles.cardButton}
            />
          </Card>
        </View>

        <View>
          <Text style={styles.sectionTitle}>地图与定位</Text>
          <Card style={styles.card}>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusIcon,
                  amapReady ? styles.statusIconReady : styles.statusIconOff,
                ]}
              >
                <Ionicons
                  name={amapReady ? "checkmark" : "map-outline"}
                  size={18}
                  color={amapReady ? colors.onPrimary : colors.accent}
                />
              </View>
              <View style={styles.statusText}>
                <Text style={styles.statusTitle}>
                  {isWebPreview
                    ? "Web 预览模式"
                    : amapReady
                      ? "高德地图与定位已启用"
                      : "尚未启用地图与定位"}
                </Text>
                <Text style={styles.statusSubtitle}>
                  {isWebPreview
                    ? "地图为轨迹示意图，定位使用浏览器 Geolocation；原生构建使用高德地图。"
                    : amapReady
                      ? "路线地图、定位和导航功能可用"
                      : (amapError ?? "启用后才能记录 GPS 轨迹和使用路线导航")}
                </Text>
              </View>
              {!amapReady ? (
                <Button
                  title="启用"
                  size="sm"
                  onPress={() => router.push("/consent")}
                />
              ) : null}
            </View>
          </Card>
        </View>

        {myPending.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>待同步记录</Text>
            <Card style={styles.card}>
              <View style={styles.statusRow}>
                <View style={[styles.statusIcon, styles.statusIconSync]}>
                  <Ionicons
                    name="cloud-upload-outline"
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.statusText}>
                  <Text style={styles.statusTitle}>
                    {myPending.length} 条记录保存在本机
                  </Text>
                  <Text style={styles.statusSubtitle}>
                    联网后会自动同步，也可以手动重试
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
              </View>
            </Card>
          </View>
        ) : null}

        <View>
          <Text style={styles.sectionTitle}>账号</Text>
          <Card style={styles.card}>
            <View style={styles.infoRow}>
              <Ionicons
                name="mail-outline"
                size={18}
                color={colors.textMuted}
              />
              <Text style={styles.infoText}>{user?.email ?? "--"}</Text>
            </View>
            <View style={[styles.infoRow, styles.infoRowBorder]}>
              <Ionicons
                name="phone-portrait-outline"
                size={18}
                color={colors.textMuted}
              />
              <Text style={styles.infoText}>
                Ridee {Constants.expoConfig?.version ?? "0.2.0"} · MVP
              </Text>
            </View>
            <Button
              title="退出登录"
              icon="log-out-outline"
              variant="danger"
              onPress={handleLogout}
              style={styles.logoutButton}
              fullWidth
            />
          </Card>
        </View>
        <Text style={styles.attribution}>
          路线数据 © OpenStreetMap contributors（ODbL）· 海拔：SRTM · 地图与导航：高德地图（Web 预览除外）
        </Text>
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
  pageTitle: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "900",
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: colors.onPrimary,
    fontSize: 28,
    fontWeight: "900",
  },
  heroText: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
  },
  email: {
    color: "#C5DDDA",
    fontSize: 13,
  },
  memberSince: {
    color: "#9CC7C0",
    fontSize: 11,
    marginTop: spacing.xs,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: spacing.md,
  },
  link: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  card: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  prefGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  prefItem: {
    width: "47%",
    padding: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    gap: 2,
  },
  prefLabel: {
    color: colors.textMuted,
    fontSize: 11,
  },
  prefValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  cardButton: {
    alignSelf: "flex-start",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  statusIconReady: {
    backgroundColor: colors.primary,
  },
  statusIconOff: {
    backgroundColor: colors.accentSoft,
  },
  statusIconSync: {
    backgroundColor: colors.primarySoft,
  },
  statusText: {
    flex: 1,
    gap: 2,
  },
  statusTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  statusSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  infoRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  infoText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  logoutButton: {
    marginTop: spacing.sm,
  },
  attribution: {
    color: colors.textFaint,
    fontSize: 10,
    lineHeight: 15,
    textAlign: "center",
    paddingHorizontal: spacing.lg,
  },
});
