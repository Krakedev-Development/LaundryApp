import { View } from "react-native";
import { Badge, Body, Button, Title, useAction } from "../../../components/ui";
import { money, pricingLabels } from "../../../domain/models";
import { orderService } from "../../../services/orders/orderService";
import type { OrderDetailData } from "../model/useOrderDetail";
import { paymentState, valueOf } from "../model/detailFlow";

export function ServerOrderBilling({ data, onUpload, onViewProof, primary }: {
  data: OrderDetailData; onUpload(): void; onViewProof(id: string): void; primary?: string;
}) {
  const action = useAction();
  const { order, raw, serverId, adjustments, proofs, billingError, refresh, ready } = data;
  if (!order) return null;
  if (!raw) return <><Body>{billingError || "Consultando pago..."}</Body>{billingError ? <Button label="Actualizar pago" secondary onPress={() => void refresh()} /> : null}</>;
  const payment = paymentState(raw, adjustments, proofs, billingError || (!ready ? "Actualizando" : ""));
  const estimated = ["ESTIMATED", "PENDING_WEIGHT"].includes(raw?.pricingStatus ?? order.pricingStatus);
  const amount = (v: unknown) => valueOf(v) === undefined ? "Por confirmar" : money(Number(v));
  const pay = () => void action.asyncRun(async () => {
    if (!raw || !serverId || !payment.canPay) throw Error("Actualiza el pago antes de continuar.");
    try { await orderService.payOrder(serverId, raw.version); }
    finally { await refresh(); }
  }, "Pago registrado.");
  return <View style={{ gap: 14 }}>
    {billingError ? <><Body>{billingError}</Body><Button label="Actualizar pago" secondary onPress={() => void refresh()} /></> : null}
    {action.feedback}
    {!payment.pendingProof ? <Badge>{raw.paymentStatus === "REFUNDED" ? "Reembolsado" : raw.paymentStatus === "PAID" && payment.due === 0 ? "Pagado" : "Pago pendiente"}</Badge> : null}
    <Body>Método: {raw?.paymentMethodKind === "TRANSFER" ? "Transferencia bancaria" : raw?.paymentMethodKind === "WALLET" ? "Billetera Laundry" : raw?.paymentMethodKind === "CARD" ? "Tarjeta" : "Por confirmar"}</Body>
    <Title>{estimated ? "Total estimado" : "Total"} · {raw?.pricingStatus === "PENDING_WEIGHT" ? "Por determinar" : amount(raw?.total)}</Title>
    <Body muted>{pricingLabels[order.pricingStatus]}</Body>
    <Title>Desglose</Title>
    {([
      ["Prendas y servicio", raw?.itemsSubtotal], ["Extras", raw?.extrasTotal], ["Promoción", raw?.discount],
      ["Beneficio de membresía", raw?.membershipDiscount], ["Envío", raw?.logisticsFee], ["Impuestos", raw?.tax],
    ] as const).map(([label, value]) => <View key={label} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
      <Body>{label}</Body><Body>{(label === "Promoción" || label === "Beneficio de membresía") && valueOf(value) !== undefined ? "−" : ""}{amount(value)}</Body>
    </View>)}
    <Body>Importe pagado: {amount(raw?.amountPaid)}</Body>
    {payment.due !== undefined && payment.due > 0 ? <View testID="amount_due"><Body>Saldo pendiente: {amount(raw.amountDue)}</Body></View> : payment.due === undefined ? <Body>Saldo por confirmar</Body> : null}
    {order.pricingModel === "PER_WEIGHT" ? <>
      <Title>Pesaje</Title>
      <Body>{order.weightLb !== undefined ? `Peso certificado: ${order.weightLb} lb` : order.pricingStatus === "PENDING_WEIGHT" ? "Pendiente de pesaje en planta" : "El peso certificado no está disponible en este detalle."}</Body>
      {order.estimatedWeightLb !== undefined ? <Body muted>Peso estimado contratado: {order.estimatedWeightLb} lb</Body> : null}
    </> : null}
    {adjustments.length ? <Title>Ajustes del precio</Title> : null}
    {adjustments.map(adjustment => <View key={adjustment.id} testID={`adjustment_${adjustment.id}`} style={{ gap: 8 }}>
      <Body>{adjustment.customerMessage}</Body>
      <Body>{valueOf(adjustment.amountDifference)! > 0 ? "+" : "−"}{amount(Math.abs(Number(adjustment.amountDifference)))} · {adjustment.status === "PENDING_CUSTOMER" ? "Pendiente de tu aprobación" : adjustment.status === "APPROVED" ? "Aplicado" : "Rechazado"}</Body>
      {adjustment.status === "PENDING_CUSTOMER" && raw.status === "CUSTOMER_APPROVAL_PENDING" ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {[true, false].map(approve => <Button key={String(approve)} label={approve ? "Aprobar ajuste" : "Rechazar ajuste"} secondary={!approve} busy={action.busy} disabled={!ready || !!billingError} onPress={() => void action.asyncRun(async () => {
          try { await orderService.decideAdjustment(serverId!, adjustment.id, approve, raw.version); }
          finally { await refresh(); }
        }, approve ? "Ajuste aprobado." : "Ajuste rechazado.")} />)}
      </View> : null}
    </View>)}
    {raw?.paymentMethodKind === "TRANSFER" ? <Title>Pago por transferencia</Title> : null}
    {raw.paymentMethodKind === "TRANSFER" && !proofs.length ? <Body>{billingError ? "Estado del comprobante por confirmar" : "Comprobante pendiente"}</Body> : null}
    {proofs.map(proof => <View key={proof.id} style={{ gap: 8 }}>
      <Badge>{proof.status === "PENDING_REVIEW" ? "Comprobante en revisión" : proof.status === "APPROVED" ? "Transferencia aprobada" : "Comprobante rechazado"}</Badge>
      <Body>Importe del comprobante: {amount(proof.amount)}{proof.referenceNumber ? ` · Ref. ${proof.referenceNumber}` : ""}</Body>
      {proof.status === "REJECTED" && proof.rejectionReason ? <Body>Motivo: {proof.rejectionReason}</Body> : null}
      <Button label="Ver comprobante" secondary onPress={() => onViewProof(proof.id)} />
    </View>)}
    {payment.pendingProof ? <Body muted>{["CANCELLED", "COMPLETED", "CLOSED"].includes(raw.status) ? "El pedido está cerrado. Este comprobante forma parte de su historial." : "Comprobante recibido. Puedes revisar su estado aquí. No necesitas realizar otro pago mientras la sede lo revisa."}</Body> : null}
    {payment.pendingAdjustment ? <Body>Revisa los ajustes antes de realizar otro pago.</Body> : null}
    {payment.canUpload ? <Button label={payment.latestProof?.status === "REJECTED" ? "Enviar otro comprobante" : "Subir comprobante"} secondary={primary === "upload"} onPress={onUpload} /> : null}
    {payment.canPay ? <Button label="Pagar con billetera" secondary={raw?.paymentMethodKind === "TRANSFER"} busy={action.busy} onPress={pay} /> : null}
  </View>;
}
