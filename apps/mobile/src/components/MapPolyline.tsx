import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import {
  MapType,
  MapView,
  Marker,
  Polyline,
  type MapViewRef,
} from "expo-gaode-map-navigation";
import type { LatLng } from "@ridee/shared";
import { colors } from "@/theme";

interface MapMarker {
  lat: number;
  lng: number;
  title?: string;
}

export function MapPolyline({
  segments,
  markers = [],
  focusPoint,
  height = 240,
  strokeColor = colors.primary,
}: {
  segments: readonly LatLng[][];
  markers?: readonly MapMarker[];
  focusPoint?: LatLng;
  height?: number;
  strokeColor?: string;
}) {
  const mapRef = useRef<MapViewRef>(null);

  const allPoints = useMemo(() => segments.flat(), [segments]);
  const amapSegments = useMemo(
    () =>
      segments
        .filter((segment) => segment.length > 0)
        .map((segment) =>
          segment.map((point) => ({
            latitude: point.lat,
            longitude: point.lng,
          })),
        ),
    [segments],
  );
  const amapMarkers = useMemo(
    () =>
      markers.map((marker) => ({
        latitude: marker.lat,
        longitude: marker.lng,
        title: marker.title,
      })),
    [markers],
  );

  const center = focusPoint ?? allPoints[0] ?? { lat: 39.9042, lng: 116.4074 };

  useEffect(() => {
    if (allPoints.length < 2) return;
    const timer = setTimeout(() => {
      void mapRef.current
        ?.fitToCoordinates(
          allPoints.map((point) => ({
            latitude: point.lat,
            longitude: point.lng,
          })),
          { duration: 350, paddingFactor: 1.25, maxZoom: 16 },
        )
        .catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [segments, allPoints]);

  return (
    <View style={[styles.container, { height }]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        mapType={MapType.Night}
        initialCameraPosition={{
          target: { latitude: center.lat, longitude: center.lng },
          zoom: 11,
        }}
      >
        {amapSegments.map((points, index) => (
          <Polyline
            key={index}
            points={points}
            strokeColor={strokeColor}
            strokeWidth={5}
            simplificationTolerance={1.5}
          />
        ))}
        {amapMarkers.map((marker, index) => (
          <Marker
            key={index}
            position={{
              latitude: marker.latitude,
              longitude: marker.longitude,
            }}
            title={marker.title}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
  },
  map: {
    flex: 1,
  },
});
