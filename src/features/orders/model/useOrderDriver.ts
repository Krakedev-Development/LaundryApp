import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { orderService, type OrderTrackingDto } from "../../../services/orders/orderService";

export function useOrderDriver(id: string | undefined, version: number | undefined, enabled: boolean) {
  const [tracking, setTracking] = useState<OrderTrackingDto>();
  const focused = useIsFocused();
  useEffect(() => {
    if (!id || !enabled || !focused) { setTracking(undefined); return; }
    let active = true;
    void orderService.getOrderTracking(id).then(data => { if (active) setTracking(data); }).catch(() => { if (active) setTracking(undefined); });
    return () => { active = false; };
  }, [id, version, enabled, focused]);
  return tracking;
}
