import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from "expo-keep-awake";
import type { Coordinates } from "expo-gaode-map-navigation";
import {
  summarizeTrack,
  type RideMode,
  type RideStats,
  type TrackSample,
} from "@ridee/shared";
import { useTRPC } from "@/lib/trpc";
import {
  clearActiveRide,
  loadActiveRide,
  loadPendingRides,
  saveActiveRide,
  savePendingRides,
} from "@/lib/localStore";
import type { ActiveRide, LocalRide } from "@/lib/rideTypes";
import {
  configureRideTracking,
  ensureBackgroundLocationPermission,
  ensureLocationPermission,
  startLocationUpdates,
  stopLocationUpdates,
  type LocationSubscription,
} from "@/lib/amap";
import { useAuth } from "./AuthProvider";
import { useAmap } from "./AmapProvider";

const KEEP_AWAKE_TAG = "ridee-recording";
const PERSIST_INTERVAL_MS = 15_000;
const ZERO_STATS = summarizeTrack([]);

export interface StartRideOptions {
  mode?: RideMode;
  routeId?: number | null;
  routeName?: string | null;
}

type LastCompletedStatus = "synced" | "pending" | "syncing" | null;

interface RecorderContextValue {
  activeRide: ActiveRide | null;
  stats: RideStats;
  elapsedTimeSec: number;
  pending: LocalRide[];
  lastCompleted: LocalRide | null;
  lastCompletedStatus: LastCompletedStatus;
  isSyncing: boolean;
  isStarting: boolean;
  startRide: (options?: StartRideOptions) => Promise<void>;
  pauseRide: () => void;
  resumeRide: () => Promise<void>;
  stopRide: () => void;
  discardRide: () => void;
  syncPending: () => Promise<void>;
}

const RecorderContext = createContext<RecorderContextValue | undefined>(
  undefined,
);

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function computeElapsedSec(ride: ActiveRide, nowMs: number): number {
  const pausedMs =
    ride.accumulatedPauseMs +
    (ride.pausedAtMs != null ? Math.max(0, nowMs - ride.pausedAtMs) : 0);
  return Math.max(0, Math.round((nowMs - ride.startedAtMs - pausedMs) / 1000));
}

export function RecorderProvider({ children }: { children: ReactNode }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { mutateAsync: saveRideAsync } = useMutation(
    trpc.rides.save.mutationOptions(),
  );
  const { user } = useAuth();
  const { ready: amapReady } = useAmap();

  const [activeRide, setActiveRide] = useState<ActiveRide | null>(null);
  const activeRideRef = useRef<ActiveRide | null>(null);
  const [pending, setPending] = useState<LocalRide[]>([]);
  const pendingRef = useRef<LocalRide[]>([]);
  const [lastCompleted, setLastCompleted] = useState<LocalRide | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const subscriptionRef = useRef<LocationSubscription | null>(null);
  const lastPersistRef = useRef(0);
  const syncingRef = useRef(false);

  const commitActiveRide = useCallback((ride: ActiveRide | null) => {
    activeRideRef.current = ride;
    setActiveRide(ride);
  }, []);

  const commitPending = useCallback((rides: LocalRide[]) => {
    pendingRef.current = rides;
    setPending(rides);
    void savePendingRides(rides);
  }, []);

  const persistIfNeeded = useCallback((ride: ActiveRide) => {
    const now = Date.now();
    if (now - lastPersistRef.current >= PERSIST_INTERVAL_MS) {
      lastPersistRef.current = now;
      void saveActiveRide(ride);
    }
  }, []);

  const handleLocation = useCallback(
    (location: Coordinates) => {
      const current = activeRideRef.current;
      if (!current || current.status !== "recording") return;

      const { latitude, longitude } = location;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
      if (Number.isFinite(location.accuracy) && location.accuracy > 80) return;

      const recordedAt =
        Number.isFinite(location.timestamp) && location.timestamp > 0
          ? location.timestamp
          : Date.now();
      const previous = current.samples[current.samples.length - 1];
      if (previous && recordedAt <= previous.recordedAt) return;

      const sample: TrackSample = {
        lat: latitude,
        lng: longitude,
        recordedAt,
        altitudeM: Number.isFinite(location.altitude) ? location.altitude : null,
        accuracyM: Number.isFinite(location.accuracy) ? location.accuracy : null,
        speedMps:
          Number.isFinite(location.speed) && location.speed >= 0
            ? location.speed
            : null,
        segment: current.segment,
      };

      const next: ActiveRide = {
        ...current,
        samples: [...current.samples, sample],
      };
      activeRideRef.current = next;
      setActiveRide(next);
      persistIfNeeded(next);
    },
    [persistIfNeeded],
  );

  // Restore an interrupted session and pending uploads.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [storedActive, storedPending] = await Promise.all([
        loadActiveRide(),
        loadPendingRides(),
      ]);
      if (cancelled) return;

      pendingRef.current = storedPending;
      setPending(storedPending);

      if (storedActive) {
        const lastSample = storedActive.samples[storedActive.samples.length - 1];
        const restored: ActiveRide = {
          ...storedActive,
          status: "paused",
          pausedAtMs:
            storedActive.status === "paused" &&
            storedActive.pausedAtMs != null
              ? storedActive.pausedAtMs
              : (lastSample?.recordedAt ?? storedActive.startedAtMs),
          recovered: true,
        };
        activeRideRef.current = restored;
        setActiveRide(restored);
        lastPersistRef.current = Date.now();
        void saveActiveRide(restored);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the elapsed wall clock ticking only while the recorder is running.
  useEffect(() => {
    if (!activeRide) return;
    if (activeRide.status !== "recording") {
      setNowMs(Date.now());
      return;
    }
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeRide?.status, activeRide?.startedAtMs]);

  // Do not leak an in-memory ride to another account. If the session
  // disappears while recording, pause and persist it first so it can be
  // resumed after the same user signs back in.
  useEffect(() => {
    if (!user) {
      const current = activeRideRef.current;
      if (current && current.status === "recording") {
        stopLocationUpdates(subscriptionRef.current);
        subscriptionRef.current = null;
        const paused: ActiveRide = {
          ...current,
          status: "paused",
          pausedAtMs: Date.now(),
        };
        activeRideRef.current = paused;
        setActiveRide(paused);
        void saveActiveRide(paused);
        void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
      }
      return;
    }

    const current = activeRideRef.current;
    if (current && current.userId !== user.id) {
      stopLocationUpdates(subscriptionRef.current);
      subscriptionRef.current = null;
      activeRideRef.current = null;
      setActiveRide(null);
      void clearActiveRide();
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (lastCompleted && lastCompleted.userId !== user?.id) {
      setLastCompleted(null);
    }
  }, [lastCompleted, user?.id]);

  // Stop native location updates if this provider ever unmounts.
  useEffect(() => {
    return () => {
      if (activeRideRef.current) void saveActiveRide(activeRideRef.current);
      stopLocationUpdates(subscriptionRef.current);
      subscriptionRef.current = null;
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, []);

  const uploadLocalRide = useCallback(
    async (local: LocalRide): Promise<boolean> => {
      if (!user || local.userId !== user.id) return false;
      try {
        await saveRideAsync({
          clientId: local.clientId,
          routeId: local.routeId,
          mode: local.mode,
          startedAt: local.startedAt,
          endedAt: local.endedAt,
          pausedTimeSec: local.pausedTimeSec,
          samples: local.samples,
        });
        commitPending(
          pendingRef.current.filter((ride) => ride.clientId !== local.clientId),
        );
        return true;
      } catch (error) {
        const message = getErrorMessage(error);
        commitPending(
          pendingRef.current.map((ride) =>
            ride.clientId === local.clientId
              ? { ...ride, uploadError: message }
              : ride,
          ),
        );
        return false;
      }
    },
    [commitPending, saveRideAsync, user],
  );

  const syncPending = useCallback(async () => {
    if (syncingRef.current || !user) return;
    const snapshot = pendingRef.current.filter(
      (ride) => ride.userId === user.id,
    );
    if (snapshot.length === 0) return;

    syncingRef.current = true;
    setIsSyncing(true);
    try {
      for (const ride of snapshot) {
        await uploadLocalRide(ride);
      }
      void queryClient.invalidateQueries(trpc.rides.list.queryFilter());
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [queryClient, trpc, uploadLocalRide, user]);

  const startRide = useCallback(
    async (options: StartRideOptions = {}) => {
      if (activeRideRef.current) {
        throw new Error("已有进行中的骑行");
      }
      if (!user) throw new Error("请先登录");
      if (!amapReady) throw new Error("请先启用高德地图与定位");

      setIsStarting(true);
      try {
        const granted = await ensureLocationPermission();
        if (!granted) throw new Error("未授予定位权限");

        const background = await ensureBackgroundLocationPermission();
        configureRideTracking(background);

        const now = Date.now();
        const ride: ActiveRide = {
          userId: user.id,
          clientId: Crypto.randomUUID(),
          routeId: options.routeId ?? null,
          routeName: options.routeName ?? null,
          mode: options.mode ?? "free",
          startedAt: new Date(now).toISOString(),
          startedAtMs: now,
          accumulatedPauseMs: 0,
          pausedAtMs: null,
          samples: [],
          segment: 0,
          status: "recording",
          recovered: false,
        };

        activeRideRef.current = ride;
        setActiveRide(ride);
        setLastCompleted(null);
        setNowMs(now);
        lastPersistRef.current = now;
        void saveActiveRide(ride);

        try {
          subscriptionRef.current = startLocationUpdates(handleLocation);
        } catch {
          activeRideRef.current = null;
          setActiveRide(null);
          void clearActiveRide();
          throw new Error("无法启动定位，请检查系统定位设置");
        }

        void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
      } finally {
        setIsStarting(false);
      }
    },
    [amapReady, handleLocation, user],
  );

  const pauseRide = useCallback(() => {
    const current = activeRideRef.current;
    if (!current || current.status !== "recording") return;

    stopLocationUpdates(subscriptionRef.current);
    subscriptionRef.current = null;

    const now = Date.now();
    const next: ActiveRide = {
      ...current,
      status: "paused",
      pausedAtMs: now,
    };
    activeRideRef.current = next;
    setActiveRide(next);
    setNowMs(now);
    void saveActiveRide(next);
    void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => {},
    );
  }, []);

  const resumeRide = useCallback(async () => {
    const current = activeRideRef.current;
    if (!current || current.status !== "paused") return;
    if (!amapReady) throw new Error("请先启用高德地图与定位");

    const granted = await ensureLocationPermission();
    if (!granted) throw new Error("未授予定位权限");

    const background = await ensureBackgroundLocationPermission();
    configureRideTracking(background);

    const now = Date.now();
    const pauseDelta =
      current.pausedAtMs != null
        ? Math.max(0, now - current.pausedAtMs)
        : 0;
    const next: ActiveRide = {
      ...current,
      status: "recording",
      pausedAtMs: null,
      accumulatedPauseMs: current.accumulatedPauseMs + pauseDelta,
      segment: current.segment + 1,
      recovered: false,
    };

    activeRideRef.current = next;
    setActiveRide(next);
    setNowMs(now);
    lastPersistRef.current = now;
    void saveActiveRide(next);

    try {
      subscriptionRef.current = startLocationUpdates(handleLocation);
    } catch (error) {
      activeRideRef.current = current;
      setActiveRide(current);
      throw error instanceof Error
        ? error
        : new Error("无法恢复定位");
    }

    void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => {},
    );
  }, [amapReady, handleLocation]);

  const stopRide = useCallback(() => {
    const current = activeRideRef.current;
    if (!current) return;

    stopLocationUpdates(subscriptionRef.current);
    subscriptionRef.current = null;

    const now = Date.now();
    const pausedMs =
      current.accumulatedPauseMs +
      (current.pausedAtMs != null
        ? Math.max(0, now - current.pausedAtMs)
        : 0);
    const stats = summarizeTrack(current.samples);
    const elapsedTimeSec = Math.max(
      0,
      Math.round((now - current.startedAtMs - pausedMs) / 1000),
    );

    const local: LocalRide = {
      userId: current.userId,
      clientId: current.clientId,
      routeId: current.routeId,
      routeName: current.routeName,
      mode: current.mode,
      startedAt: current.startedAt,
      endedAt: new Date(now).toISOString(),
      pausedTimeSec: Math.max(0, Math.round(pausedMs / 1000)),
      elapsedTimeSec,
      samples: current.samples,
      stats,
      createdAt: new Date(now).toISOString(),
    };

    activeRideRef.current = null;
    setActiveRide(null);
    void clearActiveRide();

    commitPending([...pendingRef.current, local]);
    setLastCompleted(local);

    void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success,
    ).catch(() => {});

    void syncPending();
  }, [commitPending, syncPending]);

  const discardRide = useCallback(() => {
    const current = activeRideRef.current;
    if (!current) return;
    stopLocationUpdates(subscriptionRef.current);
    subscriptionRef.current = null;
    activeRideRef.current = null;
    setActiveRide(null);
    void clearActiveRide();
    void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
  }, []);

  const stats = useMemo(
    () => (activeRide ? summarizeTrack(activeRide.samples) : ZERO_STATS),
    [activeRide],
  );

  const elapsedTimeSec = useMemo(
    () => (activeRide ? computeElapsedSec(activeRide, nowMs) : 0),
    [activeRide, nowMs],
  );

  const lastCompletedStatus = useMemo<LastCompletedStatus>(() => {
    if (!lastCompleted) return null;
    const stillPending = pending.some(
      (ride) => ride.clientId === lastCompleted.clientId,
    );
    if (!stillPending) return "synced";
    return isSyncing ? "syncing" : "pending";
  }, [isSyncing, lastCompleted, pending]);

  const value = useMemo<RecorderContextValue>(
    () => ({
      activeRide,
      stats,
      elapsedTimeSec,
      pending,
      lastCompleted,
      lastCompletedStatus,
      isSyncing,
      isStarting,
      startRide,
      pauseRide,
      resumeRide,
      stopRide,
      discardRide,
      syncPending,
    }),
    [
      activeRide,
      discardRide,
      elapsedTimeSec,
      isStarting,
      isSyncing,
      lastCompleted,
      lastCompletedStatus,
      pauseRide,
      pending,
      resumeRide,
      startRide,
      stats,
      stopRide,
      syncPending,
    ],
  );

  return (
    <RecorderContext.Provider value={value}>
      {children}
    </RecorderContext.Provider>
  );
}

export function useRecorder(): RecorderContextValue {
  const context = useContext(RecorderContext);
  if (!context) {
    throw new Error("useRecorder must be used inside RecorderProvider");
  }
  return context;
}
