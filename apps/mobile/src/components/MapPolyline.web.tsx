import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { LatLng } from "@ridee/shared";
import { colors, radius, spacing } from "@/theme";

interface MapMarker {
  lat: number;
  lng: number;
  title?: string;
}

export function MapPolyline({
  segments,
  markers = [],
  height = 240,
  strokeColor = colors.primary,
}: {
  segments: readonly LatLng[][];
  markers?: readonly MapMarker[];
  focusPoint?: LatLng;
  height?: number;
  strokeColor?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    let frame = 0;

    const draw = () => {
      const width = parent.clientWidth;
      if (width <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const context = canvas.getContext("2d");
      if (!context) return;
      context.scale(dpr, dpr);
      context.clearRect(0, 0, width, height);

      // Subtle map-like background and grid.
      context.fillStyle = colors.surface;
      context.fillRect(0, 0, width, height);
      context.strokeStyle = "rgba(148, 163, 184, 0.10)";
      context.lineWidth = 1;
      for (let x = 0; x < width; x += 36) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, height);
        context.stroke();
      }
      for (let y = 0; y < height; y += 36) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(width, y);
        context.stroke();
      }

      const allPoints = segments.flat();
      if (allPoints.length === 0) return;

      const minLat = Math.min(...allPoints.map((point) => point.lat));
      const maxLat = Math.max(...allPoints.map((point) => point.lat));
      const minLng = Math.min(...allPoints.map((point) => point.lng));
      const maxLng = Math.max(...allPoints.map((point) => point.lng));
      const latSpan = Math.max(0.0001, maxLat - minLat);
      const lngSpan = Math.max(0.0001, maxLng - minLng);
      const padding = 26;

      const project = (point: LatLng) => ({
        x:
          padding +
          ((point.lng - minLng) / lngSpan) * Math.max(1, width - padding * 2),
        y:
          height -
          padding -
          ((point.lat - minLat) / latSpan) * Math.max(1, height - padding * 2),
      });

      for (const segment of segments) {
        if (segment.length < 2) continue;
        context.beginPath();
        segment.forEach((point, index) => {
          const projected = project(point);
          if (index === 0) context.moveTo(projected.x, projected.y);
          else context.lineTo(projected.x, projected.y);
        });
        context.strokeStyle = strokeColor;
        context.lineWidth = 4;
        context.lineJoin = "round";
        context.lineCap = "round";
        context.stroke();
      }

      for (const marker of markers) {
        const projected = project(marker);
        context.beginPath();
        context.arc(projected.x, projected.y, 5, 0, Math.PI * 2);
        context.fillStyle = colors.accent;
        context.fill();
        context.strokeStyle = colors.background;
        context.lineWidth = 2;
        context.stroke();
      }
    };

    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(draw);
    };

    schedule();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(schedule);
      observer.observe(parent);
    } else {
      window.addEventListener("resize", schedule);
    }

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [height, markers, segments, strokeColor]);

  return (
    <View style={[styles.container, { height }]}>
      <canvas ref={canvasRef} style={canvasStyle} />
      <View style={styles.badge} pointerEvents="none">
        <Text style={styles.badgeText}>
          Web 预览 · 原生 App 使用高德地图
        </Text>
      </View>
    </View>
  );
}

const canvasStyle = {
  display: "block",
} as const;

const styles = StyleSheet.create({
  container: {
    width: "100%",
    overflow: "hidden",
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  badge: {
    position: "absolute",
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: "rgba(8, 14, 26, 0.82)",
  },
  badgeText: {
    color: colors.textMuted,
    fontSize: 10,
  },
});
