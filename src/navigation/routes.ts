import type {
  NavigatorScreenParams,
  RouteProp,
} from "@react-navigation/native";
export type Routes = {
  Splash: undefined;
  Login: undefined;
  RegisterStep1: undefined;
  ForgotPassword: undefined;
  KycUpload: undefined;
  KycPending: undefined;
  KycRejected: undefined;
  ClientHome: undefined;
  ClientOrders: undefined;
  ClientNewOrderWizard: { promoCode?: string } | undefined;
  ClientBenefits: undefined;
  ClientProfile: undefined;
  ClientOrderDetail: { orderId: string };
  ClientOrderHistory: { orderId: string; timezone?: string };
  ClientSchedule: { orderId: string; leg?: "INBOUND" | "OUTBOUND" };
  ClientTracking: { orderId: string };
  Chat: { orderId: string };
  ClientWallet: undefined;
  ClientPaymentMethods: undefined;
  ClientAddPaymentMethod: undefined;
  ClientAddresses: undefined;
  ClientBilling: undefined;
  ClientNotifications: undefined;
  ClientSupport: undefined;
  ClientSecurity: undefined;
};
export type ClientTabRoutes = Pick<
  Routes,
  "ClientHome" | "ClientOrders" | "ClientBenefits" | "ClientProfile"
>;
export type PrimaryRoute = keyof ClientTabRoutes;
export type RootRoutes = Omit<Routes, PrimaryRoute> & {
  ClientTabs: NavigatorScreenParams<ClientTabRoutes> | undefined;
};
export type ScreenProps<T extends keyof Routes> = {
  route: RouteProp<Routes, T>;
};
export const titles: Record<keyof Routes, string> = {
  Splash: "Laundry Clean & Fresh",
  Login: "Iniciar sesión",
  RegisterStep1: "Crear cuenta",
  ForgotPassword: "Restablecer contraseña",
  KycUpload: "Verificación de identidad",
  KycPending: "Verificación pendiente",
  KycRejected: "Verificación rechazada",
  ClientHome: "Tu lavandería, más fácil",
  ClientOrders: "Mis solicitudes",
  ClientNewOrderWizard: "Nueva solicitud",
  ClientBenefits: "Beneficios",
  ClientProfile: "Mi cuenta",
  ClientOrderDetail: "Detalle de solicitud",
  ClientOrderHistory: "Historial completo",
  ClientSchedule: "Reprogramar solicitud",
  ClientTracking: "Seguimiento",
  Chat: "Chat del pedido",
  ClientWallet: "Billetera Laundry",
  ClientPaymentMethods: "Métodos de pago",
  ClientAddPaymentMethod: "Agregar método de pago",
  ClientAddresses: "Direcciones guardadas",
  ClientBilling: "Datos de facturación",
  ClientNotifications: "Notificaciones",
  ClientSupport: "Ayuda y soporte",
  ClientSecurity: "Seguridad y contraseña",
};
