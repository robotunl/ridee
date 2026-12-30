import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { getErrorMessage } from "@/lib/errors";
import { useAuth } from "@/providers/AuthProvider";
import { colors, radius, spacing } from "@/theme";

const DEMO_EMAIL = "demo@ridee.app";
const DEMO_PASSWORD = "ridee1234";

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (nextEmail: string, nextPassword: string) => {
    if (busy) return;
    if (!nextEmail.trim() || !nextPassword) {
      setError("请输入邮箱和密码");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await login({ email: nextEmail, password: nextPassword });
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    void submit(DEMO_EMAIL, DEMO_PASSWORD);
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <LinearGradient
            colors={["#0F766E", "#0B1728"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.logo}>
              <Ionicons name="bicycle" size={34} color={colors.onPrimary} />
            </View>
            <Text style={styles.brand}>Ridee</Text>
            <Text style={styles.tagline}>发现路线，记录每一次骑行</Text>
          </LinearGradient>

          <Card style={styles.formCard}>
            <Text style={styles.title}>欢迎回来</Text>
            <Text style={styles.subtitle}>登录后同步你的路线偏好和骑行记录</Text>

            <View style={styles.form}>
              <TextField
                label="邮箱"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                leftIcon="mail-outline"
              />
              <TextField
                label="密码"
                value={password}
                onChangeText={setPassword}
                placeholder="至少 8 位"
                secureTextEntry
                leftIcon="lock-closed-outline"
                returnKeyType="done"
                onSubmitEditing={() => void submit(email, password)}
              />
              {error ? (
                <View style={styles.errorBox}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={16}
                    color={colors.danger}
                  />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}
              <Button
                title={busy ? "登录中..." : "登录"}
                onPress={() => void submit(email, password)}
                loading={busy}
                disabled={busy}
                size="lg"
                fullWidth
              />
            </View>

            <Pressable
              onPress={() => router.push("/(auth)/register")}
              accessibilityRole="button"
              style={styles.switchRow}
            >
              <Text style={styles.switchText}>
                还没有账号？<Text style={styles.link}>注册</Text>
              </Text>
            </Pressable>
          </Card>

          <Pressable
            onPress={handleDemo}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.demo,
              pressed && styles.demoPressed,
            ]}
          >
            <View style={styles.demoIcon}>
              <Ionicons name="flash-outline" size={18} color={colors.accent} />
            </View>
            <View style={styles.demoText}>
              <Text style={styles.demoTitle}>使用演示账号</Text>
              <Text style={styles.demoSubtitle}>
                {DEMO_EMAIL} / {DEMO_PASSWORD}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textFaint}
            />
          </Pressable>

          <Text style={styles.footnote}>
            演示账号由后端 seed 脚本创建；本地开发请先运行 npm run db:setup。
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  hero: {
    borderRadius: radius.xl,
    padding: spacing.xxl,
    gap: spacing.sm,
    overflow: "hidden",
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  brand: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 1,
  },
  tagline: {
    color: "#C8E6E1",
    fontSize: 14,
  },
  formCard: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  form: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  switchRow: {
    alignItems: "center",
    paddingTop: spacing.sm,
  },
  switchText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  link: {
    color: colors.primary,
    fontWeight: "800",
  },
  demo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  demoPressed: {
    opacity: 0.75,
  },
  demoIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  demoText: {
    flex: 1,
    gap: 2,
  },
  demoTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  demoSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
  },
  footnote: {
    color: colors.textFaint,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    paddingHorizontal: spacing.md,
  },
});
