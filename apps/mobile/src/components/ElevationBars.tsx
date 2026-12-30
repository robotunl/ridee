import { StyleSheet, Text, View } from "react-native";
import type { ElevationPoint } from "@ridee/shared";
import { colors, spacing } from "@/theme";

/**
 * A dependency-free elevation chart. It buckets the profile into 24 bars so a
 * several-hundred-point SRTM profile does not spawn hundreds of native views.
 */
export function ElevationBars({
  profile,
}: {
  profile: readonly ElevationPoint[];
}) {
  if (profile.length < 2) return null;

  const bucketCount = Math.min(24, profile.length);
  const elevations = profile.map((point) => point.elevationM);
  const min = Math.min(...elevations);
  const max = Math.max(...elevations);
  const span = Math.max(1, max - min);

  const buckets = Array.from({ length: bucketCount }, (_, index) => {
    const start = Math.floor((index * profile.length) / bucketCount);
    const end = Math.max(
      start + 1,
      Math.floor(((index + 1) * profile.length) / bucketCount),
    );
    const slice = profile.slice(start, end);
    const total = slice.reduce((sum, point) => sum + point.elevationM, 0);
    return total / slice.length;
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>海拔剖面</Text>
        <Text style={styles.range}>
          {Math.round(min)}m – {Math.round(max)}m
        </Text>
      </View>
      <View style={styles.chart}>
        {buckets.map((elevation, index) => {
          const ratio = (elevation - min) / span;
          return (
            <View
              key={index}
              style={[
                styles.bar,
                {
                  height: 5 + ratio * 58,
                  opacity: 0.55 + ratio * 0.45,
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  range: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  chart: {
    height: 70,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
  },
  bar: {
    flex: 1,
    minHeight: 4,
    backgroundColor: colors.primary,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
});
