import { RequestProofPreview } from "./RequestProofPreview";
import { LegacyOrderPayment } from "./LegacyOrderPayment";
import { RequestCancellationDialog } from "./RequestCancellationDialog";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Page } from "../../../components/Page";
import { Body, Button, useAction } from "../../../components/ui";
import { ListItem, Skeleton } from "../../../components/presentation";
import { BottomSheet } from "../../../components/overlay/OverlayPortal";
import { useApp } from "../../../store/AppProvider";
import { visibleOrders } from "../../../domain/repository";
import {
  canTrack,
  garmentCount,
  money,
  pricingLabels,
  terminalStatuses,
} from "../../../domain/models";
import { isUuid } from "../../../services/orders/orderService";
import type { ScreenProps } from "../../../navigation/routes";
import { useLaundryNavigation } from "../../../navigation/useLaundryNavigation";
import { useOrderBilling } from "../model/useOrderBilling";
import {
  customerDetailRecords,
  paymentControlsOpen,
  detailTracking,
  eventDate,
} from "../model/detailPresentation";
import {
  RequestDetailHeader,
  RequestTrackingCard,
  DetailSection,
  DetailLink,
  ScheduleMovement,
  OrderItems,
  RequestActivity,
  PaymentBreakdown,
  detailUI,
} from "./RequestDetailSections";
import { OrderBillingPanel } from "../../../components/ServerOrderBilling";
import { ServerOrderIncidents } from "../../../components/ServerOrderIncidents";
import { ServerHandoffCode } from "../../../components/ServerHandoffCode";
import { HandoffCard } from "../../../components/HandoffCard";
type Sheet =
  | "value"
  | "agenda"
  | "items"
  | "activity"
  | "documents"
  | "options"
  | "proof"
  | "payment"
  | null;

export function ClientOrderDetailScreen({
  route,
}: ScreenProps<"ClientOrderDetail">) {
  const navigation = useLaundryNavigation();
  const { state, execute } = useApp();
  const order = visibleOrders(state).find(
    (o) =>
      o.id === route.params.orderId || o.backendId === route.params.orderId,
  );
  const backendId = order?.backendId ?? order?.id ?? route.params.orderId;
  const serverId = backendId && isUuid(backendId) ? backendId : undefined;
  const billing = useOrderBilling(
    serverId,
    order
      ? [order.status, order.paymentStatus, order.pricing.total].join(":")
      : "",
  );
  const a = useAction();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [proofId, setProofId] = useState<string>();
  const [cancel, setCancel] = useState(false);
  const closed = !!order && terminalStatuses.includes(order.status);
  const paymentClosed = !!order && !paymentControlsOpen(order.status);
  useEffect(() => {
    setSheet((current) =>
      (closed && current === "options") ||
      (paymentClosed && current === "payment")
        ? null
        : current,
    );
    if (closed) setCancel(false);
  }, [closed, paymentClosed]);
  const back = () =>
    navigation.canGoBack()
      ? navigation.goBack()
      : navigation.navigate("ClientOrders");
  if (!order)
    return (
      <Page onBack={back} header={<RequestDetailHeader id="" onBack={back} />}>
        {serverId && !billing.error ? (
          <View style={detailUI.section}>
            <Body>Consultando tu pedido…</Body>
            <Skeleton lines={4} />
          </View>
        ) : (
          <View style={detailUI.section}>
            <Body>
              {billing.error ||
                "Esta solicitud no existe o no pertenece a tu cuenta."}
            </Body>
            {serverId ? (
              <Button
                label="Actualizar pedido"
                busy={billing.refreshing}
                onPress={() => void billing.load().catch(() => {})}
              />
            ) : null}
          </View>
        )}
      </Page>
    );
  const tracking = detailTracking(order, billing.order);
  const reschedule =
    !closed && (tracking.requiresReschedule || order.pickupNeedsScheduling);
  const pendingAdjustments =
    !paymentClosed &&
    billing.adjustments.some((item) => item.status === "PENDING_CUSTOMER");
  const pendingTransfer = billing.proofs.some(
    (item) => item.status === "PENDING_REVIEW",
  );
  const payable =
    !!serverId &&
    !!billing.order &&
    Number(billing.order.amountDue) > 0 &&
    !pendingTransfer &&
    !billing.error &&
    !paymentClosed;
  const paymentFooter = !reschedule && (pendingAdjustments || payable);
  const scheduleTitle =
    order.fulfillmentPlan.outbound.method === "DRIVER"
      ? "Recogida y entrega"
      : "Recogida y retiro";
  const sheets: Record<NonNullable<Sheet>, string> = {
    value: "Resumen de valor",
    agenda: "Agenda y direcciones",
    items: "Prendas y servicios",
    activity: "Historial completo",
    documents: "Comprobantes y constancias",
    options: "Opciones de solicitud",
    proof: "Comprobante de transferencia",
    payment: "Pago del pedido",
  };
  const customerRecords = customerDetailRecords(order);
  const handoff =
    order.status === "ARRIVED_FOR_PICKUP"
      ? {
          type: "CUSTOMER_TO_DRIVER" as const,
          title: "Entrega tu ropa al chofer",
          description:
            "El chofer llegó. Muéstrale el código al entregar tus prendas.",
        }
      : order.status === "ARRIVED_FOR_DELIVERY"
        ? {
            type: "DRIVER_TO_CUSTOMER" as const,
            title: "Recibe tu ropa",
            description:
              "Muestra el código al chofer cuando recibas tus prendas.",
          }
        : order.status === "READY_FOR_PICKUP"
          ? {
              type: "FACILITY_TO_CUSTOMER" as const,
              title: "Retira tu ropa en la sede",
              description:
                "Muestra tu código en la sede al retirar tus prendas.",
            }
          : null;
  return (
    <Page
      onBack={back}
      contentContainerStyle={{ gap: 16, paddingTop: 16 }}
      header={
        <RequestDetailHeader
          id={order.id}
          onBack={back}
          onOptions={!closed ? () => setSheet("options") : undefined}
        />
      }
      footer={
        reschedule ? (
          <>
            <Body>Necesitamos actualizar tu horario</Body>
            <Button
              label="Seleccionar nuevo horario"
              onPress={() =>
                navigation.navigate("ClientSchedule", {
                  orderId: order.id,
                  leg:
                    billing.order?.scheduling?.expiredLegs?.includes(
                      "INBOUND",
                    ) || order.pickupNeedsScheduling
                      ? "INBOUND"
                      : billing.order?.scheduling?.expiredLegs?.[0],
                })
              }
            />
          </>
        ) : paymentFooter ? (
          <>
            <Body>
              {pendingAdjustments
                ? "Hay un ajuste que requiere tu decisión"
                : "Saldo pendiente: " + money(Number(billing.order?.amountDue))}
            </Body>
            <Button
              label={pendingAdjustments ? "Consultar ajuste" : "Pagar pedido"}
              onPress={() => setSheet("payment")}
            />
          </>
        ) : undefined
      }
    >
      <RequestTrackingCard
        order={order}
        raw={billing.order}
        server={!!serverId}
      />
      {a.feedback}
      {handoff && serverId ? (
        <ServerHandoffCode key={handoff.type} orderId={serverId} {...handoff} />
      ) : null}
      {!closed
        ? customerRecords
            .filter(
              (item) => item.status === "ACTIVE" || item.status === "PENDING",
            )
            .map((item) => (
              <HandoffCard
                key={item.id}
                handoff={item}
                onRegenerate={() =>
                  execute((r) => r.regenerateHandoffCode(order.id, item.id))
                }
              />
            ))
        : null}
      <DetailSection title={scheduleTitle}>
        <ScheduleMovement
          order={order}
          raw={billing.order}
          server={!!serverId}
          kind="INBOUND"
        />
        <View style={detailUI.line}>
          <ScheduleMovement
            order={order}
            raw={billing.order}
            server={!!serverId}
            kind="OUTBOUND"
          />
        </View>
        {canTrack(order) ? (
          <DetailLink
            title="Ver seguimiento"
            icon="location-outline"
            onPress={() =>
              navigation.navigate("ClientTracking", { orderId: order.id })
            }
          />
        ) : null}
        <DetailLink
          title="Ver agenda y direcciones"
          icon="calendar-outline"
          onPress={() => setSheet("agenda")}
        />
        {order.assignedDriverId ||
        billing.order?.legs?.some((leg) => leg.driver) ? (
          <DetailLink
            title="Abrir chat del pedido"
            icon="chatbubble-outline"
            onPress={() =>
              navigation.navigate("Chat", { orderId: serverId ?? order.id })
            }
          />
        ) : null}
      </DetailSection>
      {serverId ? (
        <OrderBillingPanel
          compact
          onPayment={!paymentFooter ? () => setSheet("payment") : undefined}
          billing={billing}
          onSummary={() => setSheet("value")}
        >
          {order.pricingModel === "PER_WEIGHT" ? (
            <Body style={detailUI.small}>
              {order.weightLb != null
                ? "Peso registrado: " + order.weightLb + " lb"
                : "Servicio por peso · el valor se determina en planta"}
            </Body>
          ) : null}
        </OrderBillingPanel>
      ) : (
        <DetailSection title="Pago del pedido">
          <Body>{pricingLabels[order.pricingStatus]}</Body>
          <Body style={detailUI.headline}>
            {order.pricingStatus === "PENDING_WEIGHT"
              ? "Por calcular"
              : money(order.pricing.total)}
          </Body>
          <Body>
            {order.paymentStatus === "PAGADO"
              ? "Pagado"
              : order.paymentStatus === "REEMBOLSADO"
                ? "Reembolsado"
                : "Pendiente"}
          </Body>
          <LegacyOrderPayment order={order} action={a} />
          <DetailLink
            title="Ver resumen de valor"
            icon="receipt-outline"
            onPress={() => setSheet("value")}
          />
        </DetailSection>
      )}
      <DetailSection title="Prendas y servicios">
        <Body style={detailUI.small}>
          {order.pricingModel === "PER_WEIGHT"
            ? "Servicio por peso"
            : garmentCount(order) + " prendas"}
        </Body>
        <OrderItems order={order} preview />
        <DetailLink
          title="Ver detalle de prendas"
          icon="shirt-outline"
          onPress={() => setSheet("items")}
        />
      </DetailSection>
      <DetailSection title="Actividad reciente">
        <RequestActivity
          order={order}
          preview
          timezone={billing.order?.scheduling?.timezone}
        />
        <DetailLink
          title="Ver historial completo"
          icon="time-outline"
          onPress={() =>
            order.timeline.length > 80
              ? navigation.navigate("ClientOrderHistory", {
                  orderId: order.id,
                  timezone: billing.order?.scheduling?.timezone,
                })
              : setSheet("activity")
          }
        />
      </DetailSection>
      <View style={detailUI.section}>
        <DetailLink
          title="Comprobantes y constancias"
          caption="Consultar registros disponibles"
          icon="document-text-outline"
          onPress={() => setSheet("documents")}
        />
      </View>
      {serverId ? (
        <ServerOrderIncidents
          orderId={serverId}
          compact
          refreshKey={billing.order?.version}
          onOpenChat={() => navigation.navigate("Chat", { orderId: serverId })}
        />
      ) : null}
      <BottomSheet
        title={sheet ? sheets[sheet] : "Detalle del pedido"}
        visible={!!sheet && sheet !== "proof"}
        onClose={() => setSheet(null)}
      >
        {sheet === "payment" ? (
          <OrderBillingPanel billing={billing} hideTitle />
        ) : null}
        {sheet === "value" ? (
          <PaymentBreakdown
            order={order}
            billing={billing}
            server={!!serverId}
          />
        ) : null}
        {sheet === "agenda" ? (
          <View style={{ gap: 20 }}>
            <ScheduleMovement
              order={order}
              raw={billing.order}
              server={!!serverId}
              kind="INBOUND"
              details
            />
            <ScheduleMovement
              order={order}
              raw={billing.order}
              server={!!serverId}
              kind="OUTBOUND"
              details
            />
          </View>
        ) : null}
        {sheet === "items" ? <OrderItems order={order} /> : null}
        {sheet === "activity" ? (
          <RequestActivity
            order={order}
            timezone={billing.order?.scheduling?.timezone}
          />
        ) : null}
        {sheet === "documents" && serverId && !billing.order ? (
          <Body>{billing.error || "Consultando comprobantes…"}</Body>
        ) : sheet === "documents" ? (
          <View style={{ gap: 14 }}>
            {billing.proofs.map((proof) => (
              <View key={proof.id} style={detailUI.line}>
                <Body>
                  {proof.status === "APPROVED"
                    ? "Transferencia aprobada"
                    : proof.status === "PENDING_REVIEW"
                      ? "Comprobante en verificación"
                      : "Comprobante rechazado"}
                </Body>
                <Body style={detailUI.small}>
                  {money(Number(proof.amount))} ·{" "}
                  {
                    eventDate(
                      proof.createdAt,
                      billing.order?.scheduling?.timezone,
                    ).day
                  }
                </Body>
                {proof.referenceNumber ? (
                  <Body style={detailUI.small}>
                    Referencia: {proof.referenceNumber}
                  </Body>
                ) : null}
                <DetailLink
                  title="Ver imagen del comprobante"
                  icon="image-outline"
                  onPress={() => {
                    setProofId(proof.id);
                    setSheet("proof");
                  }}
                />
                {proof.rejectionReason ? (
                  <Body style={detailUI.small}>{proof.rejectionReason}</Body>
                ) : null}
              </View>
            ))}
            {customerRecords
              .filter((item) => item.status === "USED")
              .map((item) => (
                <View key={item.id} style={detailUI.line}>
                  <Body>{item.title}</Body>
                  <Body style={detailUI.small}>
                    {item.usedAt
                      ? eventDate(
                          item.usedAt,
                          billing.order?.scheduling?.timezone,
                        ).day
                      : "Fecha no disponible"}
                  </Body>
                </View>
              ))}
            {order.pickup.garmentCountConfirmed != null ? (
              <Body>
                {order.pickup.garmentCountConfirmed} prendas recibidas
              </Body>
            ) : null}
            {order.delivery.recipientName ? (
              <Body>
                Recibido por {order.delivery.recipientName}
                {order.delivery.recipientRelationship
                  ? " · " + order.delivery.recipientRelationship
                  : ""}
              </Body>
            ) : null}
            {order.pickup.evidencePhotoUri ? (
              <Body>Evidencia de recogida adjunta.</Body>
            ) : null}
            {order.delivery.evidencePhotoUri ? (
              <Body>Evidencia de entrega adjunta.</Body>
            ) : null}
            {!billing.proofs.length &&
            !customerRecords.some((item) => item.status === "USED") &&
            !order.pickup.evidencePhotoUri &&
            !order.delivery.evidencePhotoUri ? (
              <Body muted>
                No hay comprobantes o constancias disponibles para consultar.
              </Body>
            ) : null}
          </View>
        ) : null}
        {sheet === "options" && !closed ? (
          <View style={{ gap: 8 }}>
            <Body style={detailUI.small}>{order.id}</Body>
            <ListItem
              title={
                serverId
                  ? "Reprogramar recogida o entrega"
                  : "Cambiar modalidad o reprogramar"
              }
              icon="calendar-outline"
              onPress={() => {
                setSheet(null);
                navigation.navigate("ClientSchedule", { orderId: order.id });
              }}
            />
            <ListItem
              title="Consultar comprobantes"
              icon="document-text-outline"
              onPress={() => setSheet("documents")}
            />
            <View style={detailUI.line}>
              <ListItem
                title="Cancelar solicitud"
                icon="close-circle-outline"
                onPress={() => {
                  setSheet(null);
                  setCancel(true);
                }}
              />
            </View>
          </View>
        ) : null}
      </BottomSheet>
      <RequestProofPreview
        orderId={serverId}
        proofId={proofId}
        visible={sheet === "proof"}
        onClose={() => setSheet("documents")}
      />
      <RequestCancellationDialog
        order={order}
        serverId={serverId}
        visible={cancel}
        onClose={() => setCancel(false)}
        action={a}
      />
    </Page>
  );
}
