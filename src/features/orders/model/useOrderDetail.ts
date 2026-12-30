import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { visibleOrders } from "../../../domain/repository";
import { useApp } from "../../../store/AppProvider";
import { isUuid, orderService, type BackendOrderDetails, type PriceAdjustment, type TransferProof } from "../../../services/orders/orderService";
import { clientSocketService } from "../../../services/realtime/clientSocketService";
import { OrderDetailDataError, OrderDetailSyncError, orderDetailErrorMessage, readOrderWithRetry } from "./orderDetailRead";
import { ApiError } from "../../../services/api/apiClient";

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
  const [automaticRetry, setAutomaticRetry] = useState(false);
  const generation = useRef(0);
  const inFlight = useRef<Promise<void> | undefined>(undefined);
  const retryAt = useRef(0);
  const executeRef = useRef(execute);
  executeRef.current = execute;
  const latestVersion = useRef(0);
  latestVersion.current = Math.max(latestVersion.current, order?.backendVersion ?? 0, raw?.version ?? 0);
  const refresh = useCallback((): Promise<void> => {
    if (inFlight.current) return inFlight.current;
    if (Date.now() < retryAt.current) return Promise.resolve();
    const run = async () => {
    if (!serverId) return;
    const request = ++generation.current;
    setLoading(true);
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
      retryAt.current = 0;
      setAutomaticRetry(false);
      let paymentFailure = prices.status !== "fulfilled" || !Array.isArray(prices.value);
      if (prices.status === "rejected" && prices.reason instanceof ApiError && prices.reason.statusCode === 429) {
        retryAt.current = Date.now() + (prices.reason.retryAfterMs ?? 60_000);
      }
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
        setAutomaticRetry(cause instanceof ApiError && cause.statusCode === 429);
        if (cause instanceof ApiError && cause.statusCode === 429) {
          retryAt.current = Date.now() + (cause.retryAfterMs ?? 60_000);
        }
        setError(orderDetailErrorMessage(cause));
        setBillingError(orderDetailErrorMessage(cause));
      }
    } finally { if (request === generation.current) setLoading(false); }
    };
    const pending = run().finally(() => { if (inFlight.current === pending) inFlight.current = undefined; });
    inFlight.current = pending;
    return pending;
  }, [serverId]);
  useEffect(() => {
    if (!focused || !serverId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      if (!active) return;
      clearTimeout(timer);
      if (AppState.currentState === "active" || AppState.currentState == null) await refresh();
      clearTimeout(timer);
      const cooldown = retryAt.current - Date.now();
      if (active) timer = setTimeout(() => void load(), cooldown > 0 ? Math.max(1000, cooldown + 100) : clientSocketService.connected ? 60_000 : 20_000);
    };
    void load();
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const changed = (payload: unknown) => {
      if ((payload as { orderId?: string } | null)?.orderId !== serverId) return;
      clearTimeout(debounce); debounce = setTimeout(() => void load(), 300);
    };
    const lifecycle = AppState.addEventListener("change", status => { if (status === "active") void load(); });
    const reconnected = () => {
      clearTimeout(debounce); debounce = setTimeout(() => void load(), 300);
    };
    clientSocketService.on("authenticated", reconnected);
    clientSocketService.on("order:status:changed", changed);
    clientSocketService.on("order:driver_arrived", changed);
    return () => {
      active = false; generation.current++; inFlight.current = undefined; clearTimeout(timer); clearTimeout(debounce); lifecycle.remove();
      clientSocketService.off("authenticated", reconnected);
      clientSocketService.off("order:status:changed", changed);
      clientSocketService.off("order:driver_arrived", changed);
    };
  }, [focused, serverId, refresh]);
  const acceptProof = (proof: TransferProof) => setProofs(old => [proof, ...old.filter(p => p.id !== proof.id)]);
  const ready = !serverId || (!!raw && !error && raw.status === order?.status && raw.version >= (order?.backendVersion ?? 0));
  return { order, serverId, raw, adjustments, proofs, loading, error, billingError, automaticRetry, ready, refresh, acceptProof };
}
export type OrderDetailData = ReturnType<typeof useOrderDetail>;
