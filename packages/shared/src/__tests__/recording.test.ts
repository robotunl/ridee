import { describe, expect, it } from "vitest";
import {
  nextSegment,
  prepareTrack,
  summarizeTrack,
  type TrackSample,
} from "../recording";

function lineSamples(options: {
  count: number;
  startAt?: number;
  segment?: number;
  stepLat?: number;
  altitudeStep?: number;
}): TrackSample[] {
  const {
    count,
    startAt = 1_700_000_000_000,
    segment = 0,
    stepLat = 0.0001,
    altitudeStep = 0,
  } = options;
  return Array.from({ length: count }, (_, i) => ({
    lat: 39.9 + i * stepLat,
    lng: 116.4,
    recordedAt: startAt + i * 1000,
    segment,
    altitudeM: 50 + i * altitudeStep,
    accuracyM: 5,
    speedMps: 11.1,
  }));
}

describe("prepareTrack", () => {
  it("sorts by time and drops low-accuracy points", () => {
    const samples: TrackSample[] = [
      { lat: 39.91, lng: 116.4, recordedAt: 3_000, segment: 0 },
      { lat: 39.9, lng: 116.4, recordedAt: 1_000, segment: 0 },
      {
        lat: 39.9005,
        lng: 116.4,
        recordedAt: 2_000,
        segment: 0,
        accuracyM: 200,
      },
    ];
    const prepared = prepareTrack(samples);
    expect(prepared).toHaveLength(2);
    expect(prepared.map((s) => s.recordedAt)).toEqual([1_000, 3_000]);
  });
});

describe("summarizeTrack", () => {
  it("computes distance, speed, climb, calories and moving time", () => {
    const samples = lineSamples({ count: 6, stepLat: 0.0001, altitudeStep: 10 });
    const stats = summarizeTrack(samples);
    expect(stats.distanceM).toBeGreaterThan(50);
    expect(stats.distanceM).toBeLessThan(60);
    expect(stats.activeTimeSec).toBe(5);
    expect(stats.maxSpeedMps).toBeGreaterThan(10);
    expect(stats.maxSpeedMps).toBeLessThan(12);
    expect(stats.elevationGainM).toBe(50);
    expect(stats.calories).toBe(2);
    expect(stats.sampleCount).toBe(6);
  });

  it("does not connect distance across pause segments", () => {
    const first = lineSamples({ count: 3, segment: 0 });
    const second = lineSamples({
      count: 3,
      startAt: first[2].recordedAt + 60_000,
      segment: 1,
      stepLat: 0.001,
    });
    const joined = summarizeTrack([...first, ...second]);
    const separate = summarizeTrack(first).distanceM + summarizeTrack(second).distanceM;
    expect(joined.distanceM).toBeCloseTo(separate, 5);
  });

  it("ignores implausible GPS jumps and long gaps", () => {
    const samples: TrackSample[] = [
      { lat: 39.9, lng: 116.4, recordedAt: 1_000, segment: 0 },
      { lat: 40.9, lng: 116.4, recordedAt: 2_000, segment: 0 },
      { lat: 39.91, lng: 116.4, recordedAt: 200_000, segment: 0 },
    ];
    const stats = summarizeTrack(samples);
    expect(stats.distanceM).toBe(0);
    expect(stats.activeTimeSec).toBe(0);
  });

  it("does not count stationary time as active time", () => {
    const samples: TrackSample[] = Array.from({ length: 5 }, (_, i) => ({
      lat: 39.9,
      lng: 116.4,
      recordedAt: 1_000 + i * 1000,
      segment: 0,
      accuracyM: 5,
    }));
    const stats = summarizeTrack(samples);
    expect(stats.distanceM).toBe(0);
    expect(stats.activeTimeSec).toBe(0);
  });

  it("returns zeroes for an empty track", () => {
    expect(summarizeTrack([])).toEqual({
      distanceM: 0,
      activeTimeSec: 0,
      maxSpeedMps: 0,
      elevationGainM: 0,
      avgSpeedMps: 0,
      calories: 0,
      sampleCount: 0,
    });
  });

  it("assigns the next segment number", () => {
    expect(nextSegment([{ lat: 1, lng: 1, recordedAt: 1, segment: 2 }])).toBe(3);
    expect(nextSegment([])).toBe(1);
  });
});
