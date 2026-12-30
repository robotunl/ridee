import { Redirect, Stack } from "expo-router";
import { LoadingView } from "@/components/Feedback";
import { useAuth } from "@/providers/AuthProvider";
import { colors } from "@/theme";

export default function AuthLayout() {
  const { user, hasCompletedOnboarding, isLoading } = useAuth();

  if (isLoading) return <LoadingView />;
  if (user) {
    return (
      <Redirect href={hasCompletedOnboarding ? "/(tabs)" : "/onboarding"} />
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
