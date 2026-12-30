import type { ReactNode } from "react";
import { Redirect } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { LoadingView } from "./Feedback";

export function RequireAuth({
  children,
  requireOnboarding = true,
}: {
  children: ReactNode;
  requireOnboarding?: boolean;
}) {
  const { user, isLoading, hasCompletedOnboarding } = useAuth();

  if (isLoading) return <LoadingView />;
  if (!user) return <Redirect href="/(auth)/login" />;
  if (requireOnboarding && !hasCompletedOnboarding) {
    return <Redirect href="/onboarding" />;
  }
  return <>{children}</>;
}
