import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BottomTabBarProps } from "expo-router/tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecorder } from "@/providers/RecorderProvider";
import { colors, radius, spacing } from "@/theme";

const TAB_META: Record<
  string,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  index: { label: "首页", icon: "home-outline", activeIcon: "home" },
  routes: { label: "路线", icon: "map-outline", activeIcon: "map" },
  record: { label: "骑行", icon: "bicycle-outline", activeIcon: "bicycle" },
  rides: { label: "记录", icon: "stats-chart-outline", activeIcon: "stats-chart" },
  profile: { label: "我的", icon: "person-outline", activeIcon: "person" },
};

export function RideeTabBar({
  state,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { activeRide } = useRecorder();

  return (
    <View
      style={[
        styles.container,
        {
          height: 68 + Math.max(insets.bottom, spacing.sm),
          paddingBottom: Math.max(insets.bottom, spacing.sm),
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const meta = TAB_META[route.name] ?? {
          label: route.name,
          icon: "ellipse-outline" as const,
          activeIcon: "ellipse" as const,
        };
        const focused = state.index === index;
        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        if (route.name === "record") {
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: focused }}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <View
                style={[
                  styles.recordButton,
                  focused && styles.recordButtonFocused,
                ]}
              >
                <Ionicons
                  name={focused ? meta.activeIcon : meta.icon}
                  size={25}
                  color={focused ? colors.onPrimary : colors.primary}
                />
              </View>
              {activeRide ? <View style={styles.recordingDot} /> : null}
            </Pressable>
          );
        }

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={meta.label}
            accessibilityState={{ selected: focused }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <Ionicons
              name={focused ? meta.activeIcon : meta.icon}
              size={22}
              color={focused ? colors.primary : colors.textFaint}
            />
            <Text style={[styles.label, focused && styles.labelFocused]}>
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  item: {
    flex: 1,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    color: colors.textFaint,
    fontSize: 10,
    fontWeight: "600",
  },
  labelFocused: {
    color: colors.primary,
    fontWeight: "800",
  },
  recordButton: {
    width: 46,
    height: 46,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  recordButtonFocused: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  recordingDot: {
    position: "absolute",
    top: 6,
    right: "28%",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: colors.surface,
  },
});
