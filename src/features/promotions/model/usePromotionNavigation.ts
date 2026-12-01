import { useCallback, useRef } from "react";
import { useLaundryNavigation } from "../../../navigation/useLaundryNavigation";

// Pestaña de Beneficios pedida desde otra pantalla ("Ver todas"). Las pestañas quedan montadas y
// la navegación a una pestaña no lleva parámetros, así que Beneficios la toma al enfocarse.
let requestedBenefitsTab: string | null = null;

export function takeRequestedBenefitsTab(): string | null {
  const tab = requestedBenefitsTab;
  requestedBenefitsTab = null;
  return tab;
}

/**
 * Acciones de promoción compartidas por el Home y Beneficios. "Usar" abre la nueva solicitud con
 * el código, igual que antes: la validación sigue ocurriendo ahí, con el servidor.
 */
export function usePromotionNavigation() {
  const navigation = useLaundryNavigation();
  const lastUse = useRef(0);

  const startWithPromotion = useCallback(
    (code: string) => {
      // Evita abrir la solicitud dos veces con toques seguidos.
      const now = Date.now();
      if (now - lastUse.current < 800) return;
      lastUse.current = now;
      navigation.navigate("ClientNewOrderWizard", { promoCode: code });
    },
    [navigation],
  );

  const showAllPromotions = useCallback(() => {
    requestedBenefitsTab = "Promociones";
    navigation.navigate("ClientBenefits");
  }, [navigation]);

  return { startWithPromotion, showAllPromotions };
}
