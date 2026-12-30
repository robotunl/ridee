import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "./Button";
import { Card } from "./Card";
import { useAmap } from "@/providers/AmapProvider";
import { colors, spacing } from "@/theme";

export function AmapGate() {
  const router = useRouter();
  const { configured, ready, error } = useAmap();

  if (ready) return null;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.iconCircle}>
          <Ionicons name="map-outline" size={22} color={colors.primary} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>
            {configured ? "启用地图与定位" : "地图组件尚未配置"}
          </Text>
          <Text style={styles.body}>
            {error ??
              "Ridee 使用高德地图显示路线，并在骑行时记录你的 GPS 轨迹。"}
          </Text>
        </View>
      </View>
      {configured ? (
        <Button
          title="同意并启用"
          icon="shield-checkmark-outline"
          size="sm"
          onPress={() => router.push("/consent")}
          style={styles.button}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  body: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  button: {
    alignSelf: "flex-start",
  },
});
