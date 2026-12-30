import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "@/theme";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const variantStyles: Record<
  Variant,
  { background: string; foreground: string; border?: string }
> = {
  primary: {
    background: colors.primary,
    foreground: colors.onPrimary,
  },
  secondary: {
    background: colors.surfaceAlt,
    foreground: colors.text,
    border: colors.borderStrong,
  },
  ghost: {
    background: "transparent",
    foreground: colors.primary,
  },
  danger: {
    background: colors.danger,
    foreground: "#2B0707",
  },
  outline: {
    background: "transparent",
    foreground: colors.primary,
    border: colors.primary,
  },
};

const sizeStyles: Record<Size, { height: number; paddingHorizontal: number }> = {
  sm: { height: 38, paddingHorizontal: spacing.md },
  md: { height: 48, paddingHorizontal: spacing.lg },
  lg: { height: 56, paddingHorizontal: spacing.xl },
};

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  iconRight,
  fullWidth = false,
  style,
  textStyle,
  accessibilityLabel,
}: ButtonProps) {
  const palette = variantStyles[variant];
  const dimensions = sizeStyles[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={isDisabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.base,
        {
          height: dimensions.height,
          paddingHorizontal: dimensions.paddingHorizontal,
          backgroundColor: palette.background,
          borderColor: palette.border ?? "transparent",
          borderWidth: palette.border ? 1 : 0,
          opacity: isDisabled ? 0.5 : pressed ? 0.78 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.foreground} size="small" />
      ) : icon ? (
        <Ionicons name={icon} size={size === "sm" ? 16 : 19} color={palette.foreground} />
      ) : null}
      <Text style={[styles.text, { color: palette.foreground }, textStyle]} numberOfLines={1}>
        {title}
      </Text>
      {iconRight}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  fullWidth: {
    width: "100%",
  },
  text: {
    fontSize: 15,
    fontWeight: "800",
  },
});
