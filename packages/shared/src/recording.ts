import { haversineDistanceMeters, isValidLatLng, roundTo } from "./geo";

export interface TrackSample {
  lat: number;
  lng: number;
  /** Unix epoch milliseconds. */
  recordedAt: number;
  altitudeM?: number | null;
  accuracyM?: number | null;
  speedMps?: number | null;
  /** Samples in the same segment are connected; pause/resume starts a new one. */
  segment?: number;
}

export interface RideStats {
  distanceM: number;
  activeTimeSec: number;
  maxSpeedMps: number;
  elevationGainM: number;
  avgSpeedMps: number;
  calories: number;
  sampleCount: number;
}

export const TRACK_LIMITS = {
  maxAccuracyM: 80,
  maxSegmentGapSec: 30,
  maxActiveGapSec: 5,
  maxPlausibleSpeedMps: 35,
  minSegmentMeters: 0.5,
  elevationNoiseM: 3,
  maxSamples: 30_000,
} as const;

type PreparedSample = TrackSample & { segment: number };

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Drop invalid / low-accuracy points and return a chronologically sorted copy.
 * The original array is never mutated.
 */
export function prepareTrack(samples: readonly TrackSample[]): PreparedSample[] {
  const out: PreparedSample[] = [];
  for (const sample of samples) {
    if (!isValidLatLng(sample)) continue;
    if (!isFiniteNumber(sample.recordedAt)) continue;
    if (
      isFiniteNumber(sample.accuracyM) &&
      sample.accuracyM > TRACK_LIMITS.maxAccuracyM
    ) {
      continue;
    }
    out.push({
      ...sample,
      segment:
        isFiniteNumber(sample.segment) && sample.segment >= 0
          ? Math.trunc(sample.segment)
          : 0,
    });
  }
  out.sort((a, b) => a.recordedAt - b.recordedAt || a.segment - b.segment);
  return out;
}

function groupBySegment(samples: PreparedSample[]): PreparedSample[][] {
  const groups = new Map<number, PreparedSample[]>();
  for (const sample of samples) {
    const group = groups.get(sample.segment);
    if (group) {
      group.push(sample);
    } else {
      groups.set(sample.segment, [sample]);
    }
  }
  return [...groups.values()];
}

export function estimateCalories(distanceM: number): number {
  // A deliberately simple, documented estimate: ~30 kcal per km at a moderate
  // cycling effort for an average adult. It is not meant as a medical value.
  return Math.max(0, Math.round((distanceM / 1000) * 30));
}

/**
 * Compute ride statistics from a track. Pause/resume boundaries are represented
 * by `segment`; distance is never connected across segments or long GPS gaps.
 */
export function summarizeTrack(samples: readonly TrackSample[]): RideStats {
  const prepared = prepareTrack(samples);
  let distanceM = 0;
  let activeTimeSec = 0;
  let maxSpeedMps = 0;
  let elevationGainM = 0;
  let sampleCount = 0;

  for (const group of groupBySegment(prepared)) {
    let previous: PreparedSample | null = null;
    for (const sample of group) {
      sampleCount += 1;
      if (!previous) {
        previous = sample;
        continue;
      }

      const dtSec = (sample.recordedAt - previous.recordedAt) / 1000;
      if (dtSec <= 0) continue;
      if (dtSec > TRACK_LIMITS.maxSegmentGapSec) {
        previous = sample;
        continue;
      }

      const segmentMeters = haversineDistanceMeters(previous, sample);
      const plausible =
        segmentMeters >= TRACK_LIMITS.minSegmentMeters &&
        segmentMeters / dtSec <= TRACK_LIMITS.maxPlausibleSpeedMps;

      if (plausible) {
        distanceM += segmentMeters;
        activeTimeSec += Math.min(dtSec, TRACK_LIMITS.maxActiveGapSec);

        if (segmentMeters / dtSec > maxSpeedMps) {
          maxSpeedMps = segmentMeters / dtSec;
        }
        if (
          isFiniteNumber(sample.speedMps) &&
          sample.speedMps >= 0 &&
          sample.speedMps <= TRACK_LIMITS.maxPlausibleSpeedMps
        ) {
          maxSpeedMps = Math.max(maxSpeedMps, sample.speedMps);
        }

        if (
          isFiniteNumber(previous.altitudeM) &&
          isFiniteNumber(sample.altitudeM)
        ) {
          const gain = sample.altitudeM - previous.altitudeM;
          if (gain > TRACK_LIMITS.elevationNoiseM) elevationGainM += gain;
        }
      }

      previous = sample;
    }
  }

  const avgSpeedMps = activeTimeSec > 0 ? distanceM / activeTimeSec : 0;
  return {
    distanceM: roundTo(distanceM, 1),
    activeTimeSec: Math.round(activeTimeSec),
    maxSpeedMps: roundTo(maxSpeedMps, 2),
    elevationGainM: Math.round(elevationGainM),
    avgSpeedMps: roundTo(avgSpeedMps, 2),
    calories: estimateCalories(distanceM),
    sampleCount,
  };
}

/**
 * A single sample may be attached to an existing segment. The caller bumps the
 * segment after pause/resume so the server can reproduce the same statistics.
 */
export function nextSegment(samples: readonly TrackSample[]): number {
  let max = 0;
  for (const sample of samples) {
    if (isFiniteNumber(sample.segment) && sample.segment > max) {
      max = Math.trunc(sample.segment);
    }
  }
  return max + 1;
}

export function polylineFromTrack(
  samples: readonly TrackSample[],
): { lat: number; lng: number }[] {
  return prepareTrack(samples).map((sample) => ({
    lat: sample.lat,
    lng: sample.lng,
  }));
}
