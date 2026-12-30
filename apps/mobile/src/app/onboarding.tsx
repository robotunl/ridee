import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  RIDE_TYPES,
  RIDE_TYPE_META,
  ROUTE_LENGTHS,
  ROUTE_LENGTH_META,
  SCENERY_META,
  SCENERY_PREFERENCES,
  TERRAIN_META,
  TERRAIN_PREFERENCES,
  type PreferencesSaveInput,
} from "@ridee/shared";
import { Button } from "@/components/Button";
import { RequireAuth } from "@/components/RequireAuth";
import { Screen } from "@/components/Screen";
import { getErrorMessage } from "@/lib/errors";
import { useTRPC } from "@/lib/trpc";
import { useAmap } from "@/providers/AmapProvider";
import { useAuth } from "@/providers/AuthProvider";
import { colors, radius, spacing } from "@/theme";

type PreferenceKey = keyof PreferencesSaveInput;
type PreferenceDraft = Partial<PreferencesSaveInput>;

interface StepOption {
  value: string;
  label: string;
  description?: string;
  emoji: string;
}

interface StepDefinition {
  key: PreferenceKey;
  title: string;
  subtitle: string;
  columns: 1 | 2;
  options: StepOption[];
}

const ROUTE_LENGTH_EMOJI: Record<string, string> = {
  short: "📍",
  medium: "🛣️",
  long: "🗺️",
};

function buildSteps(): StepDefinition[] {
  return [
    {
      key: "rideType",
      title: "你喜欢怎么骑？",
      subtitle: "选择你最常进行的骑行类型",
      columns: 2,
      options: RIDE_TYPES.map((value) => ({
        value,
        label: RIDE_TYPE_META[value].label,
        description: RIDE_TYPE_META[value].description,
        emoji: RIDE_TYPE_META[value].icon,
      })),
    },
    {
      key: "routeLength",
      title: "你通常骑多远？",
      subtitle: "推荐算法会优先匹配你习惯的距离",
      columns: 1,
      options: ROUTE_LENGTHS.map((value) => ({
        value,
        label: ROUTE_LENGTH_META[value].label,
        description: ROUTE_LENGTH_META[value].range,
        emoji: ROUTE_LENGTH_EMOJI[value] ?? "🚴",
      })),
    },
    {
      key: "terrainPreference",
      title: "你偏好什么路况？",
      subtitle: "平坦、混合或爬坡，会影响推荐排序",
      columns: 1,
      options: TERRAIN_PREFERENCES.map((value) => ({
        value,
        label: TERRAIN_META[value].label,
        description: TERRAIN_META[value].description,
        emoji: TERRAIN_META[value].icon,
      })),
    },
    {
      key: "sceneryPreference",
      title: "你喜欢什么风景？",
      subtitle: "最后一步，选一个最想看到的画面",
      columns: 1,
      options: SCENERY_PREFERENCES.map((value) => ({
        value,
        label: SCENERY_META[value].label,
        description: SCENERY_META[value].description,
        emoji: SCENERY_META[value].icon,
      })),
    },
  ];
}

function OnboardingContent() {
  const router = useRouter();
  const { preferences, hasCompletedOnboarding, updatePreferences } = useAuth();
  const { ready: amapReady } = useAmap();
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const steps = useMemo(buildSteps, []);
  const isEditing = hasCompletedOnboarding;
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<PreferenceDraft>({
    rideType: preferences?.rideType ?? undefined,
    routeLength: preferences?.routeLength ?? undefined,
    terrainPreference: preferences?.terrainPreference ?? undefined,
    sceneryPreference: preferences?.sceneryPreference ?? undefined,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = steps[step];
  const selected = draft[current.key];

  const choose = (value: string) => {
    setDraft((previous) => ({ ...previous, [current.key]: value }) as PreferenceDraft);
    setError(null);
  };

  const handleBack = () => {
    if (step > 0) {
      setStep((value) => value - 1);
      setError(null);
    } else if (isEditing) {
      router.back();
    }
  };

  const save = async () => {
    if (saving) return;
    if (
      !draft.rideType ||
      !draft.routeLength ||
      !draft.terrainPreference ||
      !draft.sceneryPreference
    ) {
      setError("请完成所有偏好选择");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updatePreferences(draft as PreferencesSaveInput);
      void queryClient.invalidateQueries(trpc.routes.recommend.queryFilter());
      if (isEditing) {
        router.back();
      } else if (amapReady) {
        router.replace("/(tabs)");
      } else {
        router.replace("/consent");
      }
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    if (!selected) {
      setError("请选择一个选项");
      return;
    }
    if (step < steps.length - 1) {
      setStep((value) => value + 1);
      setError(null);
    } else {
      void save();
    }
  };

  const canGoBack = step > 0 || isEditing;

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        {canGoBack ? (
          <Pressable
            onPress={handleBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="返回"
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
        ) : (
          <View style={styles.back} />
        )}
        <Text style={styles.topTitle}>{isEditing ? "修改偏好" : "骑行偏好"}</Text>
        <Text style={styles.stepCount}>
          {step + 1}/{steps.length}
        </Text>
      </View>

      <View style={styles.progress}>
        {steps.map((item, index) => (
          <View
            key={item.key}
            style={[
              styles.progressSegment,
              index <= step && styles.progressActive,
            ]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.subtitle}>{current.subtitle}</Text>

        <View
          style={[
            styles.options,
            current.columns === 2 && styles.optionsTwoColumns,
          ]}
        >
          {current.options.map((option) => {
            const active = selected === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => choose(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.option,
                  current.columns === 2 && styles.optionHalf,
                  active && styles.optionActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.emoji}>{option.emoji}</Text>
                <View style={styles.optionText}>
                  <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                    {option.label}
                  </Text>
                  {option.description ? (
                    <Text style={styles.optionDescription}>{option.description}</Text>
                  ) : null}
                </View>
                {active ? (
                  <View style={styles.check}>
                    <Ionicons
                      name="checkmark"
                      size={14}
                      color={colors.onPrimary}
                    />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {error ? (
          <View style={styles.errorRow}>
            <Ionicons
              name="alert-circle-outline"
              size={16}
              color={colors.danger}
            />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 ? (
          <Button
            title="上一步"
            variant="secondary"
            onPress={handleBack}
            disabled={saving}
            style={styles.footerButton}
          />
        ) : null}
        <Button
          title={
            step === steps.length - 1
              ? saving
                ? "保存中..."
                : "完成"
              : "下一步"
          }
          onPress={handleNext}
          loading={saving && step === steps.length - 1}
          disabled={saving}
          style={styles.footerButton}
        />
      </View>
    </Screen>
  );
}

export default function OnboardingScreen() {
  return (
    <RequireAuth requireOnboarding={false}>
      <OnboardingContent />
    </RequireAuth>
  );
}

const styles = StyleSheet.create({
  topBar: {
    height: 52,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  back: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.65,
  },
  topTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  stepCount: {
    width: 40,
    textAlign: "right",
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  progress: {
    flexDirection: "row",
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.surfaceAlt,
  },
  progressActive: {
    backgroundColor: colors.primary,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "900",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  options: {
    gap: spacing.md,
  },
  optionsTwoColumns: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  option: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionHalf: {
    width: "48%",
  },
  optionActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  emoji: {
    fontSize: 26,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  optionLabelActive: {
    color: colors.primary,
  },
  optionDescription: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  check: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
  },
  footer: {
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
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
