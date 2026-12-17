import { useIsFocused } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAction } from "../../../components/ui";
import { useApp } from "../../../store/AppProvider";
import {
  isUuid,
  orderService,
  type BackendOrderDetails,
  type PriceAdjustment,
  type TransferProof,
} from "../../../services/orders/orderService";

/** Una lectura compartida para el detalle, su pago y sus paneles de consulta. */
export function useOrderBilling(orderId?: string, refreshKey = "") {
  const { execute } = useApp();
  const focused = useIsFocused();
  const action = useAction();
  const [order, setOrder] = useState<BackendOrderDetails | null>(null);
  const [adjustments, setAdjustments] = useState<PriceAdjustment[]>([]);
  const [proofs, setProofs] = useState<TransferProof[]>([]);
  const [error, setError] = useState("");
  const [adjustmentsError, setAdjustmentsError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [proofUri, setProofUri] = useState<string>();
  const [referenceNumber, setReferenceNumber] = useState("");
  const generation = useRef(0);
  const executeRef = useRef(execute);
  executeRef.current = execute;
  const load = useCallback(async () => {
    if (!orderId || !isUuid(orderId)) return;
    const request = ++generation.current;
    setRefreshing(true);
    try {
      const [detail, rows] = await Promise.all([
        orderService.getOrder(orderId),
        orderService
          .listAdjustments(orderId)
          .then((data) => ({ data, error: "" }))
          .catch(() => ({
            data: null,
            error:
              "No se pudieron consultar los ajustes. Actualiza para revisarlos.",
          })),
      ]);
      if (!detail || Array.isArray(detail) || detail.id !== orderId)
        throw Error("Detalle no disponible.");
      const evidence = Array.isArray(detail.transferProofs)
        ? detail.transferProofs
        : await orderService.listOrderTransferProofs(orderId);
      if (!Array.isArray(evidence)) throw Error("Comprobantes no disponibles.");
      if (request !== generation.current) return;
      setOrder({ ...detail, transferProofs: evidence });
      if (Array.isArray(rows.data)) setAdjustments(rows.data);
      setAdjustmentsError(rows.error);
      setProofs(evidence);
      setError("");
      executeRef.current((repo) => repo.syncOrdersFromApi([detail]));
    } catch (cause) {
      if (request === generation.current)
        setError(
          "No pudimos actualizar el pedido y su pago. Revisa tu conexión y vuelve a intentarlo.",
        );
      throw cause;
    } finally {
      if (request === generation.current) setRefreshing(false);
    }
  }, [orderId]);
  useEffect(() => {
    if (!focused) return;
    void load().catch(() => {});
    const timer = setInterval(() => void load().catch(() => {}), 20_000);
    return () => {
      ++generation.current;
      clearInterval(timer);
    };
  }, [focused, load, refreshKey]);

  const decide = (adjustment: PriceAdjustment, approve: boolean) =>
    action.asyncRun(
      async () => {
        if (!orderId || !order) return;
        await orderService.decideAdjustment(
          orderId,
          adjustment.id,
          approve,
          order.version,
        );
        await load();
      },
      approve ? "Ajuste aprobado." : "Ajuste rechazado: no se cobrará.",
    );
  const pay = () =>
    action.asyncRun(async () => {
      if (!orderId || !order) return;
      if (proofs.some((proof) => proof.status === "PENDING_REVIEW") || error)
        throw Error(
          error ||
            "Espera la revisión del comprobante antes de pagar con billetera.",
        );
      await orderService.payOrder(orderId, order.version);
      await load();
    }, "Pago registrado.");
  const submitProof = () =>
    action.asyncRun(async () => {
      if (!orderId || !proofUri)
        throw Error("Adjunta la imagen del comprobante primero.");
      const proof = await orderService.uploadTransferProof(
        orderId,
        proofUri,
        referenceNumber,
      );
      ++generation.current;
      setProofs((current) => [
        proof,
        ...current.filter((item) => item.id !== proof.id),
      ]);
      setProofUri(undefined);
      setReferenceNumber("");
      await load();
    }, "Comprobante enviado. La sede lo revisará pronto.");
  return {
    order: order?.id === orderId ? order : null,
    adjustments,
    proofs,
    error,
    adjustmentsError,
    refreshing,
    load,
    action,
    proofUri,
    setProofUri,
    referenceNumber,
    setReferenceNumber,
    decide,
    pay,
    submitProof,
  };
}
export type OrderBilling = ReturnType<typeof useOrderBilling>;
