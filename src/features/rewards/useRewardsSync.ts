import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { currentCustomer } from "../../domain/repository";
import type { Promo } from "../../domain/models";
import { useApp } from "../../store/AppProvider";
import { pointsService } from "../../services/points/pointsService";
import { fetchPromotions } from "../../services/catalog/catalogService";
import { clientSocketService } from "../../services/realtime/clientSocketService";

// Los tabs permanecen montados: volver a Beneficios debe consultar el historial otra vez.
export function useRewardsSync(customerId: string, onPromotions: (promos: Promo[]) => void) {
  const { execute } = useApp();
  const latest = useRef({ customerId, execute, onPromotions });
  latest.current = { customerId, execute, onPromotions };
  const refreshRef = useRef<(() => Promise<void>) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useFocusEffect(useCallback(() => {
    let active = true;
    let version = 0;
    const refresh = async () => {
      const request = ++version;
      setLoading(true);
      setError("");
      const [points, redemptions, promotions] = await Promise.allSettled([
        pointsService.getMyPoints(), pointsService.listRedemptions(), fetchPromotions(),
      ]);
      if (!active || request !== version || latest.current.customerId !== customerId) return;
      if (promotions.status === "fulfilled") latest.current.onPromotions(promotions.value);
      if (points.status === "fulfilled" || redemptions.status === "fulfilled") {
        latest.current.execute((repo) => repo.syncPointsFromApi(
          points.status === "fulfilled" ? points.value.balance : currentCustomer(repo.state).loyaltyPoints,
          redemptions.status === "fulfilled" ? redemptions.value : undefined,
        ));
      }
      if (points.status === "rejected" || redemptions.status === "rejected")
        setError("No se pudieron actualizar tus puntos o canjes. Reintenta para consultar el estado actual.");
      setLoading(false);
    };
    refreshRef.current = refresh;
    void refresh();
    const notification = (raw: unknown) => {
      const category = (raw as { category?: string } | null)?.category;
      if (category && ["REDEMPTION", "POINTS", "PROMO"].includes(category)) void refresh();
    };
    const reconnected = () => { void refresh(); };
    clientSocketService.on("notification:new", notification);
    clientSocketService.on("authenticated", reconnected);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      active = false;
      version++;
      refreshRef.current = null;
      subscription.remove();
      clientSocketService.off("notification:new", notification);
      clientSocketService.off("authenticated", reconnected);
    };
  }, [customerId]));
  const refresh = useCallback(async () => { await refreshRef.current?.(); }, []);
  return { loading, error, refresh };
}
