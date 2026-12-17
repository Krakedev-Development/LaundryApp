import {
  clientCanChangeSchedule,
  clientSlotHasEnded,
} from "../../../domain/clientRescheduling";
import { isCustomerHandoff } from "../../../domain/customerHandoffs";
import {
  statusLabels,
  type Order,
  type OrderStatus,
} from "../../../domain/models";
import type { BackendOrderDetails } from "../../../services/orders/orderService";

const stages: Partial<Record<OrderStatus, number>> = {
  CREATED: 0,
  DRAFT: 0,
  PAYMENT_PENDING: 0,
  CONFIRMED: 1,
  AWAITING_INTAKE: 1,
  PICKUP_PENDING: 1,
  PICKUP_ASSIGNED: 1,
  HEADING_TO_PICKUP: 1,
  ARRIVED_FOR_PICKUP: 1,
  PICKED_UP: 2,
  HEADING_TO_FACILITY: 2,
  AT_FACILITY: 2,
  WEIGHING: 2,
  INSPECTION: 2,
  PRICING_PENDING: 2,
  CUSTOMER_APPROVAL_PENDING: 2,
  IN_PROCESS: 2,
  QUALITY_CONTROL: 2,
  READY_FOR_DELIVERY: 3,
  READY_FOR_PICKUP: 3,
  DELIVERY_SCHEDULED: 3,
  DELIVERY_ASSIGNED: 3,
  OUT_FOR_DELIVERY: 4,
  ARRIVED_FOR_DELIVERY: 4,
  DELIVERED: 4,
  COMPLETED: 4,
  CLOSED: 4,
};
const messages: Partial<Record<OrderStatus, [string, string]>> = {
  PAYMENT_PENDING: [
    "Completa el pago de tu pedido",
    "Consulta el saldo y las opciones disponibles en Pago del pedido.",
  ],
  CONFIRMED: [
    "Tu pedido está confirmado",
    "Consulta la programación de tu recogida.",
  ],
  PICKUP_ASSIGNED: [
    "Preparando tu recogida",
    "Ya se ha asignado un chofer. La recogida aún no ha comenzado.",
  ],
  HEADING_TO_PICKUP: [
    "Tu chofer está en camino",
    "Puedes consultar el seguimiento de la recogida.",
  ],
  ARRIVED_FOR_PICKUP: [
    "Tu chofer llegó",
    "Muestra tu código cuando entregues las prendas.",
  ],
  PICKED_UP: ["Hemos recogido tus prendas", "La recogida quedó registrada."],
  HEADING_TO_FACILITY: [
    "Tus prendas van a la sede",
    "La recogida ya está registrada.",
  ],
  AT_FACILITY: [
    "Hemos recibido tus prendas",
    "Puedes consultar la actividad registrada en la sede.",
  ],
  WEIGHING: [
    "Estamos pesando tus prendas",
    "El valor se calcula según el servicio contratado.",
  ],
  INSPECTION: [
    "Estamos revisando tus prendas",
    "Consulta los ajustes cuando requieran tu aprobación.",
  ],
  PRICING_PENDING: [
    "Estamos calculando el valor",
    "El importe definitivo se mostrará cuando esté registrado.",
  ],
  CUSTOMER_APPROVAL_PENDING: [
    "Hay un ajuste por revisar",
    "Consulta el motivo y decide en Pago del pedido.",
  ],
  IN_PROCESS: [
    "Estamos cuidando tus prendas",
    "Tu pedido está en proceso de lavado y cuidado.",
  ],
  QUALITY_CONTROL: [
    "Revisamos el resultado",
    "Tu pedido está en control de calidad.",
  ],
  READY_FOR_PICKUP: [
    "Tus prendas están listas para retirar",
    "Consulta la sede y el código de retiro disponible.",
  ],
  READY_FOR_DELIVERY: [
    "Tus prendas están listas",
    "Consulta el siguiente movimiento de tu pedido.",
  ],
  DELIVERY_ASSIGNED: [
    "Preparando tu entrega",
    "Hay un chofer asignado. El reparto aún no ha comenzado.",
  ],
  OUT_FOR_DELIVERY: [
    "Tu pedido está en camino",
    "Puedes consultar el seguimiento de la entrega.",
  ],
  ARRIVED_FOR_DELIVERY: [
    "Tu pedido llegó",
    "Muestra el código al recibir tus prendas.",
  ],
  DELIVERED: [
    "Tu pedido se ha completado",
    "La entrega de tus prendas quedó registrada.",
  ],
  COMPLETED: [
    "Tu pedido se ha completado",
    "Consulta su historial y las constancias disponibles.",
  ],
  CLOSED: [
    "Tu pedido ha finalizado",
    "Su información permanece disponible para consulta.",
  ],
  CANCELLED: [
    "Tu pedido fue cancelado",
    "Consulta la actividad y el estado de tu pago.",
  ],
  INCIDENT: [
    "Tu pedido requiere revisión",
    "Consulta las incidencias y comunícate con la sede si lo necesitas.",
  ],
};
export function detailTracking(order: Order, raw?: BackendOrderDetails | null) {
  const exceptional =
    order.status === "CANCELLED" || order.status === "INCIDENT";
  const historical = [...order.timeline]
    .reverse()
    .filter(
      (event) =>
        stages[event.status] != null &&
        Number.isFinite(Date.parse(event.timestamp)),
    )
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))[0];
  const stage =
    order.status === "INCIDENT"
      ? historical
        ? stages[historical.status]
        : undefined
      : stages[order.status];
  const finished = ["DELIVERED", "COMPLETED", "CLOSED"].includes(order.status);
  const requiresReschedule =
    !finished &&
    order.status !== "CANCELLED" &&
    !!raw?.scheduling?.requiresReschedule;
  const pendingProof = raw?.transferProofs?.some(
    (proof) => proof.status === "PENDING_REVIEW",
  );
  let [title, description] = messages[order.status] ?? [
    statusLabels[order.status] ?? "Estado del pedido",
    "Consulta la programación y la actividad de tu solicitud.",
  ];
  if (order.status === "PAYMENT_PENDING" && pendingProof)
    [title, description] = [
      "Estamos verificando tu transferencia",
      "Recibimos tu comprobante. No necesitas realizar otro pago mientras esté en revisión.",
    ];
  const home = order.fulfillmentPlan.outbound.method === "DRIVER";
  const labels = [
    "Confirmación",
    order.legacyInbound?.status === "COMPLETED" ? "Recepción" : "Recogida",
    "En planta",
    "Listo",
    home ? "Entrega" : "Retiro",
  ];
  return {
    title,
    description,
    requiresReschedule,
    finished,
    exceptional,
    stage,
    steps:
      order.status === "CANCELLED"
        ? []
        : labels.map((label, index) => ({
            label,
            state: finished
              ? "complete"
              : stage == null
                ? "future"
                : index < stage
                  ? "complete"
                  : index === stage
                    ? ["PICKED_UP", "HEADING_TO_FACILITY"].includes(
                        order.status,
                      )
                      ? "future"
                      : exceptional
                        ? "blocked"
                        : "current"
                    : "future",
          })),
    nextLeg:
      finished || order.status === "CANCELLED"
        ? null
        : (stage != null && stage >= 2) ||
            order.legacyInbound?.status === "COMPLETED"
          ? ("OUTBOUND" as const)
          : ("INBOUND" as const),
  };
}
export function scheduledDateLabel(value?: string | null) {
  if (!value) return "Aún no programado";
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "Fecha no disponible";
  const date = new Date(`${day}T12:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== day
  )
    return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-EC", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
export function eventDate(value: string, timeZone = "America/Guayaquil") {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value))
    return { day: scheduledDateLabel(value), time: "" };
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()))
    return { day: "Fecha no disponible", time: "" };
  try {
    return {
      day: new Intl.DateTimeFormat("es-EC", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone,
      }).format(date),
      time: new Intl.DateTimeFormat("es-EC", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone,
      }).format(date),
    };
  } catch {
    return { day: "Fecha no disponible", time: "" };
  }
}
export function recentEvents(events: Order["timeline"]) {
  return events
    .map((event, index) => ({
      ...event,
      originalIndex: index,
      key: `${event.timestamp}:${index}`,
    }))
    .sort(
      (a, b) =>
        (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0) ||
        b.originalIndex - a.originalIndex,
    );
}
export function eventIcon(
  title: string,
  status: string,
):
  | "calendar-outline"
  | "receipt-outline"
  | "car-outline"
  | "shirt-outline"
  | "alert-circle-outline"
  | "document-text-outline"
  | "checkmark-circle-outline" {
  const text = `${title} ${status}`.toLowerCase();
  if (/reprogram|horario|agenda/.test(text)) return "calendar-outline";
  if (/comprobante|pago|transferencia/.test(text)) return "receipt-outline";
  if (/chofer|pickup|recog|reparto/.test(text)) return "car-outline";
  if (/inciden|rechaz|cancel/.test(text)) return "alert-circle-outline";
  if (/lavado|planta|pesaj|inspec/.test(text)) return "shirt-outline";
  if (/entregado|complet|confirmad/.test(text))
    return "checkmark-circle-outline";
  return "document-text-outline";
}

/** Constancias del cliente; un ingreso antiguo sólo se consulta si ya fue utilizado. */
export function customerDetailRecords(order: Order) {
  return order.handoffs.filter(
    (item) =>
      isCustomerHandoff(item) ||
      (item.type === "CUSTOMER_TO_FACILITY" &&
        item.status === "USED" &&
        order.legacyInbound?.status === "COMPLETED"),
  );
}

/** Proyección del bloqueo de cobro existente en OrdersService.pay; no añade estados de cierre. */
export function paymentControlsOpen(status: string) {
  return !["CANCELLED", "COMPLETED"].includes(status);
}

export function clientCanReschedule(
  order: Order,
  raw: BackendOrderDetails | null,
  server: boolean,
  now = Date.now(),
) {
  if (server && !raw) return false;
  if (!clientCanChangeSchedule(raw?.status ?? order.status)) return false;
  const outbound = raw?.legs?.find((leg) => leg.kind === "OUTBOUND");
  if (server && !outbound) return false;
  if (raw?.scheduling?.expiredLegs?.includes("OUTBOUND")) return false;
  const date = server
    ? outbound?.slot?.date
    : order.fulfillmentPlan.outbound.scheduledDate;
  const end = server
    ? outbound?.slot?.endTime
    : order.fulfillmentPlan.outbound.timeSlotText.split("-")[1]?.trim();
  return !clientSlotHasEnded(date, end, raw?.scheduling?.timezone, now);
}
