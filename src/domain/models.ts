export type Role = "CLIENT";
export type KycStatus = "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
export type Method = "DRIVER" | "CUSTOMER";
export type Mode = "HOME_HOME" | "HOME_STORE";
export type PricingModel = "FIXED" | "PER_WEIGHT";
export type PricingStatus =
  | "ESTIMATED"
  | "PENDING_WEIGHT"
  | "CALCULATED"
  | "ADJUSTMENT_PENDING"
  | "FINAL";
export type OrderStatus = keyof typeof statusLabels;
export const statusLabels = {
  CREATED: "Solicitud creada",
  DRAFT: "Borrador",
  PAYMENT_PENDING: "Pago pendiente",
  CONFIRMED: "Solicitud confirmada",
  AWAITING_INTAKE: "Recogida pendiente",
  PICKUP_PENDING: "Recogida pendiente",
  PICKUP_ASSIGNED: "Chofer asignado",
  HEADING_TO_PICKUP: "Chofer en camino",
  ARRIVED_FOR_PICKUP: "Chofer en tu dirección",
  PICKED_UP: "Ropa recogida",
  HEADING_TO_FACILITY: "En camino a planta",
  AT_FACILITY: "En planta",
  WEIGHING: "Pesaje en curso",
  INSPECTION: "Inspección de prendas",
  PRICING_PENDING: "Cálculo de valor final",
  CUSTOMER_APPROVAL_PENDING: "Requiere tu aprobación",
  IN_PROCESS: "En lavado y cuidado",
  QUALITY_CONTROL: "Control de calidad",
  READY_FOR_DELIVERY: "Lista para entrega",
  READY_FOR_PICKUP: "Lista para retirar en sede",
  DELIVERY_SCHEDULED: "Entrega programada",
  DELIVERY_ASSIGNED: "Chofer de entrega asignado",
  OUT_FOR_DELIVERY: "En camino a entrega",
  ARRIVED_FOR_DELIVERY: "Chofer en tu puerta",
  DELIVERED: "Entregado",
  COMPLETED: "Completado",
  CLOSED: "Finalizado",
  INCIDENT: "Incidencia en revisión",
  CANCELLED: "Cancelado",
} as const;
export const modeLabels: Record<Mode, string> = {
  HOME_HOME: "Domicilio completo · recogida y entrega",
  HOME_STORE: "Pick up · recogida a domicilio y retiro en sede",
};
export const pricingLabels: Record<PricingStatus, string> = {
  ESTIMATED: "Estimado",
  PENDING_WEIGHT: "Pendiente de pesaje",
  CALCULATED: "Calculado por planta",
  ADJUSTMENT_PENDING: "Ajuste pendiente",
  FINAL: "Precio final",
};
export type HandoffType =
  | "CUSTOMER_TO_DRIVER"
  | "CUSTOMER_TO_FACILITY"
  | "DRIVER_TO_FACILITY"
  | "FACILITY_TO_DRIVER"
  | "DRIVER_TO_CUSTOMER"
  | "FACILITY_TO_CUSTOMER";
export const handoffLabels: Record<HandoffType, string> = {
  CUSTOMER_TO_DRIVER: "Código de entrega al chofer",
  CUSTOMER_TO_FACILITY: "QR de entrega en sede",
  DRIVER_TO_FACILITY: "Ingreso a planta",
  FACILITY_TO_DRIVER: "Despacho desde planta",
  DRIVER_TO_CUSTOMER: "Código de entrega final",
  FACILITY_TO_CUSTOMER: "QR de retiro en sede",
};
export interface Address {
  id: string;
  title: string;
  fullAddress: string;
  reference: string;
  isPrimary: boolean;
  latitude: number;
  longitude: number;
}
export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  kycStatus: KycStatus;
  kycRejectionReason?: string;
  kycDocumentId?: string;
  kycDocumentType: string;
  documentUri?: string;
  selfieUri?: string;
  addresses: Address[];
  walletBalance: number;
  loyaltyPoints: number;
  membershipTier: string;
  membershipPlanId?: string | null;
  membershipStatus?: "ACTIVE" | "CANCELLED" | "EXPIRED" | null;
  membershipExpiresAt?: string | null;
  billingName: string;
  billingTaxId: string;
  billingEmail: string;
  billingPhone: string;
  billingAddress: string;
}
export interface Facility {
  id: string;
  name: string;
  address: string;
  openingHours: string;
  phone: string;
  acceptsDropoff: boolean;
  allowsPickup: boolean;
  latitude: number;
  longitude: number;
}
export interface TimeSlot {
  id: string;
  context:
    | "DRIVER_PICKUP"
    | "DRIVER_DELIVERY"
    | "FACILITY_DROPOFF"
    | "FACILITY_PICKUP";
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  reservedCount: number;
  active: boolean;
}
export interface Leg {
  method: Method;
  facilityId?: string;
  facilityName?: string;
  addressId?: string;
  addressFull: string;
  scheduledDate: string;
  timeSlotId?: string;
  timeSlotText: string;
  status: string;
  completedAt?: string;
  latitude: number;
  longitude: number;
}
export interface FulfillmentPlan {
  mode: Mode;
  inbound: Leg;
  outbound: Leg;
}
export interface OrderItem {
  id: string;
  garmentType: string;
  quantity: number;
  serviceType: string;
  unitPrice: number;
  notes: string;
  iconName: string;
}
export interface OrderExtra {
  id: string;
  name: string;
  description: string;
  price: number;
  selected?: boolean;
}
export interface OrderPricing {
  itemsSubtotal: number;
  extrasTotal: number;
  discount: number;
  membershipBenefitDiscount: number;
  deliveryFee: number;
  total: number;
}
export interface PickupInfo {
  addressId: string;
  addressTitle: string;
  addressFull: string;
  date: string;
  timeSlot: string;
  notes: string;
  pickedUpAt?: string;
  garmentCountConfirmed?: number;
  evidencePhotoUri?: string;
}
export interface DeliveryInfo {
  addressId: string;
  addressTitle: string;
  addressFull: string;
  date: string;
  timeSlot: string;
  recipientName?: string;
  recipientRelationship?: string;
  deliveredAt?: string;
  deliveryNotes?: string;
  evidencePhotoUri?: string;
}
export interface TimelineEvent {
  status: OrderStatus;
  title: string;
  description: string;
  timestamp: string;
  completed: boolean;
}
export interface Handoff {
  id: string;
  orderId: string;
  type: HandoffType;
  status: "PENDING" | "ACTIVE" | "USED" | "EXPIRED" | "REVOKED";
  qrToken: string;
  fallbackCode: string;
  title: string;
  description: string;
  createdAt: string;
  usedAt?: string;
}
export interface Adjustment {
  id: string;
  orderId: string;
  type:
    | "SERVICE_RECLASSIFICATION"
    | "EXTRA_ITEM"
    | "WEIGHT_ADJUSTMENT"
    | "PRICE_ADJUSTMENT";
  description: string;
  amountDifference: number;
  requiresCustomerApproval: boolean;
  status: "PENDING_CUSTOMER" | "APPROVED" | "REJECTED";
  createdAt: string;
  resolvedAt?: string;
}
export interface Order {
  /** Previous intake retained only as history, never as an available method. */
  legacyInbound?: Leg;
  pickupNeedsScheduling?: boolean;
  id: string;
  /** UUID real de la solicitud en el backend (cuando fue sincronizada desde el servidor). */
  backendId?: string;
  backendVersion?: number;
  scheduling?: { timezone: string; cutoffMinutes?: number; requiresReschedule?: boolean; expiredLegs?: string[] };
  customerId: string;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  priority: boolean;
  items: OrderItem[];
  extras: OrderExtra[];
  pricing: OrderPricing;
  promotionCode?: string;
  pickup: PickupInfo;
  delivery: DeliveryInfo;
  facilityName: string;
  trackingPosition?: Readonly<{ latitude: number; longitude: number }>;
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  assignedDriverVehicle?: string;
  assignedDriverPlate?: string;
  paymentMethod: string;
  paymentStatus: "PAGADO" | "PENDIENTE" | "PENDIENTE_PESO" | "REEMBOLSADO";
  timeline: TimelineEvent[];
  createdAt: string;
  fulfillmentPlan: FulfillmentPlan;
  pricingModel: PricingModel;
  pricingStatus: PricingStatus;
  weightLb?: number;
  weightKg?: number;
  estimatedWeightLb?: number;
  // Servicio por peso: precio de la bolsa elegida, fijado al crear la solicitud.
  pricePerLb: number;
  weightTierName?: string;
  handoffs: Handoff[];
  adjustments: Adjustment[];
  canChangeOutboundMethod: boolean;
}
export interface CustomerCharge {
  id: string;
  customerId: string;
  orderId?: string;
  type: "LATE_CANCELLATION" | "NO_SHOW" | "FAILED_PICKUP" | "OTHER";
  amount: number;
  status: "PENDING" | "PAID" | "WAIVED";
  reason: string;
  createdAt: string;
  paidAt?: string;
}
export interface WalletTransaction {
  id: string;
  customerId: string;
  amount: number;
  type: "CREDIT" | "DEBIT" | "REFUND" | "ADJUSTMENT";
  reference: string;
  description: string;
  date: string;
}
export type PaymentMethod = {
  id: string;
  customerId: string;
  holder: string;
  last4: string;
  isDefault: boolean;
} & (
  | { kind: "CARD"; brand: "Visa" | "Mastercard" | "Amex"; expiry: string }
  | {
      kind: "TRANSFER";
      bank: string;
      accountNumber: string;
      accountType: "Ahorros" | "Corriente";
    }
);
export interface LoyaltyReward {
  id: string;
  title: string;
  pointsCost: number;
  description: string;
  category: string;
  fulfillmentType?: "NONE" | "WALLET_CREDIT" | "PROMO_COUPON";
  walletCreditAmount?: number | null;
  couponDiscountType?: "PERCENTAGE" | "FIXED" | null;
  couponDiscountValue?: number | null;
  couponValidityDays?: number | null;
}
export interface LoyaltyRedemption {
  id: string;
  customerId: string;
  rewardTitle: string;
  pointsCost: number;
  date: string;
  status: string;
  generatedPromoCode?: string | null;
  couponStatus?: "AVAILABLE" | "USED" | "EXPIRED" | "UNAVAILABLE" | null;
  couponValidUntil?: string | null;
  walletCreditAmount?: number | null;
  reviewReason?: string | null;
}
export interface Promo {
  code: string;
  name?: string;
  discountPercent: number;
  fixedDiscount: number;
  minOrderAmount: number;
  description: string;
  validUntil: string;
  firstOrderOnly?: boolean;
  maxUsesPerCustomer?: number | null;
  isPersonal?: boolean;
  imageUrl?: string | null;
  /** Encuadre de la imagen en cada lugar de la app; sin encuadre se centra. */
  imageCrops?: { banner?: PromoImageCrop; card?: PromoImageCrop; detail?: PromoImageCrop };
}
/** Zoom (1..4) y centro visible (0..1) de la imagen promocional en un formato. */
export interface PromoImageCrop {
  zoom: number;
  cx: number;
  cy: number;
}
export interface MembershipPlan {
  id: string;
  name: string;
  description?: string;
  priceMonthly: number;
  interval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
  includedWeight?: number;
  weightUnit?: "KG" | "LB";
  weeklyPickups: number | null;
  garmentDiscountPercent: number;
  priorityService?: boolean;
  benefits: string[];
}
export interface ChatMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string;
  senderRole: "CLIENT" | "DRIVER" | "SUPERVISOR" | "ADMIN";
  text: string;
  timestamp: string;
}
export interface NotificationItem {
  id: string;
  customerId: string;
  title: string;
  body: string;
  category: string;
  timeAgo: string;
  createdAt?: string;
  isRead: boolean;
  relatedOrderId?: string;
}
export interface Account {
  id: string;
  email: string;
  role: Role;
  passwordHash: string;
}
export interface Session {
  id: string;
  role: "CLIENT";
}
export interface AppState {
  version: 1;
  customers: Customer[];
  session: Session | null;
  accounts: Account[];
  orders: Order[];
  customerCharges: CustomerCharge[];
  walletTransactions: WalletTransaction[];
  paymentMethods: PaymentMethod[];
  loyaltyRedemptions: LoyaltyRedemption[];
  notifications: NotificationItem[];
  chatMessages: Record<string, ChatMessage[]>;
  timeSlots: TimeSlot[];
  rescheduleRequests: {
    id: string;
    orderId: string;
    leg: "INBOUND" | "OUTBOUND";
    newDate: string;
    newTimeSlot: string;
    createdAt: string;
  }[];
}
export const terminalStatuses: OrderStatus[] = [
  "DELIVERED",
  "COMPLETED",
  "CLOSED",
  "CANCELLED",
];
export const pickupStatuses: OrderStatus[] = [
  "PICKUP_ASSIGNED",
  "HEADING_TO_PICKUP",
  "ARRIVED_FOR_PICKUP",
  "PICKED_UP",
  "HEADING_TO_FACILITY",
];
export function modeFor(inbound: Method, outbound: Method): Mode {
  if (inbound !== "DRIVER" || !["DRIVER", "CUSTOMER"].includes(outbound))
    throw Error(
      "La recogida debe ser a domicilio. Solo se admite domicilio completo o pick up.",
    );
  return outbound === "DRIVER" ? "HOME_HOME" : "HOME_STORE";
}
export const money = (n: number) => `$${n.toFixed(2)}`;
export const round = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;
export const garmentCount = (o: Order) =>
  o.items.reduce((sum, i) => sum + i.quantity, 0);
export const canTrack = (o: Order) =>
  ["HEADING_TO_PICKUP", "OUT_FOR_DELIVERY"].includes(o.status);
