import type { ReactNode } from "react";
import { View } from "react-native";
import { contentColors, Badge, Body, Button, Card, Field, Title  } from "./ui";
import { PhotoAttachment } from "./PhotoAttachment";
import { money } from "../domain/models";
import { paymentControlsOpen } from "../features/orders/model/detailPresentation";
import {
  useOrderBilling,
  type OrderBilling,
} from "../features/orders/model/useOrderBilling";
const amount = (v: string | number | undefined | null) => Number(v) || 0;

export function ServerOrderBilling({ orderId }: { orderId: string }) {
  const billing = useOrderBilling(orderId);
  return <OrderBillingPanel billing={billing} />;
}
export function OrderBillingPanel({
  billing,
  onSummary,
  onPayment,
  compact = false,
  hideTitle = false,
  children,
}: {
  billing: OrderBilling;
  onSummary?(): void;
  onPayment?(): void;
  compact?: boolean;
  hideTitle?: boolean;
  children?: ReactNode;
}) {
  const {
    order,
    adjustments,
    proofs: transferProofs,
    error: paymentError,
    action: a,
    proofUri,
    setProofUri,
    referenceNumber,
    setReferenceNumber,
    load,
    decide,
    pay,
    submitProof,
  } = billing;
  if (!order)
    return (
      <Card style={{ gap: 10, shadowOpacity: 0, elevation: 0 }}>
        <Title>Pago del pedido</Title>
        <Body>{paymentError || "Consultando el pago del pedido…"}</Body>
        {paymentError ? (
          <Button
            label="Actualizar pago"
            busy={a.busy || billing.refreshing}
            onPress={() => void a.asyncRun(load)}
          />
        ) : null}
      </Card>
    );
  const pending = !paymentControlsOpen(order.status)
    ? []
    : adjustments.filter((x) => x.status === "PENDING_CUSTOMER");
  const decided = adjustments.filter((x) => x.status !== "PENDING_CUSTOMER");
  const due = amount(order.amountDue),
    paid = amount(order.amountPaid),
    total = amount(order.total);
  const dueKnown =
    order.amountDue != null && Number.isFinite(Number(order.amountDue));
  const totalKnown =
    order.total != null && Number.isFinite(Number(order.total));
  const canPay = dueKnown && due > 0 && paymentControlsOpen(order.status);
  const transfer = order.paymentMethodKind === "TRANSFER";
  const pendingProof = transferProofs.find(
    (proof) => proof.status === "PENDING_REVIEW",
  );
  const latestProof = pendingProof ?? transferProofs[0];
  const canPayWithWallet = canPay && !pendingProof && !paymentError;
  const canUploadProof =
    canPay &&
    !paymentError &&
    (!latestProof || latestProof.status === "REJECTED");
  const hasIncidentDiscount = adjustments.some(
    (x) => x.type === "INCIDENT_DISCOUNT",
  );
  return (
    <Card style={{ gap: 12, shadowOpacity: 0, elevation: 0 }}>
      {!hideTitle ? (
        <Title style={{ fontSize: 17, fontWeight: "600" }}>
          Pago del pedido
        </Title>
      ) : null}
      {children}
      <Body muted>
        {order.pricingStatus === "PENDING_WEIGHT"
          ? "Importe por determinar en planta"
          : order.pricingStatus === "ESTIMATED"
            ? "Valor estimado"
            : "Total registrado"}
      </Body>
      <Body style={{ fontSize: 29, lineHeight: 36, fontWeight: "600" }}>
        {order.pricingStatus === "PENDING_WEIGHT"
          ? "Por calcular"
          : totalKnown
            ? money(total)
            : "Importe no disponible"}
      </Body>
      {!latestProof && (
        <Badge>
          {order.pricingStatus === "PENDING_WEIGHT"
            ? "Pendiente de pesaje"
            : dueKnown && due <= 0 && order.paymentStatus === "PAID"
              ? "Pagado"
              : dueKnown && due > 0
                ? "Saldo pendiente"
                : "Estado de pago no disponible"}
        </Badge>
      )}
      {a.feedback}
      {billing.adjustmentsError ? (
        <Body>{billing.adjustmentsError}</Body>
      ) : null}
      {paymentError ? (
        <View style={{ gap: 8 }}>
          <Body>{paymentError}</Body>
          <Button
            label="Actualizar pago"
            busy={a.busy}
            onPress={() => void a.asyncRun(load)}
          />
        </View>
      ) : null}

      {order.status === "CUSTOMER_APPROVAL_PENDING" && pending.length > 0 && (
        <Body muted>
          La sede encontró cambios en el precio de tu solicitud. Revisa cada
          uno: lo que rechaces no se cobra.
        </Body>
      )}
      {compact && pending.length ? (
        <Body>Hay {pending.length} ajustes que requieren tu aprobación.</Body>
      ) : null}
      {(compact ? [] : pending).map((x) => (
        <View key={x.id} testID={`adjustment_${x.id}`} style={{ gap: 8 }}>
          <Body>{x.customerMessage}</Body>
          <Badge>
            {amount(x.amountDifference) > 0 ? "+" : "-"}
            {money(Math.abs(amount(x.amountDifference)))}
          </Badge>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Button
              label="Aprobar"
              busy={a.busy}
              onPress={() => void decide(x, true)}
            />
            <Button
              label="Rechazar"
              secondary
              busy={a.busy}
              onPress={() => void decide(x, false)}
            />
          </View>
        </View>
      ))}
      {(onSummary ? [] : decided).map((x) => {
        const isIncident = x.type === "INCIDENT_DISCOUNT";
        return (
          <View
            key={x.id}
            style={{
              gap: 4,
              padding: isIncident ? 10 : 0,
              borderRadius: isIncident ? 10 : 0,
              backgroundColor: isIncident ? contentColors.successSoft : "transparent",
            }}
          >
            {isIncident ? <Badge>Descuento por incidencia</Badge> : null}
            <Body muted={!isIncident}>
              {x.customerMessage} · {amount(x.amountDifference) > 0 ? "+" : "-"}
              {money(Math.abs(amount(x.amountDifference)))} ·{" "}
              {x.status === "APPROVED" ? "Aplicado" : "Rechazado"}
            </Body>
          </View>
        );
      })}

      {hasIncidentDiscount ? (
        <View style={{ gap: 4 }}>
          {paid > total ? (
            <Body muted>
              Como tu pedido ya estaba pagado, la diferencia de{" "}
              {money(paid - total)} se acreditó a tu billetera.
            </Body>
          ) : null}
        </View>
      ) : null}

      {latestProof ? (
        <View style={{ gap: 6 }}>
          <Badge>
            {latestProof.status === "PENDING_REVIEW"
              ? "Comprobante en verificación"
              : latestProof.status === "APPROVED"
                ? "Transferencia aprobada"
                : "Comprobante rechazado"}
          </Badge>
          <Body muted>
            Monto enviado: {money(amount(latestProof.amount))}
            {latestProof.referenceNumber
              ? ` · Ref. ${latestProof.referenceNumber}`
              : ""}
          </Body>
          {latestProof.status === "REJECTED" && latestProof.rejectionReason ? (
            <Body style={{ color: contentColors.danger }}>
              Motivo: {latestProof.rejectionReason}. Sube un nuevo comprobante
              para verificar tu pago.
            </Body>
          ) : null}
        </View>
      ) : null}

      {canPay && (
        <View testID={compact ? "amount_due" : undefined} style={{ gap: 10 }}>
          <Body>
            Saldo pendiente: <Body>{money(due)}</Body>
          </Body>
          {!compact && transfer && canUploadProof ? (
            <View style={{ gap: 10 }}>
              <Body muted>
                Adjunta la foto del comprobante de transferencia bancaria para
                que el administrador o supervisor verifique tu pago.
              </Body>
              <Field
                label="Número de referencia (opcional)"
                value={referenceNumber}
                onChangeText={setReferenceNumber}
                placeholder="Ej. 12345678"
              />
              <PhotoAttachment
                label="comprobante de transferencia"
                uri={proofUri}
                onChange={setProofUri}
              />
              <Button
                label="Enviar comprobante"
                busy={a.busy}
                disabled={!proofUri}
                onPress={() => void submitProof()}
              />
            </View>
          ) : transfer && latestProof?.status === "PENDING_REVIEW" ? (
            <Body muted>
              Tu comprobante está siendo revisado por la sede. Te avisaremos
              cuando termine la verificación. No necesitas realizar otro pago
              mientras esté en revisión.
            </Body>
          ) : null}
          {!compact && canPayWithWallet ? (
            <Button
              label="Pagar con billetera"
              secondary={transfer}
              busy={a.busy}
              onPress={() => void pay()}
            />
          ) : null}
        </View>
      )}
      {onPayment && (canPay || pending.length) ? (
        <Button
          label="Consultar pago y ajustes"
          secondary
          onPress={onPayment}
        />
      ) : null}
      {onSummary ? (
        <Button
          label="Ver resumen de valor"
          secondary
          icon="receipt-outline"
          onPress={onSummary}
        />
      ) : null}
    </Card>
  );
}
