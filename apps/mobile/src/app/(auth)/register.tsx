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
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen, ScreenHeader } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { getErrorMessage } from "@/lib/errors";
import { useAuth } from "@/providers/AuthProvider";
import { colors, radius, spacing } from "@/theme";

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    if (!displayName.trim()) {
      setError("请输入昵称");
      return;
    }
    if (!email.includes("@")) {
      setError("请输入有效的邮箱");
      return;
    }
    if (password.length < 8) {
      setError("密码至少需要 8 位");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await register({ displayName: displayName.trim(), email, password });
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <ScreenHeader title="创建账号" showBack />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.card}>
            <Text style={styles.title}>加入 Ridee</Text>
            <Text style={styles.subtitle}>
              保存你的骑行偏好，开始探索北京及更多城市的路线。
            </Text>

            <View style={styles.form}>
              <TextField
                label="昵称"
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="怎么称呼你？"
                autoCapitalize="words"
                leftIcon="person-outline"
              />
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
                onSubmitEditing={() => void submit()}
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
                title={busy ? "创建中..." : "创建账号"}
                onPress={() => void submit()}
                loading={busy}
                disabled={busy}
                size="lg"
                fullWidth
              />
            </View>

            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              style={styles.switchRow}
            >
              <Text style={styles.switchText}>
                已有账号？<Text style={styles.link}>返回登录</Text>
              </Text>
            </Pressable>
          </Card>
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
    paddingBottom: spacing.xxxl,
  },
  card: {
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
});
