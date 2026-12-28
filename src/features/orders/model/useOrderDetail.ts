import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { visibleOrders } from "../../../domain/repository";
import { useApp } from "../../../store/AppProvider";
import { isUuid, orderService, type BackendOrderDetails, type PriceAdjustment, type TransferProof } from "../../../services/orders/orderService";
import { clientSocketService } from "../../../services/realtime/clientSocketService";
import { OrderDetailDataError, OrderDetailSyncError, orderDetailErrorMessage, readOrderWithRetry } from "./orderDetailRead";

export function useOrderDetail(orderId: string) {
  const { state, execute } = useApp();
  const order = visibleOrders(state).find(o => o.id === orderId || o.backendId === orderId);
  const backendId = order?.backendId ?? orderId;
  const serverId = isUuid(backendId) ? backendId : undefined;
  const focused = useIsFocused();
  const [raw, setRaw] = useState<BackendOrderDetails>();
  const [adjustments, setAdjustments] = useState<PriceAdjustment[]>([]);
  const [proofs, setProofs] = useState<TransferProof[]>([]);
  const [loading, setLoading] = useState(!!serverId);
  const [error, setError] = useState("");
  const [billingError, setBillingError] = useState("");
  const generation = useRef(0);
  const executeRef = useRef(execute);
  executeRef.current = execute;
  const latestVersion = useRef(0);
  latestVersion.current = Math.max(latestVersion.current, order?.backendVersion ?? 0, raw?.version ?? 0);
  const refresh = useCallback(async () => {
    if (!serverId) return;
    const request = ++generation.current;
    try {
      const [detail, prices] = await Promise.allSettled([
        readOrderWithRetry(() => orderService.getOrder(serverId), () => request === generation.current),
        orderService.listAdjustments(serverId),
      ]);
      if (request !== generation.current) return;
      if (detail.status === "rejected") throw detail.reason;
      if (!detail.value?.id || detail.value.id !== serverId) throw new OrderDetailDataError();
      const snapshot = detail.value;
      if (snapshot.version < latestVersion.current) {
        setError("Hay cambios recientes. Actualiza la solicitud para consultar su estado actual.");
        setBillingError("Actualiza el pago antes de continuar.");
        return;
      }
      try { executeRef.current(repo => repo.syncOrdersFromApi([snapshot])); }
      catch { throw new OrderDetailSyncError(); }
      setRaw(previous => !previous || snapshot.version >= previous.version ? snapshot : previous);
      setError("");
      let paymentFailure = prices.status !== "fulfilled" || !Array.isArray(prices.value);
      if (prices.status === "fulfilled" && Array.isArray(prices.value)) setAdjustments(prices.value);
      try {
        const evidence = Array.isArray(snapshot.transferProofs) ? snapshot.transferProofs : await orderService.listOrderTransferProofs(serverId);
        if (request !== generation.current) return;
        if (!Array.isArray(evidence)) throw Error("Comprobantes no disponibles");
        setProofs(evidence);
      } catch { paymentFailure = true; }
      if (request === generation.current) setBillingError(paymentFailure ? "No pudimos actualizar los ajustes o comprobantes. Actualiza el pago antes de continuar." : "");
    } catch (cause) {
      if (request === generation.current) {
        setError(orderDetailErrorMessage(cause));
        setBillingError("No pudimos consultar el estado del pago. Actualiza antes de intentar pagar.");
      }
    } finally { if (request === generation.current) setLoading(false); }
  }, [serverId]);
  useEffect(() => {
    if (!focused || !serverId) return;
    void refresh();
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const changed = (payload: unknown) => {
      if ((payload as { orderId?: string } | null)?.orderId !== serverId) return;
      clearTimeout(debounce); debounce = setTimeout(() => void refresh(), 300);
    };
    const timer = setInterval(() => void refresh(), 20_000);
    const lifecycle = AppState.addEventListener("change", status => { if (status === "active") void refresh(); });
    clientSocketService.on("order:status:changed", changed);
    clientSocketService.on("order:driver_arrived", changed);
    return () => {
      generation.current++; clearInterval(timer); clearTimeout(debounce); lifecycle.remove();
      clientSocketService.off("order:status:changed", changed);
      clientSocketService.off("order:driver_arrived", changed);
    };
  }, [focused, serverId, refresh]);
  const acceptProof = (proof: TransferProof) => setProofs(old => [proof, ...old.filter(p => p.id !== proof.id)]);
  const ready = !serverId || (!!raw && !error && raw.status === order?.status && raw.version >= (order?.backendVersion ?? 0));
  return { order, serverId, raw, adjustments, proofs, loading, error, billingError, ready, refresh, acceptProof };
}
export type OrderDetailData = ReturnType<typeof useOrderDetail>;
