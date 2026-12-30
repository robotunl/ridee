import { Redirect, Tabs } from "expo-router";
import { ErrorView, LoadingView } from "@/components/Feedback";
import { RideeTabBar } from "@/components/TabBar";
import { useAuth } from "@/providers/AuthProvider";
import { colors } from "@/theme";

export default function TabsLayout() {
  const { user, hasCompletedOnboarding, isLoading, error, retry } = useAuth();

  if (isLoading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={retry} />;
  if (!user) return <Redirect href="/(auth)/login" />;
  if (!hasCompletedOnboarding) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      tabBar={(props) => <RideeTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "首页" }} />
      <Tabs.Screen name="routes" options={{ title: "路线" }} />
      <Tabs.Screen name="record" options={{ title: "骑行" }} />
      <Tabs.Screen name="rides" options={{ title: "记录" }} />
      <Tabs.Screen name="profile" options={{ title: "我的" }} />
    </Tabs>
  );
}
