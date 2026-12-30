import { useRouter } from "expo-router";
import { ErrorView } from "@/components/Feedback";

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <ErrorView
      title="页面不存在"
      message="这个页面可能已经被移动或删除。"
      onRetry={() => router.replace("/(tabs)")}
      retryLabel="回到首页"
    />
  );
}
