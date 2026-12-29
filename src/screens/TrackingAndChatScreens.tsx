import { isCustomerHandoff } from "../domain/customerHandoffs";
import { useIsFocused } from "@react-navigation/native";
import { BottomSheet } from "../components/overlay/OverlayPortal";
import { ListItem, StatusChip } from "../components/presentation";
import { useReducedMotion } from "../design-system/MotionProvider";
import { contentColors as colors } from "../components/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Page } from "../components/Page";
import { fonts } from "../design-system/tokens";
import { tactile } from "../design-system/interaction";
import {
  Badge,
  Body,
  Button,
  Empty,
  Field,
  Title,
} from "../components/ui";
import RouteMap from "../components/RouteMap";
import { HandoffCodeSheet } from "../components/HandoffCard";
import { ServerHandoffCode } from "../components/ServerHandoffCode";
import { useApp } from "../store/AppProvider";
import { visibleOrders } from "../domain/repository";
import type { OrderStatus } from "../domain/models";
import {
  orderService,
  formatOrderCode,
  isUuid,
  type OrderTrackingDto,
} from "../services/orders/orderService";
import {
  chatRoleLabel,
  chatService,
  type ServerChatMessage,
} from "../services/chat/chatService";
import {
  fetchDrivingRoute,
  formatRouteEta,
  type DrivingRouteResult,
} from "../services/maps/routingService";
import { clientSocketService } from "../services/realtime/clientSocketService";
import {
  evaluateRouteProgress,
  isHeadingReliable,
  OFF_ROUTE_CONFIRM_MS,
  resolveRouteMarkerPlacement,
  type MapRoutePoint,
} from "../utils/routeDeviation";
import {
  handoffTypeForTrackingStatus,
  isCustomerLiveTrackingStatus,
  isFresherObservation,
  liveTrackingLegForStatus,
  parseDriverLocationFromSocketPayload,
  parseObservedAt,
  trackingBannerForStatus,
  type LiveDriverFix,
} from "../utils/orderTracking";
import type { ScreenProps } from "../navigation/routes";
import { useLaundryNavigation } from "../navigation/useLaundryNavigation";

const ROUTE_REFRESH_MIN_MS = 20_000;
const DEVIATION_REFETCH_MIN_MS = 5_000;
const FALLBACK_POLL_MS = 30_000;
const DRIVER_LOCATION_STALE_MS = 15_000;

interface OrderStatusSocketEvent {
  orderId?: string;
  status?: string;
  activeLeg?: "INBOUND" | "OUTBOUND" | null;
  updatedAt?: string;
}

interface OrderEtaSocketEvent {
  orderId?: string;
  etaMinutes?: number;
  distanceMeters?: number;
  durationSeconds?: number;
  updatedAt?: string;
}

export function TrackingScreen({ route }: ScreenProps<"ClientTracking">) {
  const navigation = useLaundryNavigation();
  const { state } = useApp();
  const routeOrderId = route.params.orderId;
  const o = visibleOrders(state).find(
    (item) => item.id === routeOrderId || item.backendId === routeOrderId,
  );
  // El backend exige UUID; en la store local `o.id` suele ser el código visible (ORD-0006)
  // mientras el UUID real vive en `o.backendId`.
  const apiOrderId = isUuid(routeOrderId)
    ? routeOrderId
    : isUuid(o?.backendId)
      ? o.backendId
      : routeOrderId;
  const orderId = o?.id ?? routeOrderId;
  const focused = useIsFocused();
  const { height } = useWindowDimensions();

  const [details, setDetails] = useState(false);
  const [showHandoffSheet, setShowHandoffSheet] = useState(false);
  const [codeId, setCodeId] = useState<string>();
  const [liveTracking, setLiveTracking] = useState<OrderTrackingDto | null>(null);
  // El seguimiento solo se muestra con datos del servidor: si no responden antes de la primera
  // carga se muestra el error con la opción de reintentar (nunca un chofer ni una ruta inventados).
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [retryingTracking, setRetryingTracking] = useState(false);
  const [driverFix, setDriverFix] = useState<LiveDriverFix | null>(null);
  const [routePoints, setRoutePoints] = useState<MapRoutePoint[]>([]);
  const [routeMeta, setRouteMeta] = useState<{
    distanceMeters: number;
    durationSeconds: number;
  } | null>(null);
  const [routeAnchorVersion, setRouteAnchorVersion] = useState(0);
  const [offRouteTick, setOffRouteTick] = useState(0);

  const mountedRef = useRef(true);
  const hasLiveTrackingRef = useRef(false);
  hasLiveTrackingRef.current = liveTracking !== null;
  const driverFixRef = useRef<LiveDriverFix | null>(null);
  driverFixRef.current = driverFix;
  const lastWsLocationAtRef = useRef(0);
  const lastEtaObservedAtRef = useRef(0);
  const lastRouteFetchAtRef = useRef(0);
  const routePointsRef = useRef<MapRoutePoint[]>([]);
  routePointsRef.current = routePoints;
  const routeAnchoredRef = useRef<{ status: string; isRealRoute: boolean } | null>(null);
  const offRouteStreakRef = useRef(0);
  const offRouteSinceRef = useRef<number | null>(null);
  const lastRouteProgressAtRef = useRef(Date.now());
  const lastDeviationFetchAtRef = useRef(0);
  const offRouteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLegRef = useRef<"INBOUND" | "OUTBOUND" | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (offRouteTimerRef.current) clearTimeout(offRouteTimerRef.current);
    };
  }, []);

  const clearOffRouteTimer = useCallback(() => {
    offRouteSinceRef.current = null;
    if (offRouteTimerRef.current) {
      clearTimeout(offRouteTimerRef.current);
      offRouteTimerRef.current = null;
    }
  }, []);

  const scheduleOffRouteRecheck = useCallback((delayMs: number) => {
    if (offRouteTimerRef.current) return;
    offRouteTimerRef.current = setTimeout(() => {
      offRouteTimerRef.current = null;
      if (mountedRef.current) setOffRouteTick((t) => t + 1);
    }, Math.max(0, delayMs));
  }, []);

  const resetTrackingGeometry = useCallback(() => {
    setRoutePoints([]);
    setRouteMeta(null);
    routeAnchoredRef.current = null;
    offRouteStreakRef.current = 0;
    clearOffRouteTimer();
    setRouteAnchorVersion((v) => v + 1);
  }, [clearOffRouteTimer]);

  const refreshTrackingSnapshot = useCallback(async () => {
    if (!isUuid(apiOrderId)) {
      if (mountedRef.current && !hasLiveTrackingRef.current) {
        setTrackingError(
          "Esta solicitud todavía no está registrada en el servidor. Vuelve a intentarlo en unos segundos.",
        );
      }
      return;
    }
    try {
      const result = await orderService.getOrderTracking(apiOrderId);
      if (!mountedRef.current || !result) return;
      setLiveTracking(result);
      setTrackingError(null);

      const nextLeg = liveTrackingLegForStatus(result.status);
      if (lastLegRef.current && nextLeg !== lastLegRef.current) {
        setDriverFix(null);
        resetTrackingGeometry();
      }
      lastLegRef.current = nextLeg;

      if (!isCustomerLiveTrackingStatus(result.status)) {
        setDriverFix(null);
        resetTrackingGeometry();
        return;
      }

      const d = result.assignedDriver;
      if (
        d &&
        d.latitude !== null &&
        d.longitude !== null &&
        Date.now() - lastWsLocationAtRef.current >= DRIVER_LOCATION_STALE_MS
      ) {
        setDriverFix({
          latitude: d.latitude,
          longitude: d.longitude,
          heading: d.heading ?? null,
          speed: d.speed ?? null,
          locationAt: d.locationAt,
        });
      }
    } catch (error) {
      // Con datos previos del servidor se conservan; el respaldo de 30 s volverá a consultar.
      if (mountedRef.current && !hasLiveTrackingRef.current) {
        setTrackingError(
          error instanceof Error && error.message
            ? error.message
            : "No se pudo consultar el seguimiento.",
        );
      }
    }
  }, [apiOrderId, resetTrackingGeometry]);

  const retryTracking = useCallback(async () => {
    setRetryingTracking(true);
    try {
      await refreshTrackingSnapshot();
    } finally {
      if (mountedRef.current) setRetryingTracking(false);
    }
  }, [refreshTrackingSnapshot]);

  const trackingData = liveTracking;
  const effectiveStatus = (trackingData?.status ?? o?.status ?? "CONFIRMED") as OrderStatus;
  const isLiveTracking = isCustomerLiveTrackingStatus(effectiveStatus);
  const activeLeg = liveTrackingLegForStatus(effectiveStatus);
  const assignedDriver = trackingData?.assignedDriver ?? null;

  const destination = useMemo(() => {
    if (!trackingData) return null;
    return {
      latitude: trackingData.customerAddress.latitude,
      longitude: trackingData.customerAddress.longitude,
      addressFull: trackingData.customerAddress.text,
    };
  }, [trackingData]);

  const fetchRouteFromServer = useCallback(
    async (force = false) => {
      if (!mountedRef.current || !isLiveTracking || !destination) return;
      const fix = driverFixRef.current;
      if (!fix) return;

      const anchor = routeAnchoredRef.current;
      if (!force && anchor?.isRealRoute && anchor.status === effectiveStatus) return;

      const now = Date.now();
      if (!force && now - lastRouteFetchAtRef.current < ROUTE_REFRESH_MIN_MS) return;
      lastRouteFetchAtRef.current = now;

      let resolved: DrivingRouteResult | null = null;
      if (isUuid(apiOrderId)) {
        try {
          const response = await orderService.getOrderRoute(apiOrderId, {
            driverLat: fix.latitude,
            driverLng: fix.longitude,
            ...(isHeadingReliable(fix.heading, fix.speed)
              ? { driverHeading: fix.heading }
              : {}),
          });
          const coords = response.data?.geometry?.coordinates;
          if (response.success && response.data && Array.isArray(coords) && coords.length >= 2) {
            resolved = {
              distanceMeters: response.data.distanceMeters,
              durationSeconds: response.data.durationSeconds,
              coordinates: coords.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
              isFallback: Boolean(response.data.isFallback),
            };
          }
        } catch {
          // Si falla el backend de ruta, usar fallback cliente OSRM/Haversine.
        }
      }

      if (!resolved) {
        resolved = await fetchDrivingRoute(
          { latitude: fix.latitude, longitude: fix.longitude },
          { latitude: destination.latitude, longitude: destination.longitude },
        );
      }

      if (!mountedRef.current || !resolved) return;
      setRoutePoints(resolved.coordinates);
      setRouteMeta({
        distanceMeters: resolved.distanceMeters,
        durationSeconds: resolved.durationSeconds,
      });
      routeAnchoredRef.current = {
        status: effectiveStatus,
        isRealRoute: !resolved.isFallback && resolved.coordinates.length >= 2,
      };
      offRouteStreakRef.current = 0;
      clearOffRouteTimer();
      lastRouteProgressAtRef.current = Date.now();
      setRouteAnchorVersion((v) => v + 1);
    },
    [apiOrderId, isLiveTracking, destination, effectiveStatus, clearOffRouteTimer],
  );

  // Suscripción WebSocket en tiempo real mientras la pantalla está enfocada.
  useEffect(() => {
    if (!focused) return;

    void clientSocketService.connect();
    if (isUuid(apiOrderId)) {
      clientSocketService.subscribeOrder(apiOrderId);
    }

    const handleAuthenticated = () => {
      if (isUuid(apiOrderId)) clientSocketService.subscribeOrder(apiOrderId);
      void refreshTrackingSnapshot();
    };

    const handleDriverLocation = (raw: unknown) => {
      const payload = raw as { orderId?: string };
      if (payload?.orderId && payload.orderId !== apiOrderId) return;
      const parsed = parseDriverLocationFromSocketPayload(
        raw as Parameters<typeof parseDriverLocationFromSocketPayload>[0],
      );
      if (!parsed || !mountedRef.current) return;
      lastWsLocationAtRef.current = Date.now();
      setDriverFix(parsed);
    };

    const handleStatusChanged = (raw: unknown) => {
      const payload = raw as OrderStatusSocketEvent;
      if (payload?.orderId !== apiOrderId || !payload.status || !mountedRef.current) return;
      const nextStatus = payload.status;
      const nextLeg = liveTrackingLegForStatus(nextStatus);
      setLiveTracking((prev) =>
        prev
          ? {
              ...prev,
              status: nextStatus,
              activeLeg: nextLeg,
              isLiveTrackingActive: isCustomerLiveTrackingStatus(nextStatus),
            }
          : prev,
      );
      if (!isCustomerLiveTrackingStatus(nextStatus) || nextLeg !== lastLegRef.current) {
        setDriverFix(null);
        resetTrackingGeometry();
      }
      lastLegRef.current = nextLeg;
      void refreshTrackingSnapshot();
    };

    const handleEtaUpdated = (raw: unknown) => {
      const payload = raw as OrderEtaSocketEvent;
      if (payload?.orderId !== apiOrderId || !mountedRef.current) return;
      const observedAt = parseObservedAt(payload.updatedAt, Date.now());
      if (!isFresherObservation(observedAt, lastEtaObservedAtRef.current)) return;
      lastEtaObservedAtRef.current = observedAt;
      if (
        typeof payload.distanceMeters === "number" &&
        typeof payload.durationSeconds === "number"
      ) {
        setRouteMeta({
          distanceMeters: payload.distanceMeters,
          durationSeconds: payload.durationSeconds,
        });
      }
    };

    clientSocketService.on("authenticated", handleAuthenticated);
    clientSocketService.on("driver:location:updated", handleDriverLocation);
    clientSocketService.on("order:status:changed", handleStatusChanged);
    clientSocketService.on("order:driver_arrived", handleStatusChanged);
    clientSocketService.on("order:eta:updated", handleEtaUpdated);

    return () => {
      clientSocketService.off("authenticated", handleAuthenticated);
      clientSocketService.off("driver:location:updated", handleDriverLocation);
      clientSocketService.off("order:status:changed", handleStatusChanged);
      clientSocketService.off("order:driver_arrived", handleStatusChanged);
      clientSocketService.off("order:eta:updated", handleEtaUpdated);
      if (isUuid(apiOrderId)) {
        clientSocketService.unsubscribeOrder(apiOrderId);
      }
    };
  }, [focused, apiOrderId, refreshTrackingSnapshot, resetTrackingGeometry]);

  // Carga inicial + polling de respaldo cada 30 s (ETA + fallback GPS si WS >= 15 s sin señal).
  useEffect(() => {
    void refreshTrackingSnapshot();
    if (!focused) return;

    const pollFallback = async () => {
      await refreshTrackingSnapshot();
      if (!isLiveTracking || !isUuid(apiOrderId)) return;
      try {
        const etaRes = await orderService.getOrderEta(apiOrderId);
        const data = etaRes.data;
        if (!mountedRef.current || !etaRes.success || !data) return;
        const now = Date.now();
        if (
          typeof data.distanceMeters === "number" &&
          typeof data.durationSeconds === "number" &&
          isFresherObservation(now, lastEtaObservedAtRef.current)
        ) {
          lastEtaObservedAtRef.current = now;
          setRouteMeta({
            distanceMeters: data.distanceMeters,
            durationSeconds: data.durationSeconds,
          });
        }
        if (
          data.driverLocation &&
          Date.now() - lastWsLocationAtRef.current >= DRIVER_LOCATION_STALE_MS
        ) {
          setDriverFix({
            latitude: data.driverLocation.lat,
            longitude: data.driverLocation.lng,
            heading: data.driverLocation.heading ?? null,
            speed: data.driverLocation.speed ?? null,
            locationAt: data.driverLocation.locationAt,
          });
        }
      } catch {
        // Silencioso: WebSocket cubre el flujo principal.
      }
    };

    const interval = setInterval(() => {
      void pollFallback();
    }, FALLBACK_POLL_MS);

    return () => clearInterval(interval);
  }, [focused, apiOrderId, isLiveTracking, refreshTrackingSnapshot]);

  // Snapping del chofer sobre la polilínea + recorte de ruta + detección de desvío.
  useEffect(() => {
    if (!isLiveTracking || !driverFix) return;
    const anchor = routeAnchoredRef.current;
    if (!anchor?.isRealRoute || anchor.status !== effectiveStatus) {
      void fetchRouteFromServer(false);
      return;
    }

    const now = Date.now();
    const decision = evaluateRouteProgress({
      route: routePointsRef.current,
      location: driverFix,
      offRouteStreak: offRouteStreakRef.current,
      elapsedSinceProgressMs: now - lastRouteProgressAtRef.current,
      offRouteElapsedMs:
        offRouteSinceRef.current == null ? 0 : now - offRouteSinceRef.current,
    });
    if (!decision) return;
    offRouteStreakRef.current = decision.offRouteStreak;

    if (decision.kind === "on_route") {
      clearOffRouteTimer();
      lastRouteProgressAtRef.current = now;
      setRoutePoints(decision.trimmedRoute);
      return;
    }

    if (decision.kind === "off_route_pending") {
      offRouteSinceRef.current ??= now;
      scheduleOffRouteRecheck(
        OFF_ROUTE_CONFIRM_MS - (now - offRouteSinceRef.current),
      );
      return;
    }

    const sinceLastDeviation = now - lastDeviationFetchAtRef.current;
    if (sinceLastDeviation < DEVIATION_REFETCH_MIN_MS) {
      scheduleOffRouteRecheck(DEVIATION_REFETCH_MIN_MS - sinceLastDeviation);
      return;
    }
    lastDeviationFetchAtRef.current = now;
    void fetchRouteFromServer(true);
  }, [
    driverFix,
    isLiveTracking,
    effectiveStatus,
    fetchRouteFromServer,
    clearOffRouteTimer,
    scheduleOffRouteRecheck,
    offRouteTick,
  ]);

  const driverRouteMatch = useMemo(() => {
    const anchor = routeAnchoredRef.current;
    if (!driverFix || !isLiveTracking) return null;
    if (
      routeAnchorVersion === 0 ||
      !anchor?.isRealRoute ||
      anchor.status !== effectiveStatus
    ) {
      return null;
    }
    return resolveRouteMarkerPlacement({
      route: routePointsRef.current,
      location: driverFix,
      offRouteStreak: offRouteStreakRef.current,
      elapsedSinceProgressMs: Date.now() - lastRouteProgressAtRef.current,
      offRouteElapsedMs:
        offRouteSinceRef.current == null
          ? 0
          : Date.now() - offRouteSinceRef.current,
    });
  }, [driverFix, isLiveTracking, effectiveStatus, routeAnchorVersion, offRouteTick]);

  if (!trackingData) {
    return (
      <Page>
        {trackingError ? (
          <Empty
            title="No se pudo cargar el seguimiento"
            text={trackingError}
            action={
              <>
                <Button
                  label={retryingTracking ? "Reintentando..." : "Reintentar"}
                  icon="refresh-outline"
                  disabled={retryingTracking}
                  onPress={() => void retryTracking()}
                />
                <Button
                  label="Volver al detalle"
                  secondary
                  onPress={() => navigation.navigate("ClientOrderDetail", { orderId })}
                />
              </>
            }
          />
        ) : (
          <Empty title="Cargando seguimiento" text="Consultando el estado de tu solicitud..." />
        )}
      </Page>
    );
  }

  const banner = trackingBannerForStatus(effectiveStatus);
  const handoffType = handoffTypeForTrackingStatus(effectiveStatus);
  const canShowServerHandoff = Boolean(handoffType && isUuid(apiOrderId));
  const facility = trackingData?.facility;
  const hasRealDriverCoords = driverFix !== null;
  const displayedDriverPoint =
    driverRouteMatch && driverRouteMatch.kind !== "off_route"
      ? driverRouteMatch.point
      : driverFix;
  const displayedDriverBearing =
    driverRouteMatch?.kind === "on_route"
      ? driverRouteMatch.bearing
      : (driverFix?.heading ?? null);

  const code = o?.handoffs.find((h) => h.id === codeId && h.status === "ACTIVE");
  const displayCode = trackingData
    ? formatOrderCode({
        id: trackingData.orderId,
        number: trackingData.orderNumber,
      })
    : orderId;

  const arrivedAtDoor =
    effectiveStatus === "ARRIVED_FOR_PICKUP" ||
    effectiveStatus === "ARRIVED_FOR_DELIVERY";

  const stepIndex =
    effectiveStatus === "DELIVERED" || effectiveStatus === "COMPLETED" || effectiveStatus === "CLOSED"
      ? 3
      : effectiveStatus === "OUT_FOR_DELIVERY" || effectiveStatus === "ARRIVED_FOR_DELIVERY"
        ? 2
        : effectiveStatus === "HEADING_TO_PICKUP" || effectiveStatus === "ARRIVED_FOR_PICKUP" || effectiveStatus === "PICKED_UP"
          ? 0
          : 1;
  const trackingSteps = [
    { label: "Recogida", img: require("../../assets/stitch/track-step-1.png") },
    { label: "Planta", img: require("../../assets/stitch/track-step-2.png") },
    { label: "En ruta", img: require("../../assets/stitch/track-step-3.png") },
    { label: "Entrega", img: require("../../assets/stitch/track-step-4.png") },
  ];

  return (
    <Page
      scroll={true}
      headerTitle={displayCode}
      headerOverline="Seguimiento en vivo"
      headerRight={
        isLiveTracking ? (
          <View style={radarStyles.headerLivePill}>
            <View style={radarStyles.headerLiveDot} />
            <Text style={radarStyles.headerLiveText}>En vivo</Text>
          </View>
        ) : undefined
      }
      contentContainerStyle={{ paddingBottom: 24, gap: 14 }}
      footer={
        <>
          {handoffType ? (
            <Button
              label={
                effectiveStatus === "ARRIVED_FOR_PICKUP" ||
                effectiveStatus === "HEADING_TO_PICKUP"
                  ? "Mostrar código PIN / QR de recogida"
                  : "Mostrar código PIN / QR de entrega"
              }
              icon="qr-code-outline"
              style={radarStyles.qrCta}
              onPress={() => {
                if (canShowServerHandoff) {
                  setShowHandoffSheet(true);
                } else {
                  navigation.navigate("ClientOrderDetail", { orderId });
                }
              }}
            />
          ) : null}
          <Button
            label="Volver al detalle"
            secondary
            style={radarStyles.backBtn}
            onPress={() =>
              navigation.navigate("ClientOrderDetail", { orderId })
            }
          />
        </>
      }
    >
      <View style={radarStyles.stepsCard}>
        <View style={radarStyles.stepsHeader}>
          <StatusChip status={effectiveStatus} />
          <Text style={radarStyles.stepsCode}>{displayCode}</Text>
        </View>
        <View style={radarStyles.stepsRow}>
          {trackingSteps.map((s, idx) => {
            const done = idx < stepIndex;
            const active = idx === stepIndex;
            return (
              <View key={s.label} style={radarStyles.stepItem}>
                <View
                  style={[
                    radarStyles.stepImgWrap,
                    active && radarStyles.stepImgWrapActive,
                    done && radarStyles.stepImgWrapDone,
                  ]}
                >
                  <Image source={s.img} style={radarStyles.stepImg} resizeMode="cover" />
                </View>
                <Text
                  style={[
                    radarStyles.stepLabel,
                    active && radarStyles.stepLabelActive,
                    done && radarStyles.stepLabelDone,
                  ]}
                  numberOfLines={1}
                >
                  {s.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {isLiveTracking && destination ? (
        hasRealDriverCoords && displayedDriverPoint ? (
          <RouteMap
            height={Math.max(260, Math.min(380, height * 0.4))}
            origin={displayedDriverPoint}
            destination={destination}
            facility={facility}
            driverInfo={
              assignedDriver
                ? {
                    name: assignedDriver.name,
                    vehicle: assignedDriver.vehicle ?? undefined,
                    plate: assignedDriver.plate ?? undefined,
                    status: assignedDriver.status,
                  }
                : null
            }
            driverBearing={displayedDriverBearing}
            isSearching={!assignedDriver}
            routeCoordinates={routePoints.length >= 2 ? routePoints : undefined}
          />
        ) : (
          <View style={radarStyles.awaitingMapBox}>
            <Ionicons name="navigate-outline" size={28} color={colors.aqua} />
            <Text style={radarStyles.awaitingMapTitle}>{banner.title}</Text>
            <Text style={radarStyles.awaitingMapSubtitle}>
              {assignedDriver
                ? "Esperando señal GPS en tiempo real del chofer para trazar la ruta hacia tu domicilio."
                : "En cuanto el chofer inicie su recorrido, verás su ubicación en tiempo real en el mapa."}
            </Text>
          </View>
        )
      ) : (
        <View style={radarStyles.pausedMapBox}>
          <Ionicons
            name={
              effectiveStatus === "DELIVERED" || effectiveStatus === "COMPLETED"
                ? "checkmark-circle-outline"
                : "business-outline"
            }
            size={30}
            color={colors.aqua}
          />
          <Text style={radarStyles.awaitingMapTitle}>{banner.title}</Text>
          <Text style={radarStyles.awaitingMapSubtitle}>{banner.subtitle}</Text>
        </View>
      )}

      {isLiveTracking && assignedDriver ? (
        <View style={radarStyles.card}>
          <View style={radarStyles.cardHeader}>
            <View style={radarStyles.statusPill}>
              <View style={radarStyles.greenDot} />
              <Text style={radarStyles.statusPillText}>
                {activeLeg === "OUTBOUND"
                  ? "Chofer en entrega"
                  : "Chofer en recogida"}
              </Text>
            </View>
            <Text style={radarStyles.signalText}>
              {driverFix?.locationAt
                ? `GPS: ${new Date(driverFix.locationAt).toLocaleTimeString()}`
                : "Esperando señal GPS"}
            </Text>
          </View>

          <View style={radarStyles.etaBanner}>
            <Ionicons name="time-outline" size={15} color={colors.aqua} />
            <Text style={radarStyles.etaBannerText}>
              {arrivedAtDoor
                ? `${banner.etaLabel} · Chofer esperando en puerta`
                : routeMeta
                  ? `${banner.etaLabel}: ${formatRouteEta(routeMeta.distanceMeters, routeMeta.durationSeconds)}`
                  : banner.title}
            </Text>
          </View>

          <View style={radarStyles.driverRow}>
            <View style={radarStyles.driverAvatar}>
              <Ionicons name="person" size={20} color={colors.onPrimary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={radarStyles.driverName}>{assignedDriver.name}</Text>
              <Text style={radarStyles.driverVehicle}>
                {assignedDriver.vehicle ?? "Vehículo utilitario"} ·{" "}
                {assignedDriver.plate ?? "Sin placa"}
              </Text>
            </View>
            <View style={radarStyles.driverActions}>
              {assignedDriver.phone ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Llamar al chofer"
                  onPress={() => {
                    tactile("light");
                    void Linking.openURL(`tel:${assignedDriver.phone}`).catch(() => {});
                  }}
                  style={({ pressed }) => [
                    radarStyles.actionIconBtn,
                    { transform: [{ scale: pressed ? 0.94 : 1 }] },
                  ]}
                >
                  <Ionicons name="call-outline" size={18} color={colors.aqua} />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Abrir chat con el chofer"
                onPress={() => {
                  tactile("light");
                  navigation.navigate("Chat", { orderId });
                }}
                style={({ pressed }) => [
                  radarStyles.actionIconBtn,
                  { transform: [{ scale: pressed ? 0.94 : 1 }] },
                ]}
              >
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={18}
                  color={colors.aqua}
                />
              </Pressable>
            </View>
          </View>
        </View>
      ) : isLiveTracking ? (
        <View style={radarStyles.searchingCard}>
          <View style={radarStyles.cardHeader}>
            <View style={radarStyles.searchingPill}>
              <View style={radarStyles.yellowDot} />
              <Text style={radarStyles.searchingPillText}>
                Asignación en curso
              </Text>
            </View>
            <Text style={radarStyles.signalText}>
              {facility?.name || "Sede Central Guayaquil"}
            </Text>
          </View>
          <View style={{ gap: 4, paddingVertical: 2 }}>
            <Text style={radarStyles.searchingTitle}>{banner.title}</Text>
            <Text style={radarStyles.searchingSubtitle}>{banner.subtitle}</Text>
          </View>
        </View>
      ) : null}

      {destination ? (
        <View style={radarStyles.destCard}>
          <ListItem
            title={displayCode}
            subtitle={destination.addressFull}
            icon="car-outline"
            onPress={() => setDetails(true)}
          />
        </View>
      ) : null}

      <BottomSheet
        title="Tu seguimiento"
        visible={details}
        onClose={() => setDetails(false)}
      >
        <Title>{assignedDriver?.name ?? "Chofer por asignar"}</Title>
        {assignedDriver?.vehicle ? <Body>{assignedDriver.vehicle}</Body> : null}
        {assignedDriver?.plate ? <Badge>{assignedDriver.plate}</Badge> : null}
        <Body>{banner.subtitle}</Body>
        {o?.handoffs
          .filter((h) => isCustomerHandoff(h) && h.status === "ACTIVE")
          .map((h) => (
            <ListItem
              key={h.id}
              title={"Mostrar código · " + h.title}
              icon="qr-code-outline"
              onPress={() => {
                setDetails(false);
                setCodeId(h.id);
              }}
            />
          ))}
      </BottomSheet>

      {canShowServerHandoff && handoffType ? (
        <BottomSheet
          title={
            handoffType === "CUSTOMER_TO_DRIVER"
              ? "Código de recogida (PIN / QR)"
              : "Código de entrega (PIN / QR)"
          }
          visible={showHandoffSheet}
          onClose={() => setShowHandoffSheet(false)}
        >
          <ServerHandoffCode
            orderId={apiOrderId}
            type={handoffType}
            title={
              handoffType === "CUSTOMER_TO_DRIVER"
                ? "Entrega de prendas al chofer"
                : "Recepción de prendas limpias"
            }
            description={
              handoffType === "CUSTOMER_TO_DRIVER"
                ? "Muestra el QR o dicta el código de 6 dígitos al chofer al retirar tus prendas."
                : "Muestra el QR o dicta el código de 6 dígitos al chofer al recibir tus prendas."
            }
          />
        </BottomSheet>
      ) : null}

      {code && (
        <HandoffCodeSheet
          handoff={code}
          visible={!!codeId}
          onClose={() => setCodeId(undefined)}
        />
      )}
    </Page>
  );
}

const CHAT_POLL_MS = 4000;

export function ChatScreen({ route }: ScreenProps<"Chat">) {
  const { state } = useApp();
  const focused = useIsFocused();
  const routeOrderId = route.params.orderId;
  const o =
    state.orders.find(
      (item) => item.id === routeOrderId || item.backendId === routeOrderId,
    ) ??
    visibleOrders(state).find(
      (item) => item.id === routeOrderId || item.backendId === routeOrderId,
    );
  const apiOrderId = chatService.resolveClientChatOrderId(routeOrderId, o);

  const [messages, setMessages] = useState<ServerChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const list = useRef<FlatList>(null);
  const reduced = useReducedMotion();

  const isClosed = chatService.chatThreadClosed(o?.status);

  const loadHistory = useCallback(async (silent = false) => {
    if (!apiOrderId) {
      setLoading(false);
      return;
    }
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const rows = await chatService.listOrderMessages(apiOrderId);
      setMessages((prev) => chatService.mergeChatMessages(prev, rows));
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : "No se pudieron cargar los mensajes.",
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiOrderId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!apiOrderId) return;
    void clientSocketService.connect();
    clientSocketService.subscribeOrder(apiOrderId);

    const onAuthenticated = () => {
      clientSocketService.subscribeOrder(apiOrderId);
      void loadHistory();
    };
    const onNewMessage = (raw: unknown) => {
      const incoming = chatService.parseChatMessage(raw);
      if (!incoming || incoming.orderId !== apiOrderId) return;
      setMessages((prev) => chatService.mergeChatMessages(prev, [incoming]));
    };

    clientSocketService.on("authenticated", onAuthenticated);
    clientSocketService.on("chat:message:new", onNewMessage);
    return () => {
      clientSocketService.off("authenticated", onAuthenticated);
      clientSocketService.off("chat:message:new", onNewMessage);
      clientSocketService.unsubscribeOrder(apiOrderId);
    };
  }, [apiOrderId, loadHistory]);

  useEffect(() => {
    if (!apiOrderId || !focused || isClosed) return;
    const timer = setInterval(() => {
      void loadHistory(true);
    }, CHAT_POLL_MS);
    return () => clearInterval(timer);
  }, [apiOrderId, focused, isClosed, loadHistory]);

  if (!apiOrderId) {
    return (
      <Page>
        <Empty text="Chat disponible cuando la solicitud se registre en el servidor." />
      </Page>
    );
  }

  const recipient = o?.assignedDriverName
    ? `${o.assignedDriverName} · Soporte y Chofer`
    : "Chat del pedido (Soporte y Chofer)";
  const displayOrderCode = o?.id ?? apiOrderId.slice(0, 8);

  const handleSend = async () => {
    const clean = text.trim();
    if (!clean || sending || isClosed) return;
    setSending(true);
    setError(null);
    try {
      const created = await chatService.sendOrderMessage(apiOrderId, clean);
      setMessages((prev) => chatService.mergeChatMessages(prev, [created]));
      setText("");
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "No se pudo enviar el mensaje.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Page
      scroll={false}
      headerTitle={o?.assignedDriverName ? o.assignedDriverName : "Chat del pedido"}
      headerOverline={`${displayOrderCode} · En tiempo real`}
    >
      <View style={radarStyles.chatRecipientBar}>
        <Text style={radarStyles.chatRecipientText}>{recipient}</Text>
      </View>
      {error ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Body style={{ color: colors.danger, flex: 1, fontSize: 12 }}>{error}</Body>
          <Button
            label="Reintentar"
            secondary
            variant="ghost"
            onPress={() => void loadHistory()}
          />
        </View>
      ) : null}
      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={messages}
        keyExtractor={(msg) => msg.id}
        contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          list.current?.scrollToEnd({ animated: !reduced })
        }
        renderItem={({ item: msg }) => {
          const mine = msg.senderId === state.session?.id;
          const timeLabel = new Date(msg.createdAt).toLocaleTimeString("es-EC", {
            hour: "2-digit",
            minute: "2-digit",
          });
          return (
            <View
              key={msg.id}
              style={{
                alignSelf: mine ? "flex-end" : "flex-start",
                maxWidth: "88%",
                padding: 13,
                borderRadius: 12,
                backgroundColor: mine ? colors.primary : colors.soft,
                gap: 5,
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  color: mine ? colors.soft : colors.muted,
                }}
              >
                {mine
                  ? "Tú"
                  : `${msg.senderName} (${chatRoleLabel(msg.senderRole)})`}
              </Text>
              <Text
                style={{
                  fontSize: 15,
                  lineHeight: 22,
                  color: mine ? colors.onPrimary : colors.text,
                }}
              >
                {msg.text}
              </Text>
              <Text
                style={{
                  fontSize: 10,
                  color: mine ? colors.soft : colors.muted,
                }}
              >
                {timeLabel}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          <Body muted>
            {loading
              ? "Cargando mensajes del servidor..."
              : "Inicia una conversación sobre este pedido."}
          </Body>
        }
      />
      {isClosed ? (
        <Body muted>
          Este pedido está cerrado; ya no admite nuevos mensajes.
        </Body>
      ) : (
        <>
          <Field
            label="Escribe un mensaje"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
          />
          <Button
            label={sending ? "Enviando..." : "Enviar mensaje"}
            icon="send-outline"
            disabled={sending || !text.trim()}
            onPress={() => void handleSend()}
          />
        </>
      )}
    </Page>
  );
}

const radarStyles = StyleSheet.create({
  headerLivePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#133B70",
    borderWidth: 1,
    borderColor: "rgba(143,207,106,0.45)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  headerLiveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#8FCF6A" },
  headerLiveText: { fontFamily: fonts.body, fontSize: 11.5, fontWeight: "700", color: "#8FCF6A" },
  stepsCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  stepsHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  stepsCode: { fontFamily: fonts.mono, fontSize: 12, fontWeight: "700", color: colors.muted, fontVariant: ["tabular-nums"] },
  stepsRow: { flexDirection: "row", gap: 8, justifyContent: "space-between" },
  stepItem: { flex: 1, alignItems: "center", gap: 6 },
  stepImgWrap: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLow,
    opacity: 0.55,
  },
  stepImgWrapDone: { borderColor: "#8FCF6A", opacity: 0.9 },
  stepImgWrapActive: { borderColor: colors.vividBlue, borderWidth: 2, opacity: 1 },
  stepImg: { width: "100%", height: "100%" },
  stepLabel: { fontFamily: fonts.body, fontSize: 11, fontWeight: "600", color: colors.muted, textAlign: "center" },
  stepLabelDone: { color: "#2E5D2C" },
  stepLabelActive: { color: colors.primary, fontWeight: "700" },
  destCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
  },
  qrCta: { backgroundColor: colors.primary, borderRadius: 14, minHeight: 50 },
  backBtn: { borderRadius: 14, minHeight: 46 },
  chatRecipientBar: {
    backgroundColor: colors.infoSoft,
    borderWidth: 1,
    borderColor: "#B9DEFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chatRecipientText: { fontFamily: fonts.body, fontSize: 12.5, fontWeight: "700", color: colors.primary },
  awaitingMapBox: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 160,
  },
  pausedMapBox: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 170,
  },
  awaitingMapTitle: {
    fontFamily: fonts.display,
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  awaitingMapSubtitle: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.muted,
    textAlign: "center",
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  searchingCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F3FBE6",
    borderColor: "#C7E9A5",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  searchingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.warningSoft,
    borderColor: "#F5D79B",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#8FCF6A",
  },
  yellowDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.warning,
  },
  statusPillText: {
    fontFamily: fonts.body,
    fontSize: 11,
    fontWeight: "700",
    color: "#2E5D2C",
    letterSpacing: 0.2,
  },
  searchingPillText: {
    fontFamily: fonts.body,
    fontSize: 11,
    fontWeight: "700",
    color: colors.warning,
    letterSpacing: 0.2,
  },
  signalText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: "#2E5D2C",
    backgroundColor: "#F3FBE6",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    fontWeight: "600",
    overflow: "hidden",
  },
  driverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  driverAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#0D3E7C",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#8FCF6A",
  },
  driverName: {
    fontFamily: fonts.display,
    fontSize: 15.5,
    fontWeight: "700",
    color: colors.text,
  },
  driverVehicle: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.muted,
  },
  driverActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  actionIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.infoSoft,
    borderWidth: 1,
    borderColor: "#B9DEFF",
    alignItems: "center",
    justifyContent: "center",
  },
  searchingTitle: {
    fontFamily: fonts.display,
    fontSize: 14.5,
    fontWeight: "700",
    color: colors.text,
  },
  searchingSubtitle: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.muted,
  },
  etaBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.infoSoft,
    borderColor: "#B9DEFF",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  etaBannerText: {
    fontFamily: fonts.body,
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
    letterSpacing: 0.1,
  },
});
