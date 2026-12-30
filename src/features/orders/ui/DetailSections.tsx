import { useEffect, useState } from "react";
import { View } from "react-native";
import { Body, Button, Title, useAction } from "../../../components/ui";
import { money, type Order } from "../../../domain/models";
import { weightRestrictions } from "../../../domain/catalog";
import { useApp } from "../../../store/AppProvider";
import { orderService, type HandoffReceipt, type BackendOrderDetails } from "../../../services/orders/orderService";
import { calendarDate } from "../model/detailFlow";

export function ServiceSection({ order, notes }: { order: Order; notes?: string | null }) {
  return <View style={{ gap: 14 }}>
    {order.weightTierName || order.pricingModel === "PER_WEIGHT" ? <Title>{order.weightTierName || "Servicio por peso"}</Title> : null}
    {order.items.map(item => <View key={item.id} style={{ gap: 4 }}><Body>{item.quantity} × {item.garmentType}</Body><Body muted>{item.serviceType}{item.notes ? ` · ${item.notes}` : ""}</Body></View>)}
    {!order.items.length ? <Body>{order.pricingModel === "PER_WEIGHT" ? "El servicio se calcula por peso." : "El listado de prendas no está disponible."}</Body> : null}
    {order.extras.map(extra => <Body key={extra.id}>{extra.name}{extra.description ? ` · ${extra.description}` : ""}</Body>)}
    {notes ? <Body>Indicaciones: {notes}</Body> : null}
    {order.pricingModel === "PER_WEIGHT" ? weightRestrictions.map(item => <Body key={item.id}>{item.text}</Body>) : null}
  </View>;
}
const LEG_STATES: Record<string, string> = { PENDING: "Por confirmar", SCHEDULED: "Programada", IN_PROGRESS: "En curso", AWAITING_HANDOFF: "Esperando confirmación", COMPLETED: "Completada", CANCELLED: "Cancelada" };
export function AgendaSection({ order, onLocation }: { order: Order; onLocation(address: string): void }) {
  return <View style={{ gap: 22 }}>
    {(["inbound", "outbound"] as const).map(kind => {
      const leg = order.fulfillmentPlan[kind];
      return <View key={kind} style={{ gap: 8 }}>
        <Title>{kind === "inbound" ? "Recogida" : leg.method === "CUSTOMER" ? "Retiro en sede" : "Entrega"}</Title>
        <Body>{LEG_STATES[leg.status] || "Estado por confirmar"}</Body>
        <Body>{calendarDate(leg.scheduledDate)}{leg.timeSlotText ? ` · ${leg.timeSlotText}` : ""}</Body>
        <Body>{leg.method === "CUSTOMER" ? order.facilityName : "A domicilio"}</Body>
        <Body>{leg.addressFull || "Dirección por confirmar"}</Body>
        {leg.addressFull ? <Button label="Ver ubicación" secondary icon="location-outline" onPress={() => onLocation(leg.addressFull)} /> : null}
      </View>;
    })}
    <Body muted>{order.scheduling?.timezone === "America/Guayaquil" ? "Horarios de Ecuador continental." : order.scheduling?.timezone ? `Horarios de la sede: ${order.scheduling.timezone}` : "Consulta con la sede si necesitas confirmar la zona horaria de la cita."}</Body>
  </View>;
}
const RECEIPTS: Record<string, string> = { CUSTOMER_TO_DRIVER: "Recogida confirmada", DRIVER_TO_CUSTOMER: "Entrega confirmada", FACILITY_TO_CUSTOMER: "Retiro en sede confirmado" };
export function CustomerReceipts({ id, timezone = "America/Guayaquil" }: { id: string; timezone?: string }) {
  const [items, setItems] = useState<HandoffReceipt[]>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    void orderService.listHandoffs(id).then(rows => {
      if (!Array.isArray(rows)) throw Error("Constancias no disponibles");
      if (active) setItems(rows.filter(row => row.status === "USED" && !!RECEIPTS[row.type]));
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [id, retry]);
  return <View style={{ gap: 10 }}><Title>Constancias de recogida y entrega</Title>
    {error ? <><Body>No pudimos consultar las constancias.</Body><Button label="Actualizar constancias" secondary onPress={() => setRetry(v => v + 1)} /></> : !items ? <Body>Consultando constancias...</Body> : !items.length ? <Body muted>No hay constancias disponibles.</Body> : null}
    {items?.map(item => <View key={item.id} style={{ gap: 4 }}>
      <Body>{RECEIPTS[item.type]}</Body>
      {item.usedAt && Number.isFinite(Date.parse(item.usedAt)) ? <Body muted>{new Date(item.usedAt).toLocaleString("es-EC", { timeZone: timezone })}</Body> : null}
      {item.receivedCount !== null && item.receivedCount !== undefined ? <Body>{item.receivedCount} prendas recibidas</Body> : null}
    </View>)}
  </View>;
}
export function LocalPaymentSection({ order }: { order: Order }) {
  const { execute } = useApp();
  const action = useAction();
  return <View style={{ gap: 12 }}>
    <Title>{["ESTIMATED", "PENDING_WEIGHT"].includes(order.pricingStatus) ? "Total estimado" : "Total"} · {order.pricingStatus === "PENDING_WEIGHT" ? "Por determinar" : money(order.pricing.total)}</Title>
    <Body>Método: {order.paymentMethod}</Body>
    {action.feedback}
    {order.adjustments.map(adj => <View key={adj.id} style={{ gap: 8 }}><Body>{adj.description} · {money(adj.amountDifference)}</Body>
      {adj.status === "PENDING_CUSTOMER" ? <View style={{ gap: 8 }}>{[true, false].map(approve => <Button key={String(approve)} label={approve ? "Aprobar ajuste" : "Rechazar ajuste"} secondary={!approve} onPress={() => action.run(() => execute(repo => repo.approveAdjustment(order.id, adj.id, approve)))} />)}</View> : <Body>{adj.status === "APPROVED" ? "Aplicado" : "Rechazado"}</Body>}
    </View>)}
    {order.pricingModel === "PER_WEIGHT" && order.pricingStatus === "CALCULATED" && order.paymentStatus !== "PAGADO" ? <>
      <Body>{order.weightLb !== undefined ? `Peso certificado: ${order.weightLb} lb` : "Peso certificado no disponible"}</Body>
      <Button label="Confirmar peso y pagar con billetera" onPress={() => action.run(() => execute(repo => repo.confirmWeightAndPay(order.id)))} />
      <Button label="Confirmar peso y pagar con tarjeta" secondary onPress={() => action.run(() => execute(repo => repo.confirmWeightAndPay(order.id, "Tarjeta")))} />
    </> : null}
  </View>;
}
export function paymentSummary(order: Order, raw: BackendOrderDetails | undefined, billing: { due?: number; pendingProof?: unknown; pendingAdjustment: boolean; latestProof?: { status: string } }, error: string, server: boolean) {
  if (error) return "Estado del pago por actualizar";
  if (server && !raw) return "Consultando pago...";
  if (order.paymentStatus === "REEMBOLSADO") return "Reembolsado";
  if (billing.pendingProof) return "Comprobante en revisión";
  if (billing.pendingAdjustment) return "Ajuste pendiente de aprobación";
  if (billing.latestProof?.status === "REJECTED") return `Comprobante rechazado${billing.due !== undefined ? ` · Saldo ${money(billing.due)}` : ""}`;
  if (order.pricingStatus === "PENDING_WEIGHT") return "Valor por determinar en planta";
  if (billing.due !== undefined && billing.due > 0) return `Saldo pendiente · ${money(billing.due)}`;
  if (order.paymentStatus === "PAGADO") return `Pagado · ${money(order.pricing.total)}`;
  return `${order.pricingStatus === "ESTIMATED" ? "Total estimado" : "Total"} · ${money(order.pricing.total)}`;
}
