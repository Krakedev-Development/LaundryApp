import {
  SegmentedControl,
} from "../components/presentation";
import { useEffect, useState } from "react";
import { isUuid, orderService } from "../services/orders/orderService";
import { promos } from "../domain/catalog";
import { fetchPromotions } from "../services/catalog/catalogService";
import { slotEnd } from "../services/slots/slotService";
import { Pressable, Text, View } from "react-native";
import { Page } from "../components/Page";
import {
  Badge,
  Body,
  Button,
  Card,
  Empty,
  Icon,
  Title,
  ui,
  useAction,
} from "../components/ui";
import { OrderCard } from "../components/OrderCard";
import { FulfillmentPicker } from "../components/FulfillmentPicker";
import { useApp } from "../store/AppProvider";
import {
  clone,
  currentCustomer,
  visibleOrders,
} from "../domain/repository";
import {
  money,
  terminalStatuses,
  type Leg,
  type Order,
  type Promo,
} from "../domain/models";
import type { ScreenProps } from "../navigation/routes";
import { useLaundryNavigation } from "../navigation/useLaundryNavigation";
import { contentColors } from "../design-system/classic";
import { HomeMetric, homeStyles } from "../components/HomePresentation";
import { usePromotionNavigation } from "../features/promotions/model/usePromotionNavigation";
import { PromotionCarousel } from "../features/promotions/ui/PromotionCarousel";
import { PromotionDetailsSheet } from "../features/promotions/ui/PromotionDetailsSheet";
export function ClientHomeScreen() {
  const navigation = useLaundryNavigation();
  const { state, execute } = useApp();
  const [homePromos, setHomePromos] = useState(() => promos);
  // Con promociones en caché se muestran de inmediato; si no, un marcador hasta la respuesta.
  const [promosLoaded, setPromosLoaded] = useState(() => promos.length > 0);
  const [promoDetail, setPromoDetail] = useState<Promo | null>(null);
  const { startWithPromotion, showAllPromotions } = usePromotionNavigation();
  useEffect(() => {
    let active = true;
    void orderService
      .listOrders()
      .then((backendOrders) => {
        if (!active || !backendOrders?.length) return;
        execute((repo) => repo.syncOrdersFromApi(backendOrders));
      })
      .catch(() => {
        // Fallback to local state orders
      });
    // Si la consulta falla, el servicio devuelve la caché o una lista vacía: el Home no se bloquea.
    void fetchPromotions()
      .then((list) => {
        if (active) setHomePromos(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setPromosLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const c = currentCustomer(state);
  const orders = visibleOrders(state);
  const active = orders.find((o) => !terminalStatuses.includes(o.status));
  const charges = state.customerCharges.filter(
    (ch) => ch.customerId === c.id && ch.status === "PENDING",
  );
  const hasPromos = homePromos.length > 0;
  return (
    <Page>
      {hasPromos ? (
        <View style={homeStyles.promoSection}>
          <View style={homeStyles.promoHeader}>
            <Title style={homeStyles.sectionTitle}>Promociones para ti</Title>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ver todas las promociones"
              hitSlop={12}
              onPress={showAllPromotions}
            >
              <Text style={homeStyles.seeAll}>Ver todas</Text>
            </Pressable>
          </View>
          <PromotionCarousel promos={homePromos} onPress={setPromoDetail} />
        </View>
      ) : promosLoaded ? (
        // Sin promociones: banner corporativo compacto.
        <Card style={homeStyles.hero}>
          <Text style={[ui.title, homeStyles.heroTitle]}>
            Ropa fresca, tiempo para ti.
          </Text>
          <Body muted style={homeStyles.heroBody}>
            Agenda tu servicio y sigue cada etapa de tus prendas.
          </Body>
        </Card>
      ) : (
        <View
          style={homeStyles.promoSkeleton}
          accessibilityLabel="Cargando promociones"
        />
      )}
      {charges.length > 0 && (
        <Card style={homeStyles.charges}>
          <Icon name="alert-circle-outline" color={contentColors.warning} />
          <Title>Tienes cargos pendientes</Title>
          <Body>
            Regulariza {money(charges.reduce((sum, ch) => sum + ch.amount, 0))}{" "}
            para crear nuevas solicitudes.
          </Body>
          <Button
            label="Regularizar en billetera"
            onPress={() => navigation.navigate("ClientWallet")}
          />
        </Card>
      )}
      <Card style={homeStyles.metrics}>
        <HomeMetric
          title="Ver billetera"
          amount={money(c.walletBalance)}
          caption="Saldo disponible"
          icon="wallet-outline"
          onPress={() => navigation.navigate("ClientWallet")}
        />
        <View style={homeStyles.metricDivider} />
        <HomeMetric
          title="Ver beneficios"
          amount={String(c.loyaltyPoints)}
          caption={
            c.membershipTier ? "Puntos · " + c.membershipTier : "Puntos"
          }
          icon="star-outline"
          color="#B45309"
          onPress={() => navigation.navigate("ClientBenefits")}
        />
      </Card>
      <Title style={homeStyles.sectionTitle}>Tu solicitud activa</Title>
      {active ? (
        <OrderCard
          order={active}
          appearance="home"
          onDetail={() =>
            navigation.navigate("ClientOrderDetail", { orderId: active.id })
          }
          onTrack={() =>
            navigation.navigate("ClientTracking", { orderId: active.id })
          }
        />
      ) : (
        <Empty text="No tienes solicitudes activas. Agenda tu próximo servicio." />
      )}
      <Button
        label="Ver todas mis solicitudes"
        secondary
        style={homeStyles.allOrders}
        onPress={() => navigation.navigate("ClientOrders")}
      />
      <PromotionDetailsSheet
        promo={promoDetail}
        onClose={() => setPromoDetail(null)}
        onUse={startWithPromotion}
      />
    </Page>
  );
}
export { ClientOrdersScreen } from "./orders/ClientOrdersScreen";
export function ClientScheduleScreen({ route }: ScreenProps<"ClientSchedule">) {
  const { state, execute } = useApp();
  useEffect(() => {
    let active = true;
    void orderService
      .listOrders()
      .then((backendOrders) => {
        if (!active || !backendOrders?.length) return;
        execute((repo) => repo.syncOrdersFromApi(backendOrders));
      })
      .catch(() => {
        // Fallback to local state orders
      });
    return () => {
      active = false;
    };
  }, []);
  const navigation = useLaundryNavigation();
  const order = visibleOrders(state).find(
    (o) =>
      o.id === route.params.orderId ||
      (o as unknown as { backendId?: string }).backendId ===
        route.params.orderId,
  );
  return order ? (
    <ScheduleEditor
      order={order}
      initialLeg={route.params.leg}
      onClose={() =>
        navigation.popTo("ClientOrderDetail", { orderId: order.id })
      }
    />
  ) : (
    <Page>
      <Empty text="Solicitud no disponible." />
    </Page>
  );
}
// Id del servidor (UUID) de la solicitud, o undefined si solo existe en el teléfono.
function serverIdOf(order: Order): string | undefined {
  const backendId =
    (order as unknown as { backendId?: string }).backendId ?? order.id;
  return isUuid(backendId) ? backendId : undefined;
}

function ScheduleEditor({ order, initialLeg, onClose }: { order: Order; initialLeg?: "INBOUND" | "OUTBOUND"; onClose(): void }) {
  const { execute } = useApp(),
    a = useAction();
  const serverId = serverIdOf(order);
  // Sede de la solicitud: las franjas nuevas deben ser de la misma sede.
  const [facilityId, setFacilityId] = useState<string>();
  useEffect(() => {
    if (!serverId) return;
    let active = true;
    void orderService
      .getOrder(serverId)
      .then((raw) => {
        if (active && raw?.facilityId) setFacilityId(raw.facilityId);
      })
      .catch(() => {
        // Sin conexión: el servidor valida la sede al guardar.
      });
    return () => {
      active = false;
    };
  }, [serverId]);
  const saveOnServer = (id: string) =>
    a.asyncRun(async () => {
      if (!isUuid(leg.timeSlotId))
        throw new Error("Elige un horario disponible para continuar.");
      // Versión al día: evita pisar un cambio que la sede o el chofer hicieron mientras tanto.
      const fresh = await orderService.getOrder(id);
      const original =
        legName === "INBOUND"
          ? order.fulfillmentPlan.inbound
          : order.fulfillmentPlan.outbound;
      const addressChanged =
        isUuid(leg.addressId) && leg.addressFull !== original.addressFull;
      const updated = await orderService.rescheduleOrder(id, {
        leg: legName,
        slotId: leg.timeSlotId,
        ...(addressChanged ? { addressId: leg.addressId } : {}),
        expectedVersion: fresh.version,
      });
      execute((repo) => repo.syncOrdersFromApi([updated]));
    }, "Agenda actualizada.");
  const [legName, setLegName] = useState<"INBOUND" | "OUTBOUND">(
      initialLeg ?? (order.pickupNeedsScheduling ? "INBOUND" : "OUTBOUND"),
    ),
    [leg, setLeg] = useState<Leg>(() =>
      clone(
        (initialLeg ?? (order.pickupNeedsScheduling ? "INBOUND" : "OUTBOUND")) === "INBOUND"
          ? order.fulfillmentPlan.inbound
          : order.fulfillmentPlan.outbound,
      ),
    );
  return (
    <Page
      footer={
        <>
          <Button
            label="Guardar nueva agenda"
            busy={a.busy}
            disabled={!leg.addressFull || !leg.timeSlotId}
            onPress={() => {
              if (serverId) {
                void saveOnServer(serverId).then((ok) => {
                  if (ok) onClose();
                });
                return;
              }
              if (
                a.run(
                  () => execute((r) => r.changeLeg(order.id, legName, leg)),
                  "Agenda actualizada.",
                )
              )
                onClose();
            }}
          />
          <Button label="Cerrar cambios" secondary onPress={onClose} />
        </>
      }
    >
      <Badge>{order.id}</Badge>
      {order.pickupNeedsScheduling && (
        <Body>
          Tu ingreso en sede pendiente se reemplazó por recogida a domicilio.
          Confirma dirección, fecha y horario para continuar.
        </Body>
      )}
      <SegmentedControl
        value={legName}
        options={[
          { value: "INBOUND", label: "Entrada · recogida a domicilio" },
          { value: "OUTBOUND", label: "Salida · entrega o retiro en sede" },
        ]}
        onChange={(value) => {
          setLegName(value);
          setLeg(
            clone(
              value === "INBOUND"
                ? order.fulfillmentPlan.inbound
                : order.fulfillmentPlan.outbound,
            ),
          );
        }}
      />
      <Body muted>
        {serverId
          ? "Puedes cambiar la dirección y el horario mientras el tramo no haya iniciado y falte más del tiempo de corte. Si ya tenías chofer y cambias el horario, la sede asignará uno nuevo."
          : "Se requiere 60 minutos de anticipación y que el tramo no haya iniciado."}
      </Body>
      <FulfillmentPicker
        leg={legName}
        value={leg}
        onChange={setLeg}
        lockMethod={!!serverId}
        facilityId={facilityId}
        notBefore={
          serverId &&
          legName === "OUTBOUND" &&
          order.fulfillmentPlan.inbound.timeSlotId
            ? slotEnd(
                order.fulfillmentPlan.inbound.scheduledDate,
                order.fulfillmentPlan.inbound.timeSlotText,
              )
            : undefined
        }
      />
      {a.feedback}
    </Page>
  );
}
export { ClientOrderDetailScreen } from "../features/orders/ui/RequestDetailScreen";
