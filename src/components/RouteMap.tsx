import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../design-system/tokens";
import type { Leg } from "../domain/models";
import { GUAYAQUIL_BASE, normalizeGuayaquilCoords } from "./routeMapShared";
import { buildRouteRadarLeafletHtml } from "./leafletHtml";
import { buildRouteMapboxHtml } from "./mapboxRouteHtml";
import { MAPBOX_ACCESS_TOKEN, USE_MAPBOX } from "../config/mapbox";
import { mapColors } from "./routeMapShared";

export {
  GUAYAQUIL_BASE,
  OSM_TILE_URLS,
  normalizeGuayaquilCoords,
} from "./routeMapShared";

export interface RouteMapProps {
  height?: number;
  origin: { latitude: number; longitude: number };
  destination: Pick<Leg, "latitude" | "longitude" | "addressFull">;
  facility?: { latitude: number; longitude: number; name?: string };
  driverInfo?: {
    name?: string;
    vehicle?: string;
    plate?: string;
    status?: string;
  } | null;
  isSearching?: boolean;
  driverBearing?: number | null;
  routeCoordinates?: Array<{ latitude: number; longitude: number }>;
}

export default function RouteMap({
  origin,
  destination,
  facility,
  driverInfo,
  isSearching = false,
  driverBearing = null,
  routeCoordinates,
  height = theme.layout.map,
}: RouteMapProps) {
  const webViewRef = useRef<WebView>(null);

  const normalized = normalizeGuayaquilCoords(origin, destination);
  const driverLabel = isSearching
    ? "Buscando..."
    : driverInfo?.plate
      ? driverInfo.plate
      : "En camino";

  const initialHtml = useMemo(
    () =>
      USE_MAPBOX
        ? buildRouteMapboxHtml({
            accessToken: MAPBOX_ACCESS_TOKEN,
            origin: normalized.origin,
            destination: {
              ...normalized.destination,
              addressFull: destination.addressFull,
            },
            facility,
            routeCoordinates,
            isSearching,
            driverLabel,
            driverBearing,
          })
        : buildRouteRadarLeafletHtml({
            origin: normalized.origin,
            destination: {
              ...normalized.destination,
              addressFull: destination.addressFull,
            },
            facility,
            routeCoordinates,
            isSearching,
            driverLabel,
          }),
    // Only build initial HTML once on mount; live updates use injectJavaScript.
    [],
  );

  useEffect(() => {
    const bearingArg =
      typeof driverBearing === "number" && Number.isFinite(driverBearing)
        ? Math.round(driverBearing)
        : "null";
    webViewRef.current?.injectJavaScript(
      `window.updateDriverPosition && window.updateDriverPosition(${normalized.origin.latitude}, ${normalized.origin.longitude}, ${isSearching}, ${JSON.stringify(driverLabel)}, ${bearingArg}); true;`,
    );
  }, [
    normalized.origin.latitude,
    normalized.origin.longitude,
    isSearching,
    driverLabel,
    driverBearing,
  ]);

  useEffect(() => {
    const coords =
      routeCoordinates && routeCoordinates.length >= 2
        ? routeCoordinates
        : [normalized.origin, normalized.destination];
    const latLngPairs = coords.map((c) => [c.latitude, c.longitude]);
    webViewRef.current?.injectJavaScript(
      `window.updateRoutePolyline && window.updateRoutePolyline(${JSON.stringify(latLngPairs)}); true;`,
    );
  }, [
    routeCoordinates,
    normalized.origin.latitude,
    normalized.origin.longitude,
    normalized.destination.latitude,
    normalized.destination.longitude,
  ]);

  return (
    <View
      style={[
        styles.container,
        {
          height,
          borderColor: theme.colors.border,
          backgroundColor: mapColors.lightBg,
        },
      ]}
      accessibilityLabel="Mapa de ruta del chofer en Guayaquil"
    >
      <WebView
        ref={webViewRef}
        originWhitelist={["*"]}
        source={{ html: initialHtml, baseUrl: "https://laundrycleanfresh.app" }}
        style={StyleSheet.absoluteFill}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        onLoadEnd={() => {
          webViewRef.current?.injectJavaScript(
            `window.updateDriverPosition && window.updateDriverPosition(${normalized.origin.latitude}, ${normalized.origin.longitude}, ${isSearching}, ${JSON.stringify(driverLabel)}); true;`,
          );
          if (routeCoordinates && routeCoordinates.length >= 2) {
            const pairs = routeCoordinates.map((c) => [
              c.latitude,
              c.longitude,
            ]);
            webViewRef.current?.injectJavaScript(
              `window.updateRoutePolyline && window.updateRoutePolyline(${JSON.stringify(pairs)}); true;`,
            );
          }
        }}
      />

      <View style={styles.topOverlay} pointerEvents="box-none">
        <View style={[styles.cityBadge, styles.overlayLight]}>
          <Ionicons
            name="compass-outline"
            size={14}
            color={theme.colors.primary}
          />
          <Text style={[styles.cityBadgeText, { color: mapColors.lightText }]}>
            Guayaquil · {GUAYAQUIL_BASE.latitude.toFixed(4)},{" "}
            {GUAYAQUIL_BASE.longitude.toFixed(4)}
          </Text>
        </View>
      </View>

      <View style={[styles.attribution, styles.overlayLight]}>
        <Text style={[styles.attributionText, { color: mapColors.lightMuted }]}>
          {USE_MAPBOX ? "Mapbox" : "Leaflet · OpenStreetMap"}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  topOverlay: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  overlayLight: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderColor: "rgba(10, 31, 68, 0.12)",
  },
  cityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  cityBadgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
  },
  attribution: {
    position: "absolute",
    bottom: 8,
    right: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  attributionText: {
    fontSize: 9,
    lineHeight: 12,
    fontWeight: "600",
  },
});
