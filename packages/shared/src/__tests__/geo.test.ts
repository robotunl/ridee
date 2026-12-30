import { describe, expect, it } from "vitest";
import {
  formatClock,
  formatDistanceMeters,
  formatDuration,
  gcj02ToWgs84,
  haversineDistanceMeters,
  polylineDistanceMeters,
  wgs84ToGcj02,
} from "../geo";

describe("haversineDistanceMeters", () => {
  it("matches the length of one degree of latitude", () => {
    const d = haversineDistanceMeters(
      { lat: 0, lng: 0 },
      { lat: 1, lng: 0 },
    );
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });

  it("is zero for the same point", () => {
    expect(haversineDistanceMeters({ lat: 39.9, lng: 116.4 }, { lat: 39.9, lng: 116.4 })).toBe(0);
  });

  it("sums a polyline", () => {
    const points = [
      { lat: 39.9, lng: 116.4 },
      { lat: 39.91, lng: 116.4 },
      { lat: 39.92, lng: 116.4 },
    ];
    expect(polylineDistanceMeters(points)).toBeCloseTo(
      haversineDistanceMeters(points[0], points[1]) +
        haversineDistanceMeters(points[1], points[2]),
      1,
    );
  });
});

describe("coordinate conversion", () => {
  const beijing = { lat: 39.9042, lng: 116.4074 };

  it("offsets mainland China coordinates by a realistic amount", () => {
    const gcj = wgs84ToGcj02(beijing);
    const delta = haversineDistanceMeters(beijing, gcj);
    expect(delta).toBeGreaterThan(100);
    expect(delta).toBeLessThan(1000);
  });

  it("returns coordinates outside China unchanged", () => {
    const tokyo = { lat: 35.6762, lng: 139.6503 };
    expect(wgs84ToGcj02(tokyo)).toEqual(tokyo);
  });

  it("round-trips to within a couple of meters", () => {
    const gcj = wgs84ToGcj02(beijing);
    const back = gcj02ToWgs84(gcj);
    expect(haversineDistanceMeters(beijing, back)).toBeLessThan(2);
  });
});

describe("formatters", () => {
  it("formats distance, duration and stopwatch values", () => {
    expect(formatDistanceMeters(850)).toBe("850 米");
    expect(formatDistanceMeters(12_345)).toBe("12.3 公里");
    expect(formatDuration(45)).toBe("45秒");
    expect(formatDuration(600)).toBe("10分钟");
    expect(formatDuration(3_661)).toBe("1小时1分");
    expect(formatClock(3_661)).toBe("01:01:01");
  });
});
