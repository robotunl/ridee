import { useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  DIFFICULTIES,
  DIFFICULTY_META,
  type Difficulty,
} from "@ridee/shared";
import { Chip } from "@/components/Card";
import { EmptyState } from "@/components/Feedback";
import { RouteCard } from "@/components/RouteCard";
import { Screen } from "@/components/Screen";
import { useTRPC } from "@/lib/trpc";
import { colors, radius, spacing } from "@/theme";

export default function RoutesScreen() {
  const router = useRouter();
  const trpc = useTRPC();
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);

  const routesQuery = useQuery({
    ...trpc.routes.list.queryOptions({ limit: 100 }),
    staleTime: 5 * 60_000,
  });

  const allRoutes = routesQuery.data ?? [];

  const filteredRoutes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allRoutes.filter((route) => {
      if (difficulty && route.difficulty !== difficulty) return false;
      if (!query) return true;
      return [route.name, route.description, route.routeType, ...route.tags]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [allRoutes, difficulty, search]);

  const hasFilters = Boolean(search.trim() || difficulty);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={routesQuery.isRefetching}
            onRefresh={() => void routesQuery.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>EXPLORE</Text>
          <Text style={styles.title}>探索路线</Text>
          <Text style={styles.subtitle}>
            {routesQuery.isLoading
              ? "正在加载精选路线..."
              : `北京 · ${allRoutes.length} 条精选骑行路线`}
          </Text>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={colors.textFaint} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="搜索路线、标签..."
            placeholderTextColor={colors.textFaint}
            selectionColor={colors.primary}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable
              onPress={() => setSearch("")}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="清空搜索"
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.textMuted}
              />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filters}>
          <Chip
            label="全部"
            selected={difficulty === null}
            onPress={() => setDifficulty(null)}
          />
          {DIFFICULTIES.map((value) => (
            <Chip
              key={value}
              label={DIFFICULTY_META[value].label}
              selected={difficulty === value}
              onPress={() => setDifficulty(value)}
            />
          ))}
        </View>

        <View style={styles.resultRow}>
          <Text style={styles.resultText}>
            {routesQuery.isLoading
              ? "加载中"
              : `找到 ${filteredRoutes.length} 条路线`}
          </Text>
          {hasFilters ? (
            <Pressable
              onPress={() => {
                setSearch("");
                setDifficulty(null);
              }}
              hitSlop={8}
            >
              <Text style={styles.clearText}>清除筛选</Text>
            </Pressable>
          ) : null}
        </View>

        {routesQuery.isError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="路线加载失败"
            description="请检查网络或 API 服务是否正在运行。"
            actionLabel="重试"
            onAction={() => void routesQuery.refetch()}
          />
        ) : routesQuery.isLoading ? (
          <EmptyState
            icon="map-outline"
            title="正在加载路线..."
            description="稍等片刻"
          />
        ) : filteredRoutes.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="没有找到匹配的路线"
            description="换个关键词或清除筛选条件试试。"
            actionLabel="清除筛选"
            onAction={() => {
              setSearch("");
              setDifficulty(null);
            }}
          />
        ) : (
          <View style={styles.list}>
            {filteredRoutes.map((route) => (
              <RouteCard
                key={route.id}
                route={route}
                onPress={() =>
                  router.push({
                    pathname: "/route/[id]",
                    params: { id: String(route.id) },
                  })
                }
              />
            ))}
          </View>
        )}

        <Text style={styles.attribution}>
          路线与海拔数据：© OpenStreetMap contributors（ODbL）· SRTM · 地图：高德地图（Web 预览为示意图）
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  header: {
    gap: 2,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 2,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "900",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 13,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: spacing.sm,
  },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resultText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  clearText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  list: {
    gap: spacing.md,
  },
  attribution: {
    color: colors.textFaint,
    fontSize: 10,
    lineHeight: 15,
    textAlign: "center",
    paddingTop: spacing.sm,
  },
});
