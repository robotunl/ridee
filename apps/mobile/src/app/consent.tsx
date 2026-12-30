import { useEffect, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { RequireAuth } from "@/components/RequireAuth";
import { Screen, ScreenHeader } from "@/components/Screen";
import { ensureLocationPermission } from "@/lib/amap";
import { useAmap } from "@/providers/AmapProvider";
import { colors, radius, spacing } from "@/theme";

const PRIVACY_URL = "https://lbs.amap.com/pages/privacy/";

const DATA_USES = [
  {
    icon: "map-outline" as const,
    title: "地图与路线",
    description: "展示高德地图底图、路线轨迹和途经点。",
  },
  {
    icon: "locate-outline" as const,
    title: "当前位置",
    description: "获取当前位置，按距离和偏好推荐附近路线。",
  },
  {
    icon: "bicycle-outline" as const,
    title: "骑行记录",
    description: "骑行时记录位置、速度、海拔，并保存为你的骑行历史。",
  },
  {
    icon: "cloud-upload-outline" as const,
    title: "同步与备份",
    description: "记录先保存在本机，再同步到你的 Ridee 账号。",
  },
];

function ConsentContent() {
  const router = useRouter();
  const { configured, ready, initializing, error, requestConsent } = useAmap();
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      await ensureLocationPermission();
      if (active) router.replace("/(tabs)");
    })();
    return () => {
      active = false;
    };
  }, [ready, router]);

  const handleNotNow = () => {
    router.replace("/(tabs)");
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <ScreenHeader title="地图与隐私" showBack={false} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={30}
              color={colors.primary}
            />
          </View>
          <Text style={styles.title}>启用地图与定位</Text>
          <Text style={styles.subtitle}>
            Ridee 使用高德地图原生 SDK 提供地图、定位和路线导航。请先阅读下面的说明，再决定是否启用。
          </Text>
        </View>

        <Card style={styles.card}>
          {DATA_USES.map((item, index) => (
            <View
              key={item.title}
              style={[styles.useRow, index > 0 && styles.useRowBorder]}
            >
              <View style={styles.useIcon}>
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </View>
              <View style={styles.useText}>
                <Text style={styles.useTitle}>{item.title}</Text>
                <Text style={styles.useDescription}>{item.description}</Text>
              </View>
            </View>
          ))}
        </Card>

        <Card style={styles.policyCard}>
          <Text style={styles.policyTitle}>关于高德地图</Text>
          <Text style={styles.policyText}>
            高德地图 SDK 会按照其隐私政策处理设备信息与位置信息。启用后，你也可以在系统设置中随时关闭定位权限。
          </Text>
          <Pressable
            onPress={() => void Linking.openURL(PRIVACY_URL)}
            accessibilityRole="link"
            style={styles.policyLink}
          >
            <Text style={styles.linkText}>查看高德地图隐私政策</Text>
            <Ionicons
              name="open-outline"
              size={14}
              color={colors.primary}
            />
          </Pressable>
        </Card>

        {error ? (
          <Card style={styles.errorCard}>
            <View style={styles.errorRow}>
              <Ionicons
                name="warning-outline"
                size={18}
                color={colors.accent}
              />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </Card>
        ) : null}

        <Pressable
          onPress={() => setAgreed((value) => !value)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          style={styles.agreeRow}
        >
          <Ionicons
            name={agreed ? "checkbox" : "square-outline"}
            size={22}
            color={agreed ? colors.primary : colors.textMuted}
          />
          <Text style={styles.agreeText}>
            我已阅读并同意高德地图隐私政策，并同意 Ridee 使用定位与地图能力。
          </Text>
        </Pressable>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={initializing ? "正在启用..." : "同意并启用"}
          onPress={requestConsent}
          loading={initializing}
          disabled={!agreed || !configured || initializing}
          size="lg"
          style={styles.footerButton}
        />
        <Button
          title="暂不启用"
          variant="ghost"
          onPress={handleNotNow}
          style={styles.footerButton}
        />
      </View>
    </Screen>
  );
}

export default function ConsentScreen() {
  return (
    <RequireAuth requireOnboarding={false}>
      <ConsentContent />
    </RequireAuth>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  hero: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  heroIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  card: {
    paddingHorizontal: spacing.lg,
  },
  useRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  useRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  useIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  useText: {
    flex: 1,
    gap: 2,
  },
  useTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  useDescription: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  policyCard: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  policyTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  policyText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 19,
  },
  policyLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    alignSelf: "flex-start",
    paddingTop: spacing.xs,
  },
  linkText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  errorCard: {
    padding: spacing.lg,
    borderColor: "rgba(251, 146, 60, 0.35)",
    backgroundColor: colors.accentSoft,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  errorText: {
    flex: 1,
    color: colors.accent,
    fontSize: 12,
    lineHeight: 18,
  },
  agreeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  agreeText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  footerButton: {
    width: "100%",
  },
});
