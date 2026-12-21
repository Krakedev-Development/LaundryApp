import { contentColors } from "./ui";
import { useIsFocused } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Badge, Body, Button, Card, Field, Title, useAction } from "./ui";
import { PhotoAttachment } from "./PhotoAttachment";
import { money } from "../domain/models";
import { useApp } from "../store/AppProvider";
import {
  orderService,
  type BackendOrderDetails,
  type PriceAdjustment,
  type TransferProof,
} from "../services/orders/orderService";

// Refresco mientras el detalle está abierto: la sede puede registrar ajustes en cualquier momento.
const REFRESH_MS = 20_000;
const CLOSED = ["CANCELLED", "COMPLETED"];

const amount = (v: string | number | undefined | null) => Number(v) || 0;

/**
 * Ajustes de precio, descuentos por incidencia y pagos de una solicitud del servidor:
 * el cliente aprueba/rechaza ajustes al alza, ve descuentos aplicados y sube su comprobante de transferencia.
 */
export function ServerOrderBilling({ orderId }: { orderId: string }) {
  const { execute } = useApp();
  const focused = useIsFocused();
  const a = useAction();
  const [order, setOrder] = useState<BackendOrderDetails | null>(null);
  const [adjustments, setAdjustments] = useState<PriceAdjustment[]>([]);
  const [transferProofs, setTransferProofs] = useState<TransferProof[]>([]);
  const [paymentError, setPaymentError] = useState("");
  const [proofUri, setProofUri] = useState<string | undefined>();
  const [referenceNumber, setReferenceNumber] = useState("");
  const executeRef = useRef(execute);
  executeRef.current = execute;

  const load = useCallback(async () => {
    try {
      const [detail, rows] = await Promise.all([
        orderService.getOrder(orderId),
        orderService.listAdjustments(orderId).catch(() => [] as PriceAdjustment[]),
      ]);
      if (!detail || typeof detail !== "object" || Array.isArray(detail) || !detail.id)
        throw new Error("Detalle no disponible.");
      // El detalle incluye evidencia y saldo de la misma lectura del servidor.
      const proofs = Array.isArray(detail.transferProofs)
        ? detail.transferProofs
        : await orderService.listOrderTransferProofs(orderId);
      if (!Array.isArray(proofs)) throw new Error("Comprobantes no disponibles.");
      setOrder(detail);
      setAdjustments(Array.isArray(rows) ? rows : []);
      setTransferProofs(proofs);
      setPaymentError("");
      executeRef.current((repo) => repo.syncOrdersFromApi([detail]));
    } catch (error) {
      setPaymentError("No pudimos consultar el estado del pago. Actualiza antes de intentar pagar.");
      throw error;
    }
  }, [orderId]);

  useEffect(() => {
    if (!focused) return;
    void load().catch(() => {});
    const timer = setInterval(() => void load().catch(() => {}), REFRESH_MS);
    return () => clearInterval(timer);
  }, [focused, load]);

  if (!order) return paymentError ? (
    <Card style={{ gap: 12 }}><Title>Pagos y ajustes</Title><Body>{paymentError}</Body>
      <Button label="Actualizar pago" busy={a.busy} onPress={() => void a.asyncRun(load)} />
    </Card>
  ) : null;
  const pending = adjustments.filter((x) => x.status === "PENDING_CUSTOMER");
  const decided = adjustments.filter((x) => x.status !== "PENDING_CUSTOMER");
  const due = amount(order.amountDue);
  const paid = amount(order.amountPaid);
  const total = amount(order.total);
  const canPay = due > 0 && !CLOSED.includes(order.status);
  const transfer = order.paymentMethodKind === "TRANSFER";
  const pendingProof = transferProofs.find((proof) => proof.status === "PENDING_REVIEW");
  const latestProof = pendingProof ?? transferProofs[0];
  const canPayWithWallet = canPay && !pendingProof && !paymentError;
  const hasIncidentDiscount = adjustments.some((x) => x.type === "INCIDENT_DISCOUNT");
  const canUploadProof =
    canPay && !paymentError &&
    (!latestProof || latestProof.status === "REJECTED");

  const decide = (adjustment: PriceAdjustment, approve: boolean) =>
    a.asyncRun(async () => {
      await orderService.decideAdjustment(orderId, adjustment.id, approve, order.version);
      await load();
    }, approve ? "Ajuste aprobado." : "Ajuste rechazado: no se cobrará.");

  const pay = () =>
    a.asyncRun(async () => {
      if (pendingProof || paymentError) throw new Error(paymentError || "Espera la revisión del comprobante antes de pagar con billetera.");
      await orderService.payOrder(orderId, order.version);
      await load();
    }, "Pago registrado.");

  const submitProof = () =>
    a.asyncRun(async () => {
      if (!proofUri) {
        throw new Error("Adjunta la imagen del comprobante primero.");
      }
      const proof = await orderService.uploadTransferProof(orderId, proofUri, referenceNumber);
      setTransferProofs((current) => [proof, ...current.filter((item) => item.id !== proof.id)]);
      setProofUri(undefined);
      setReferenceNumber("");
      await load();
    }, "Comprobante enviado. La sede lo revisará pronto.");

  if (!pending.length && !decided.length && !canPay && !transferProofs.length) return null;

  return (
    <Card style={{ gap: 12 }}>
      <Title>Pagos y ajustes</Title>
      {a.feedback}
      {paymentError ? <View style={{ gap: 8 }}><Body>{paymentError}</Body>
        <Button label="Actualizar pago" busy={a.busy} onPress={() => void a.asyncRun(load)} />
      </View> : null}

      {order.status === "CUSTOMER_APPROVAL_PENDING" && pending.length > 0 && (
        <Body muted>
          La sede encontró cambios en el precio de tu solicitud. Revisa cada uno: lo que rechaces no
          se cobra.
        </Body>
      )}
      {pending.map((x) => (
        <View key={x.id} testID={`adjustment_${x.id}`} style={{ gap: 8 }}>
          <Body>{x.customerMessage}</Body>
          <Badge>
            {amount(x.amountDifference) > 0 ? "+" : "-"}
            {money(Math.abs(amount(x.amountDifference)))}
          </Badge>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Button label="Aprobar" busy={a.busy} onPress={() => void decide(x, true)} />
            <Button label="Rechazar" secondary busy={a.busy} onPress={() => void decide(x, false)} />
          </View>
        </View>
      ))}
      {decided.map((x) => {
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
            {isIncident ? (
              <Badge>Descuento por incidencia</Badge>
            ) : null}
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
          <Body>
            Total actualizado del pedido: <Body>{money(total)}</Body>
          </Body>
          {paid > total ? (
            <Body muted>
              Como tu pedido ya estaba pagado, la diferencia de {money(paid - total)} se acreditó a
              tu billetera.
            </Body>
          ) : null}
        </View>
      ) : null}

      {latestProof ? (
        <View style={{ gap: 6, padding: 10, borderRadius: 10, backgroundColor: "#F8FAFC" }}>
          <Badge>
            {latestProof.status === "PENDING_REVIEW"
              ? "Comprobante en verificación"
              : latestProof.status === "APPROVED"
                ? "Transferencia aprobada"
                : "Comprobante rechazado"}
          </Badge>
          <Body muted>
            Monto enviado: {money(amount(latestProof.amount))}
            {latestProof.referenceNumber ? ` · Ref. ${latestProof.referenceNumber}` : ""}
          </Body>
          {latestProof.status === "REJECTED" && latestProof.rejectionReason ? (
            <Body style={{ color: contentColors.danger }}>
              Motivo: {latestProof.rejectionReason}. Sube un nuevo comprobante para verificar tu
              pago.
            </Body>
          ) : null}
        </View>
      ) : null}

      {canPay && (
        <View testID="amount_due" style={{ gap: 10 }}>
          <Body>
            Saldo pendiente: <Body>{money(due)}</Body>
          </Body>
          {transfer && canUploadProof ? (
            <View style={{ gap: 10 }}>
              <Body muted>
                Adjunta la foto del comprobante de transferencia bancaria para que el administrador o
                supervisor verifique tu pago.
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
              Tu comprobante está siendo revisado por la sede. Te avisaremos cuando termine la
              verificación. No necesitas realizar otro pago mientras esté en revisión.
            </Body>
          ) : null}
          {canPayWithWallet ? <Button label="Pagar con billetera" secondary={transfer} busy={a.busy} onPress={() => void pay()} /> : null}
        </View>
      )}
    </Card>
  );
}
