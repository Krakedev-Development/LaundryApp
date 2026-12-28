import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Page } from "../../../components/Page";
import { Badge, Body, Button, Choice, Title, useAction } from "../../../components/ui";
import { Accordion, ListItem, Timeline } from "../../../components/presentation";
import { BottomSheet, ConfirmDialog, FullScreenOverlay } from "../../../components/overlay/OverlayPortal";
import { ServerOrderBilling } from "../../../components/ServerOrderBilling";
import { ServerHandoffCode } from "../../../components/ServerHandoffCode";
import { ServerOrderIncidents } from "../../../components/ServerOrderIncidents";
import { MotionSection } from "../../../design-system/MotionProvider";
import { contentTheme as theme } from "../../../design-system/classic";
import { garmentCount, modeLabels } from "../../../domain/models";
import { useApp } from "../../../store/AppProvider";
import { useLaundryNavigation } from "../../../navigation/useLaundryNavigation";
import type { ScreenProps } from "../../../navigation/routes";
import { mapBackendOrderToDomain, orderService } from "../../../services/orders/orderService";
import { useOrderDetail } from "../model/useOrderDetail";
import { useOrderDriver } from "../model/useOrderDriver";
import { useOrderIncidents } from "../model/useOrderIncidents";
import { activeLeg, calendarDate, canCancel, canReschedule, codeLabel, handoffType, operationalLabel, paymentState, primaryAction } from "../model/detailFlow";
import { AgendaSection, CustomerReceipts, LocalPaymentSection, paymentSummary, ServiceSection } from "./DetailSections";
import { TransferProofForm, type TransferDraft } from "./TransferProofForm";
import { ProofImage } from "./ProofImage";

type Panel = "payment" | "service" | "agenda" | "history" | "code" | "upload" | "proof" | "incident" | "cancel";
const TITLES: Record<Panel, string> = { payment: "Pago", service: "Prendas y servicios", agenda: "Agenda y direcciones", history: "Historial", code: "Código de confirmación", upload: "Subir comprobante", proof: "Comprobante de transferencia", incident: "Incidencia del pedido", cancel: "Cancelar pedido" };
const REASONS = ["Ya no necesito el servicio", "No estaré disponible en el horario", "Me equivoqué al crear la solicitud", "Otro motivo"];

export function RequestDetailScreen({ route }: ScreenProps<"ClientOrderDetail">) {
  const navigation = useLaundryNavigation();
  const { execute } = useApp();
  const data = useOrderDetail(route.params.orderId);
  const incidents = useOrderIncidents(data.serverId);
  const [panel, setPanel] = useState<Panel>();
  const [reason, setReason] = useState("");
  const [proofId, setProofId] = useState<string>();
  const [draft, setDraft] = useState<TransferDraft>({ reference: "" });
  const transaction = useAction();
  const location = useAction();
  const raw = data.raw;
  const tracking = useOrderDriver(data.serverId, raw?.version, !!raw && (raw.legs?.some(leg => !!leg.driver?.userId) || ["HEADING_TO_PICKUP", "OUT_FOR_DELIVERY"].includes(raw.status)));
  const order = data.order;
  const closePanel = () => { if (!transaction.busy) setPanel(undefined); };
  if (!order) return <Page><Body>{data.loading ? "Consultando solicitud..." : data.error || "No encontramos esta solicitud en tu cuenta."}</Body>{!data.loading && data.serverId ? <Button label="Reintentar solicitud" onPress={() => void data.refresh()} /> : null}</Page>;
  const payment = paymentState(raw, data.adjustments, data.proofs, data.billingError || (!data.ready ? "Actualizando" : ""));
  const type = handoffType(order);
  let priority = primaryAction(order, payment, data.ready);
  if (priority === "code" && !data.serverId) priority = undefined;
  if (priority === "track" && !tracking?.isLiveTrackingActive) priority = undefined;
  const currentLeg = activeLeg(order);
  const closingEvent = order.timeline.filter(event => event.status === order.status).at(-1);
  const leg = currentLeg ? order.fulfillmentPlan[currentLeg] : undefined;
  const expired = !!(currentLeg && order.scheduling?.requiresReschedule && order.scheduling.expiredLegs?.includes(currentLeg === "inbound" ? "INBOUND" : "OUTBOUND"));
  const nextTitle = currentLeg === "inbound" ? "Próxima recogida" : leg?.method === "CUSTOMER" ? "Próximo retiro en sede" : "Próxima entrega";
  const primaryLabel = priority === "code" ? codeLabel(type) : priority === "adjustment" ? "Revisar ajuste" : priority === "upload" ? payment.latestProof?.status === "REJECTED" ? "Enviar otro comprobante" : "Subir comprobante" : priority === "pay" ? "Pagar saldo" : "Ver seguimiento";
  const paySummary = paymentSummary(order, raw, payment, data.billingError, !!data.serverId);
  const criticalIncident = incidents.items.find(item => item.status === "OPEN" || item.status === "IN_REVIEW");
  const chat = () => navigation.navigate("Chat", { orderId: data.serverId ?? order.id });
  const openLocation = (address: string) => void location.asyncRun(async () => { await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`); });
  const openPayment = () => {
    setPanel("payment");
    void data.refresh();
  };
  const primaryPress = () => {
    if (priority === "code") setPanel("code");
    else if (priority === "upload") setPanel("upload");
    else if (priority === "track") navigation.navigate("ClientTracking", { orderId: order.id });
    else openPayment();
  };
  const sendProof = () => void transaction.asyncRun(async () => {
    if (!data.serverId || !draft.uri || !draft.valid || !payment.canUpload || !data.ready) throw Error("Revisa el estado del pago y adjunta una imagen válida antes de continuar.");
    const proof = await orderService.uploadTransferProof(data.serverId, draft.uri, draft.reference);
    data.acceptProof(proof);
    setDraft({ reference: "" }); setPanel("payment");
    void data.refresh();
  }, "Comprobante recibido. Puedes revisar su estado aquí.");
  const cancel = () => void transaction.asyncRun(async () => {
    if (!canCancel(order) || !reason) throw Error("Este pedido ya no permite cancelarse o falta indicar el motivo.");
    if (data.serverId) {
      const fresh = await orderService.getOrder(data.serverId);
      if (!canCancel(mapBackendOrderToDomain(fresh))) throw Error("El pedido cambió y ya no permite cancelarse.");
      const updated = await orderService.cancelOrder(data.serverId, reason, fresh.version);
      execute(repo => repo.syncOrdersFromApi([updated]));
      await data.refresh();
    } else execute(repo => repo.cancelOrder(order.id));
    setPanel(undefined);
  }, "Solicitud cancelada.");
  const PanelHost = panel === "cancel" ? ConfirmDialog : panel === "history" && order.timeline.length > 6 ? FullScreenOverlay : BottomSheet;
  const footer = panel === "upload" ? <Button testID="submit-transfer-proof" label={transaction.busy ? "Enviando…" : "Enviar comprobante"} busy={transaction.busy} disabled={!draft.uri || !draft.valid || !payment.canUpload || !data.ready} onPress={sendProof} />
    : panel === "cancel" ? <><Button label="Confirmar cancelación" variant="danger" busy={transaction.busy} disabled={!reason || !canCancel(order)} onPress={cancel} /><Button label="Conservar solicitud" secondary onPress={closePanel} /></> : undefined;
  return <Page contentContainerStyle={{ gap: 14 }}>
    {data.error ? <View accessibilityRole={data.automaticRetry ? undefined : "alert"} accessibilityLiveRegion="polite" style={data.automaticRetry ? styles.paymentNotice : styles.notice}><Body>{data.error}</Body>{!data.automaticRetry ? <Button label="Actualizar solicitud" secondary onPress={() => void data.refresh()} /> : null}</View> : null}
    {location.feedback}
    <MotionSection><View style={styles.summary}>
      <Body muted>Pedido {order.id} · {modeLabels[order.fulfillmentPlan.mode]}</Body>
      <Title style={styles.status}>{operationalLabel(order)}</Title>
      {leg ? <View style={styles.next}>
        <Body style={styles.nextTitle}>{expired ? "Horario por reprogramar" : nextTitle}</Body>
        <Body style={styles.appointment}>{expired ? "La sede debe coordinar una nueva franja." : `${calendarDate(leg.scheduledDate)}${leg.timeSlotText ? ` · ${leg.timeSlotText}` : ""}`}</Body>
        <Body>{leg.method === "CUSTOMER" ? order.facilityName : leg.addressFull || "Dirección por confirmar"}</Body>
        {leg.method === "CUSTOMER" && (raw?.facility?.address || leg.addressFull) ? <Button label="Ver ubicación de la sede" icon="location-outline" secondary onPress={() => openLocation(raw?.facility?.address || leg.addressFull)} /> : null}
        {tracking?.assignedDriver?.name ? <Body muted>Chofer: {tracking.assignedDriver.name}{tracking.assignedDriver.vehicle ? ` · ${tracking.assignedDriver.vehicle}` : ""}{tracking.assignedDriver.plate ? ` · ${tracking.assignedDriver.plate}` : ""}</Body> : null}
        {tracking?.isLiveTrackingActive && priority !== "track" ? <Button label="Ver seguimiento" secondary onPress={() => navigation.navigate("ClientTracking", { orderId: order.id })} /> : null}
      </View> : <Body>{order.status === "CANCELLED" ? "La solicitud fue cancelada." : closingEvent?.description || "El servicio finalizó. Consulta el historial y las constancias."}</Body>}
      {priority ? <Button testID="request-primary-action" label={primaryLabel} onPress={primaryPress} /> : null}
      {payment.pendingProof && !["CANCELLED", "COMPLETED", "CLOSED"].includes(order.status) ? <View style={styles.paymentNotice}><Badge>Comprobante en revisión</Badge><Body muted>La sede está verificando tu transferencia.</Body><Button label="Ver comprobante" secondary onPress={() => { setProofId(payment.pendingProof!.id); setPanel("proof"); }} /></View> : null}
    </View></MotionSection>
    {criticalIncident || incidents.error ? <View style={styles.notice}>
      <Body style={styles.nextTitle}>{incidents.error ? "Incidencias por consultar" : "Novedad en tu pedido"}</Body>
      <Body>{incidents.error || "La sede registró una incidencia. Revisa la información y las opciones de ayuda."}</Body>
      <Button label="Ver incidencia" secondary onPress={() => setPanel("incident")} />
    </View> : null}
    <View style={styles.sections}>
      <ListItem title="Pago" subtitle={paySummary} icon="wallet-outline" onPress={openPayment} />
      <ListItem title="Prendas y servicios" subtitle={order.items.length ? `${garmentCount(order)} prendas · ${order.items[0].serviceType}` : order.weightTierName || (order.pricingModel === "PER_WEIGHT" ? "Servicio por peso" : "Prendas por confirmar")} icon="shirt-outline" onPress={() => setPanel("service")} />
      <ListItem title="Agenda y direcciones" subtitle={order.fulfillmentPlan.mode === "HOME_STORE" ? "Recogida a domicilio y retiro en sede" : "Direcciones de recogida y entrega"} icon="calendar-outline" onPress={() => setPanel("agenda")} />
      <ListItem title="Historial" subtitle={order.timeline.at(-1)?.title || "Consulta los hitos del pedido"} icon="time-outline" onPress={() => setPanel("history")} />
    </View>
    <View style={styles.sections}><Accordion title="Ayuda y opciones" appearance="list">
      <Button label="Chatear con la sede" icon="chatbubble-outline" secondary onPress={chat} />
      {canReschedule(order) && data.ready ? <Button label="Reprogramar salida" icon="calendar-outline" secondary onPress={() => navigation.navigate("ClientSchedule", { orderId: order.id })} /> : null}
      {canCancel(order) ? <Button label="Cancelar pedido" icon="close-circle-outline" secondary onPress={() => setPanel("cancel")} /> : null}
      {incidents.items.length || incidents.error ? <Button label="Ver incidencias" secondary onPress={() => setPanel("incident")} /> : null}
    </Accordion></View>
    <PanelHost title={panel ? TITLES[panel] : "Detalle"} visible={!!panel} onClose={closePanel} footer={footer} dismissible={!transaction.busy}>
      {panel === "payment" ? data.serverId ? <ServerOrderBilling data={data} primary={priority} onUpload={() => setPanel("upload")} onViewProof={id => { setProofId(id); setPanel("proof"); }} /> : <LocalPaymentSection order={order} /> : null}
      {panel === "service" ? <ServiceSection order={order} notes={raw?.notes} /> : null}
      {panel === "agenda" ? <AgendaSection order={order} onLocation={openLocation} /> : null}
      {panel === "history" ? <>
        {order.timeline.length ? <Timeline events={order.timeline} /> : <Body>El historial todavía no está disponible.</Body>}
        {data.serverId ? <CustomerReceipts id={data.serverId} timezone={order.scheduling?.timezone} /> : order.handoffs.filter(h => h.status === "USED" && ["CUSTOMER_TO_DRIVER", "DRIVER_TO_CUSTOMER", "FACILITY_TO_CUSTOMER"].includes(h.type)).map(h => <Body key={h.id}>{h.title} · {h.usedAt}</Body>)}
      </> : null}
      {panel === "incident" ? <ServerOrderIncidents data={incidents} onOpenChat={chat} /> : null}
      {panel === "proof" && data.serverId && proofId ? <ProofImage orderId={data.serverId} proofId={proofId} /> : null}
      {panel === "upload" ? <TransferProofForm draft={draft} onChange={setDraft} busy={transaction.busy} canSubmit={payment.canUpload && data.ready} feedback={transaction.feedback} /> : null}
      {panel === "code" ? type && data.ready ? data.serverId ? <ServerHandoffCode key={`${data.serverId}:${type}`} orderId={data.serverId} type={type} title={codeLabel(type)} triggerLabel={codeLabel(type)} description={type === "CUSTOMER_TO_DRIVER" ? "Muestra el código al chofer para confirmar la recogida." : type === "FACILITY_TO_CUSTOMER" ? "Muestra el código al personal de la sede para retirar tu ropa." : "Muestra el código al chofer para confirmar la entrega."} requestOnOpen /> : <Body>No hay un código disponible para esta etapa.</Body> : <Body>El estado del pedido cambió. Actualiza el detalle para consultar la acción disponible.</Body> : null}
      {panel === "cancel" ? <View style={{ gap: 12 }}><Body>Se cancelará la solicitud y se liberarán sus reservas activas. Indica el motivo para continuar.</Body>{REASONS.map(value => <Choice key={value} label={value} selected={reason === value} onPress={() => setReason(value)} />)}{transaction.feedback}</View> : null}
    </PanelHost>
  </Page>;
}

const styles = StyleSheet.create({
  summary: { gap: 12 },
  status: { fontSize: 27, lineHeight: 35, color: theme.colors.primary },
  next: { padding: 14, gap: 8, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, ...theme.shadow.subtle },
  nextTitle: { fontWeight: "700", color: theme.colors.primary },
  appointment: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  sections: { borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface, overflow: "hidden" },
  notice: { padding: 14, gap: 10, borderRadius: theme.radius.lg, backgroundColor: theme.colors.warningSoft },
  paymentNotice: { gap: 8 },
});
