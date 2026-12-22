import { useCallback, useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { listOrderIncidents, type OrderIncident } from "../../../services/incidents/incidentsService";

export function useOrderIncidents(orderId?: string) {
  const focused = useIsFocused();
  const [items, setItems] = useState<OrderIncident[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!orderId);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (!orderId) return;
    const version = ++generation.current;
    try {
      const result = await listOrderIncidents(orderId);
      if (!Array.isArray(result)) throw Error("Incidencias no disponibles");
      if (version === generation.current) { setItems(result); setError(""); }
    } catch { if (version === generation.current) setError("No pudimos consultar las incidencias de este pedido."); }
    finally { if (version === generation.current) setLoading(false); }
  }, [orderId]);
  useEffect(() => {
    if (!focused || !orderId) return;
    void refresh();
    const timer = setInterval(() => void refresh(), 20_000);
    return () => { generation.current++; clearInterval(timer); };
  }, [focused, orderId, refresh]);
  return { items, error, loading, refresh };
}
export type OrderIncidentsData = ReturnType<typeof useOrderIncidents>;
