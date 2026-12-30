import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  DIFFICULTY_META,
  formatDistanceMeters,
  formatDuration,
  RIDE_TYPE_META,
  toMatchPercent,
  type RecommendedRouteDTO,
  type RouteSummaryDTO,
} from "@ridee/shared";
import { colors, radius, spacing } from "@/theme";

type CardRoute = RouteSummaryDTO &
  Partial<Pick<RecommendedRouteDTO, "distanceToStartM" | "matchScore">>;

export function RouteCard({
  route,
  onPress,
}: {
  route: CardRoute;
  onPress: () => void;
}) {
  const difficulty = DIFFICULTY_META[route.difficulty];
  const typeMeta = RIDE_TYPE_META[route.routeType];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${route.name}，${formatDistanceMeters(route.distanceM)}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.emoji}>{typeMeta.icon}</Text>
          <View style={styles.titleText}>
            <Text style={styles.name} numberOfLines={1}>
              {route.name}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {typeMeta.label}
            </Text>
          </View>
        </View>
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

      <Text style={styles.description} numberOfLines={2}>
        {route.description}
      </Text>

      <View style={styles.metaRow}>
        <Meta icon="map-outline" text={formatDistanceMeters(route.distanceM)} />
        <Meta
          icon="time-outline"
          text={formatDuration(route.estimatedDurationMin * 60)}
        />
        <Meta
          icon="trending-up-outline"
          text={`${Math.round(route.elevationGainM)}m`}
        />
        <Meta icon="star" text={route.sceneryRating.toFixed(1)} />
      </View>

      {route.distanceToStartM !== undefined ? (
        <View style={styles.distanceRow}>
          <Ionicons name="navigate-outline" size={13} color={colors.primary} />
          <Text style={styles.distanceText}>
            距起点 {formatDistanceMeters(route.distanceToStartM)}
          </Text>
          {route.matchScore !== undefined ? (
            <Text style={styles.matchText}>
              匹配度 {toMatchPercent(route.matchScore)}%
            </Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function Meta({
  icon,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={13} color={colors.textFaint} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.8,
    borderColor: colors.borderStrong,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  titleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  emoji: {
    fontSize: 22,
  },
  titleText: {
    flex: 1,
  },
  name: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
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
    fontSize: 13,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  distanceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  distanceText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "600",
  },
  matchText: {
    color: colors.textFaint,
    fontSize: 11,
    marginLeft: "auto",
  },
});
