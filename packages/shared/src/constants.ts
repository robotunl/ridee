export const RIDE_TYPES = ["leisure", "training", "scenic", "urban"] as const;
export type RideType = (typeof RIDE_TYPES)[number];

export const ROUTE_LENGTHS = ["short", "medium", "long"] as const;
export type RouteLength = (typeof ROUTE_LENGTHS)[number];

export const TERRAIN_PREFERENCES = ["flat", "hilly", "mixed"] as const;
export type TerrainPreference = (typeof TERRAIN_PREFERENCES)[number];

export const SCENERY_PREFERENCES = ["urban", "nature", "cultural"] as const;
export type SceneryPreference = (typeof SCENERY_PREFERENCES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const RIDE_MODES = ["free", "route"] as const;
export type RideMode = (typeof RIDE_MODES)[number];

export const RIDE_STATUSES = ["completed", "ongoing", "paused"] as const;
export type RideStatus = (typeof RIDE_STATUSES)[number];

/** Routes use the same four activity types as the onboarding preference. */
export const ROUTE_TYPES = RIDE_TYPES;
export type RouteType = RideType;

export const RIDE_TYPE_META: Record<
  RideType,
  { label: string; icon: string; description: string }
> = {
  leisure: { label: "休闲骑", icon: "🚴", description: "轻松骑行，享受风景" },
  training: { label: "训练骑", icon: "⚡", description: "提升体能，挑战自我" },
  scenic: { label: "风景骑", icon: "🌄", description: "探索美景，拍照打卡" },
  urban: { label: "城市探索", icon: "🏙️", description: "穿梭城市，发现宝藏" },
};

export const ROUTE_LENGTH_META: Record<
  RouteLength,
  { label: string; range: string; minM: number; maxM: number | null }
> = {
  short: { label: "短距离", range: "5-10km", minM: 0, maxM: 10_000 },
  medium: { label: "中距离", range: "10-30km", minM: 10_000, maxM: 30_000 },
  long: { label: "长距离", range: "30km+", minM: 30_000, maxM: null },
};

export const TERRAIN_META: Record<
  TerrainPreference,
  { label: string; icon: string; description: string }
> = {
  flat: { label: "平坦道路", icon: "➖", description: "轻松无压力" },
  mixed: { label: "混合地形", icon: "〰️", description: "略有起伏" },
  hilly: { label: "有挑战性", icon: "📈", description: "爬坡挑战" },
};

export const SCENERY_META: Record<
  SceneryPreference,
  { label: string; icon: string; description: string }
> = {
  urban: { label: "城市景观", icon: "🏢", description: "现代都市风光" },
  nature: { label: "自然风光", icon: "🌳", description: "绿树成荫" },
  cultural: { label: "人文景点", icon: "🏛️", description: "历史与文化" },
};

export const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; color: string }
> = {
  easy: { label: "简单", color: "#22c55e" },
  medium: { label: "中等", color: "#f59e0b" },
  hard: { label: "困难", color: "#ef4444" },
};

export const RIDE_MODE_LABELS: Record<RideMode, string> = {
  free: "自由骑行",
  route: "路线骑行",
};
