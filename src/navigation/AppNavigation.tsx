import {
  createNavigationContainerRef,
  NavigationContainer,
  DefaultTheme,
} from "@react-navigation/native";
import { useEffect, useMemo } from "react";
import { useApp } from "../store/AppProvider";
import { colors } from "../components/ui";
import { useReducedMotion } from "../design-system/MotionProvider";
import { OverlayProvider } from "../components/overlay/OverlayProvider";
import { Stack } from "./RootStack";
import { BootstrapState } from "../components/BootstrapState";
import { clientScreens } from "./ClientScreens";
import { authScreens, kycScreens } from "./AuthScreens";
import { findCustomer } from "../domain/repository";
import { useClientOrderSync } from "../features/orders/model/useClientOrderSync";
import { subscribeNotificationResponses } from "../services/notifications/pushRegistration";
import { createNotificationOpenQueue, type PushNotificationData } from "../services/notifications/nativeNotificationPolicy";
import type { RootRoutes } from "./routes";

export const navigationRef = createNavigationContainerRef<RootRoutes>();

export function AppNavigation() {
  const { state, ready, error, reset, retry } = useApp();
  const reduced = useReducedMotion();
  // Pedidos al día en vivo mientras hay un cliente con sesión y verificación aprobada.
  useClientOrderSync(
    ready &&
      Boolean(state.session) &&
      findCustomer(state)?.kycStatus === "APPROVED",
  );
  const session = state.session;
  const customer = findCustomer(state);
  const kycStatus = customer?.kycStatus ?? "NOT_SUBMITTED";
  const flow = !session ? "auth" : kycStatus === "APPROVED" ? "client" : "kyc";

  const notificationQueue = useMemo(() => createNotificationOpenQueue<PushNotificationData>(
    () => navigationRef.isReady(),
    (data) => {
      if (data.type === "CHAT" && data.orderId) {
        navigationRef.navigate("Chat", { orderId: data.orderId });
        return;
      }
      if (data.type === "PROMO") {
        const promoCode =
          typeof (data as { promoCode?: unknown }).promoCode === "string"
            ? (data as { promoCode: string }).promoCode
            : undefined;
        if (promoCode) {
          navigationRef.navigate("ClientNewOrderWizard", { promoCode });
        } else {
          navigationRef.navigate("ClientTabs", { screen: "ClientBenefits" });
        }
        return;
      }
      if (data.type === "WALLET") {
        navigationRef.navigate("ClientWallet");
        return;
      }
      if (data.type === "MEMBERSHIP") {
        navigationRef.navigate("ClientTabs", { screen: "ClientBenefits" });
        return;
      }
      if (data.orderId) {
        navigationRef.navigate("ClientOrderDetail", { orderId: data.orderId });
        return;
      }
      navigationRef.navigate("ClientNotifications");
    },
  ), []);

  useEffect(() => {
    if (!ready || flow !== "client") return;
    const unsubscribe = subscribeNotificationResponses(notificationQueue.receive);
    return () => { unsubscribe(); notificationQueue.clear(); };
  }, [ready, flow, session?.id, notificationQueue]);

  if (!ready)
    return <BootstrapState error={error} reset={reset} retry={retry} />;

  const initial =
    flow === "auth"
      ? "Login"
      : flow === "client"
        ? "ClientTabs"
        : kycStatus === "PENDING"
          ? "KycPending"
          : kycStatus === "REJECTED"
            ? "KycRejected"
            : "KycUpload";
  return (
    <NavigationContainer
      theme={DefaultTheme}
      ref={navigationRef}
      onReady={() => notificationQueue.flush()}
      key={session?.id + "-" + flow + "-" + kycStatus}
    >
      <OverlayProvider>
        <Stack.Navigator
          initialRouteName={initial}
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: reduced ? "none" : "fade",
          }}
        >
          {flow === "auth"
            ? authScreens()
            : flow === "kyc"
              ? kycScreens()
              : clientScreens()}
        </Stack.Navigator>
      </OverlayProvider>
    </NavigationContainer>
  );
}
