import { statusLabels, terminalStatuses, type Order } from "../../../domain/models";
import type { BackendOrderDetails, PriceAdjustment, TransferProof } from "../../../services/orders/orderService";

export const valueOf = (value: unknown) => value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? undefined : Number(value);
export const isFinal = (order: Order) => terminalStatuses.includes(order.status);
export const canCancel = (order: Order) => ["PAYMENT_PENDING", "CONFIRMED", "PICKUP_ASSIGNED"].includes(order.status);
export function operationalLabel(order: Order) {
  if (order.status === "PAYMENT_PENDING") return "Solicitud recibida";
  if (order.status === "IN_PROCESS") return "En lavandería";
  if (order.status === "READY_FOR_PICKUP") return "Listo para retirar en sede";
  return statusLabels[order.status] ?? "Estado por confirmar";
}
export function activeLeg(order: Order): "inbound" | "outbound" | null {
  if (isFinal(order)) return null;
  return ["CREATED", "DRAFT", "PAYMENT_PENDING", "CONFIRMED", "AWAITING_INTAKE", "PICKUP_PENDING", "PICKUP_ASSIGNED", "HEADING_TO_PICKUP", "ARRIVED_FOR_PICKUP"].includes(order.status) ? "inbound" : "outbound";
}
export function calendarDate(date?: string) {
  if (!date) return "Fecha por confirmar";
  const parsed = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) ? parsed.toLocaleDateString("es-EC", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) : "Fecha por confirmar";
}
function wallClock(now: number, timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now));
    const get = (type: string) => parts.find(p => p.type === type)?.value;
    return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
  } catch { return undefined; }
}
export function canReschedule(order: Order, now = Date.now()) {
  if (!["AT_FACILITY", "WEIGHING", "INSPECTION", "PRICING_PENDING", "CUSTOMER_APPROVAL_PENDING", "IN_PROCESS", "QUALITY_CONTROL", "READY_FOR_DELIVERY", "READY_FOR_PICKUP", "DELIVERY_ASSIGNED"].includes(order.status)) return false;
  const leg = order.fulfillmentPlan.outbound;
  if (!["SCHEDULED", "PENDING"].includes(leg.status) || !order.scheduling?.timezone || order.scheduling.cutoffMinutes === undefined) return false;
  if (order.scheduling.expiredLegs?.includes("OUTBOUND")) return false;
  if (!leg.timeSlotId) return true;
  const time = leg.timeSlotText.split(/[-–]/)[0]?.trim();
  const clock = wallClock(now + order.scheduling.cutoffMinutes * 60_000, order.scheduling.timezone);
  return !!clock && !!leg.scheduledDate && !!time && clock <= `${leg.scheduledDate.slice(0, 10)} ${time.length === 5 ? `${time}:00` : time}`;
}
export function handoffType(order: Order) {
  if (order.status === "ARRIVED_FOR_PICKUP") return "CUSTOMER_TO_DRIVER" as const;
  if (order.status === "ARRIVED_FOR_DELIVERY" && order.fulfillmentPlan.mode === "HOME_HOME") return "DRIVER_TO_CUSTOMER" as const;
  if (order.status === "READY_FOR_PICKUP" && order.fulfillmentPlan.mode === "HOME_STORE" && !(order.scheduling?.requiresReschedule && order.scheduling.expiredLegs?.includes("OUTBOUND"))) return "FACILITY_TO_CUSTOMER" as const;
  return undefined;
}
export const codeLabel = (type: ReturnType<typeof handoffType>) => type === "CUSTOMER_TO_DRIVER" ? "Mostrar código de recogida" : type === "DRIVER_TO_CUSTOMER" ? "Mostrar código de entrega" : "Mostrar código de retiro";
export function paymentState(raw: BackendOrderDetails | undefined, adjustments: PriceAdjustment[], proofs: TransferProof[], error?: string) {
  const due = valueOf(raw?.amountDue);
  const pendingRows = adjustments.some(a => a.status === "PENDING_CUSTOMER");
  const pendingAdjustment = raw?.status === "CUSTOMER_APPROVAL_PENDING" || pendingRows;
  const pendingProof = proofs.find(p => p.status === "PENDING_REVIEW");
  const latestProof = pendingProof ?? [...proofs].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  const open = !!raw && !["CANCELLED", "COMPLETED", "CLOSED"].includes(raw.status);
  const payable = open && due !== undefined && due > 0 && !pendingAdjustment && !error;
  return { due, pendingAdjustment, pendingProof, latestProof, canDecide: raw?.status === "CUSTOMER_APPROVAL_PENDING" && pendingRows && !error,
    canPay: payable && !pendingProof,
    canUpload: payable && raw?.paymentMethodKind === "TRANSFER" && (!latestProof || latestProof.status === "REJECTED"),
  };
}
export type PrimaryAction = "code" | "adjustment" | "upload" | "pay" | "track" | undefined;
export function primaryAction(order: Order, payment: ReturnType<typeof paymentState>, ready: boolean): PrimaryAction {
  if (!ready || ["CANCELLED", "COMPLETED", "CLOSED"].includes(order.status)) return undefined;
  if (handoffType(order)) return "code";
  if (payment.canDecide) return "adjustment";
  if (payment.canUpload) return "upload";
  if (payment.canPay) return "pay";
  if (["HEADING_TO_PICKUP", "OUT_FOR_DELIVERY"].includes(order.status)) return "track";
  return undefined;
}
