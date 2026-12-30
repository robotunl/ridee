import type {
  RideMode,
  RideStats,
  TrackSample,
} from "@ridee/shared";

export type RecorderStatus = "recording" | "paused";

export interface ActiveRide {
  userId: string;
  clientId: string;
  routeId: number | null;
  routeName: string | null;
  mode: RideMode;
  startedAt: string;
  startedAtMs: number;
  accumulatedPauseMs: number;
  pausedAtMs: number | null;
  samples: TrackSample[];
  segment: number;
  status: RecorderStatus;
  recovered?: boolean;
}

export interface LocalRide {
  userId: string;
  clientId: string;
  routeId: number | null;
  routeName: string | null;
  mode: RideMode;
  startedAt: string;
  endedAt: string;
  pausedTimeSec: number;
  elapsedTimeSec: number;
  samples: TrackSample[];
  stats: RideStats;
  createdAt: string;
  uploadError?: string;
}
