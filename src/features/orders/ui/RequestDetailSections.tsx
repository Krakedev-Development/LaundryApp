import { facilities } from "../../../domain/catalog";
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Body, Icon, IconButton, Title } from "../../../components/ui";
import { contentColors as c } from "../../../design-system/classic";
import { money, statusLabels, type Order } from "../../../domain/models";
import type { BackendOrderDetails } from "../../../services/orders/orderService";
import type { OrderBilling } from "../model/useOrderBilling";
import {
  detailTracking,
  eventDate,
  eventIcon,
  recentEvents,
  scheduledDateLabel,
} from "../model/detailPresentation";

export const detailUI = StyleSheet.create({
  section: {
    backgroundColor: c.surface,
    borderRadius: 14,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: c.divider,
  },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: "600", color: c.text },
  headline: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "600",
    color: c.primary,
  },
  text: { fontSize: 14, lineHeight: 21, color: c.text },
  small: { fontSize: 12, lineHeight: 18, color: c.muted },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  line: {
    borderTopWidth: 1,
    borderTopColor: c.divider,
    paddingTop: 12,
    gap: 5,
  },
  grow: { flex: 1, minWidth: 0, gap: 4 },
  amount: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "600",
    color: c.text,
    fontVariant: ["tabular-nums"],
  },
  link: {
    paddingVertical: 12,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  header: {
    backgroundColor: c.surface,
    borderBottomWidth: 1,
    borderBottomColor: c.divider,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
});
export function DetailSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={detailUI.section}>
      <Title style={detailUI.heading}>{title}</Title>
      {children}
    </View>
  );
}
export function DetailLink({
  title,
  caption,
  icon = "chevron-forward",
  onPress,
}: {
  title: string;
  caption?: string;
  icon?: import("../../../components/ui").IconName;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [detailUI.link, { opacity: pressed ? 0.65 : 1 }]}
    >
      <Icon name={icon} size={19} color={c.primary} />
      <View style={detailUI.grow}>
        <Body style={detailUI.text}>{title}</Body>
        {caption ? <Body style={detailUI.small}>{caption}</Body> : null}
      </View>
      <Icon name="chevron-forward" size={17} color={c.muted} />
    </Pressable>
  );
}
export function RequestDetailHeader({
  title = "Detalle del pedido",
  backLabel = "Volver a Pedidos",
  id,
  onBack,
  onOptions,
}: {
  title?: string;
  backLabel?: string;
  id: string;
  onBack(): void;
  onOptions?: () => void;
}) {
  return (
    <View style={detailUI.header}>
      <IconButton label={backLabel} icon="arrow-back" onPress={onBack} />
      <View style={detailUI.grow}>
        <Title style={detailUI.heading}>{title}</Title>
        <Body style={detailUI.small}>{id}</Body>
      </View>
      {onOptions ? (
        <IconButton
          label="Opciones de solicitud"
          icon="ellipsis-horizontal"
          onPress={onOptions}
        />
      ) : (
        <View style={{ width: 48 }} />
      )}
    </View>
  );
}
export function ScheduleMovement({
  order,
  raw,
  server,
  kind,
  details = false,
}: {
  order: Order;
  raw: BackendOrderDetails | null;
  server: boolean;
  kind: "INBOUND" | "OUTBOUND";
  details?: boolean;
}) {
  const inbound = kind === "INBOUND";
  if (inbound && order.legacyInbound?.status === "COMPLETED")
    return (
      <View style={detailUI.row}>
        <Icon name="business-outline" size={20} color={c.primary} />
        <View style={detailUI.grow}>
          <Body style={{ ...detailUI.text, fontWeight: "600" }}>
            Recepción anterior en sede
          </Body>
          <Body style={detailUI.small}>
            {scheduledDateLabel(order.legacyInbound.scheduledDate)}
          </Body>
          <Body style={detailUI.small}>
            {order.legacyInbound.addressFull || order.facilityName}
          </Body>
          <Body style={detailUI.small}>Registro histórico completado.</Body>
        </View>
      </View>
    );
  const leg = raw?.legs?.find((item) => item.kind === kind);
  const local = inbound ? order.pickup : order.delivery;
  const method =
    leg?.method ??
    (inbound
      ? order.fulfillmentPlan.inbound.method
      : order.fulfillmentPlan.outbound.method);
  const title = inbound
    ? "Recogida a domicilio"
    : method === "DRIVER"
      ? "Entrega a domicilio"
      : "Retiro en sede";
  const date = server ? leg?.slot?.date : local.date;
  const hours = server
    ? leg?.slot
      ? `${leg.slot.startTime}–${leg.slot.endTime}`
      : ""
    : local.timeSlot?.replace(/\s*-\s*/g, "–");
  const address = server
    ? method === "CUSTOMER"
      ? (raw?.facility?.name ?? order.facilityName)
      : leg?.addressText
    : local.addressFull;
  const facilityAddress =
    server && method === "CUSTOMER"
      ? facilities.find((item) => item.id === raw?.facilityId)?.address
      : undefined;
  const driver =
    leg?.method === "DRIVER"
      ? leg.driver?.name
      : !server && order.assignedDriverId
        ? order.assignedDriverName
        : undefined;
  return (
    <View style={detailUI.row}>
      <Icon
        name={method === "DRIVER" ? "car-outline" : "business-outline"}
        size={20}
        color={c.primary}
      />
      <View style={detailUI.grow}>
        <Body style={{ ...detailUI.text, fontWeight: "600" }}>{title}</Body>
        <Body style={detailUI.text}>
          {server && !raw
            ? "Consultando programación…"
            : scheduledDateLabel(date)}
        </Body>
        {hours ? <Body style={detailUI.text}>{hours}</Body> : null}
        <Body style={detailUI.small}>
          {address?.trim() || "Dirección no disponible"}
        </Body>
        {method === "CUSTOMER" &&
        leg?.addressText &&
        leg.addressText !== address ? (
          <Body style={detailUI.small}>{leg.addressText}</Body>
        ) : null}
        {leg?.driver?.userId && !driver ? (
          <Body style={detailUI.small}>Chofer asignado</Body>
        ) : null}
        {facilityAddress ? (
          <Body style={detailUI.small}>{facilityAddress}</Body>
        ) : null}
        {driver ? (
          <Body style={detailUI.small}>Chofer asignado: {driver}</Body>
        ) : null}
        {details && inbound && order.pickup.notes ? (
          <Body style={detailUI.small}>{order.pickup.notes}</Body>
        ) : null}
        {details && !inbound && order.delivery.deliveryNotes ? (
          <Body style={detailUI.small}>{order.delivery.deliveryNotes}</Body>
        ) : null}
        {details && order.legacyInbound?.status === "COMPLETED" && inbound ? (
          <Body style={detailUI.small}>
            Recepción anterior en sede registrada en el historial.
          </Body>
        ) : null}
      </View>
    </View>
  );
}
export function RequestTrackingCard({
  order,
  raw,
  server,
}: {
  order: Order;
  raw: BackendOrderDetails | null;
  server: boolean;
}) {
  const view = detailTracking(order, raw);
  const { width, fontScale } = useWindowDimensions();
  const vertical = width < 360 || fontScale > 1.2;
  return (
    <View style={detailUI.section}>
      <Body
        style={{
          ...detailUI.small,
          color: view.exceptional ? c.warning : c.primary,
        }}
      >
        {statusLabels[order.status] ?? "Estado del pedido"}
      </Body>
      <Title style={detailUI.headline}>{view.title}</Title>
      <Body style={detailUI.text}>{view.description}</Body>
      {view.steps.length ? (
        <View
          accessibilityLabel="Progreso del pedido"
          style={{
            flexDirection: vertical ? "column" : "row",
            gap: vertical ? 8 : 3,
            paddingVertical: 8,
          }}
        >
          {view.steps.map((step, index) => {
            const color =
              step.state === "complete"
                ? c.success
                : step.state === "blocked"
                  ? c.warning
                  : step.state === "current"
                    ? c.primary
                    : c.muted;
            const state = {
              complete: "Completada",
              blocked: "Requiere atención",
              current: "Etapa actual",
              future: "Pendiente",
            }[step.state];
            return (
              <View
                key={step.label}
                accessible
                accessibilityLabel={`${step.label}: ${state}`}
                style={{
                  flex: vertical ? undefined : 1,
                  alignItems: vertical ? "flex-start" : "center",
                  flexDirection: vertical ? "row" : "column",
                  gap: 6,
                }}
              >
                <View
                  style={{
                    borderWidth: 1.5,
                    borderColor: color,
                    width: 23,
                    height: 23,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      step.state === "current" ? c.infoSoft : c.surface,
                  }}
                >
                  {step.state === "complete" ? (
                    <Icon name="checkmark" size={14} color={color} />
                  ) : (
                    <Text style={{ color, fontSize: 11 }}>{index + 1}</Text>
                  )}
                </View>
                <Text
                  style={{
                    color,
                    fontSize: vertical ? 13 : 11,
                    lineHeight: 16,
                    textAlign: "center",
                  }}
                >
                  {index === 0 && !vertical ? "Confirm." : step.label}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
      {view.nextLeg ? (
        <View style={detailUI.line}>
          <Body style={detailUI.small}>Próximo movimiento programado</Body>
          <ScheduleMovement
            order={order}
            raw={raw}
            server={server}
            kind={view.nextLeg}
          />
        </View>
      ) : null}
    </View>
  );
}
export function OrderItems({
  order,
  preview = false,
}: {
  order: Order;
  preview?: boolean;
}) {
  const items = preview ? order.items.slice(0, 2) : order.items;
  return (
    <View style={{ gap: 12 }}>
      {order.pricingModel === "PER_WEIGHT" ? (
        <Body style={detailUI.text}>
          {order.weightLb != null
            ? `Peso registrado: ${order.weightLb} lb`
            : "Servicio por peso · pendiente de pesaje"}
        </Body>
      ) : null}
      {items.map((item, index) => (
        <View
          key={`${item.id}:${item.serviceType}:${index}`}
          style={detailUI.row}
        >
          <Icon name="shirt-outline" size={20} color={c.primary} />
          <View style={detailUI.grow}>
            <Body style={{ ...detailUI.text, fontWeight: "600" }}>
              {item.garmentType}
            </Body>
            <Body style={detailUI.small}>
              {item.serviceType} · {item.quantity}{" "}
              {item.quantity === 1 ? "unidad" : "unidades"}
            </Body>
            {!preview && item.notes ? (
              <Body style={detailUI.small}>{item.notes}</Body>
            ) : null}
          </View>
          <Body style={detailUI.amount}>
            {money(item.quantity * item.unitPrice)}
          </Body>
        </View>
      ))}
      {!items.length && order.pricingModel !== "PER_WEIGHT" ? (
        <Body style={detailUI.small}>Sin detalle de prendas disponible.</Body>
      ) : null}
      {!preview
        ? order.extras.map((extra) => (
            <ValueRow
              key={extra.id}
              label={extra.name}
              value={money(extra.price)}
            />
          ))
        : null}
    </View>
  );
}
export function ActivityRecord({
  event,
  showDay = true,
  timezone,
}: {
  event: Order["timeline"][number];
  showDay?: boolean;
  timezone?: string;
}) {
  const stamp = eventDate(event.timestamp, timezone);
  const title = /^[A-Z_]+$/.test(event.title)
    ? (statusLabels[event.status] ?? "Actualización registrada")
    : event.title;
  return (
    <View style={{ gap: 8 }}>
      {showDay ? (
        <Body style={{ ...detailUI.small, fontWeight: "600" }}>
          {stamp.day}
        </Body>
      ) : null}
      <View style={detailUI.row}>
        <Icon
          name={eventIcon(title, event.status)}
          size={18}
          color={c.primary}
        />
        <View style={detailUI.grow}>
          <Body style={detailUI.text}>{title}</Body>
          {event.description ? (
            <Body style={detailUI.small}>{event.description}</Body>
          ) : null}
        </View>
        <Body style={detailUI.small}>{stamp.time}</Body>
      </View>
    </View>
  );
}
export function RequestActivity({
  order,
  preview = false,
  timezone,
}: {
  order: Order;
  preview?: boolean;
  timezone?: string;
}) {
  const events = recentEvents(order.timeline);
  const visible = preview ? events.slice(0, 3) : events;
  return (
    <View style={{ gap: 14 }}>
      {!visible.length ? (
        <Body style={detailUI.small}>Aún no hay actividad disponible.</Body>
      ) : null}
      {visible.map((event, index) => (
        <ActivityRecord
          key={event.key}
          event={event}
          timezone={timezone}
          showDay={
            !index ||
            eventDate(visible[index - 1].timestamp, timezone).day !==
              eventDate(event.timestamp, timezone).day
          }
        />
      ))}
    </View>
  );
}
export function ValueRow({
  label,
  value,
  discount = false,
}: {
  label: string;
  value: string;
  discount?: boolean;
}) {
  return (
    <View
      style={{
        ...detailUI.row,
        justifyContent: "space-between",
        borderBottomWidth: 1,
        borderBottomColor: c.divider,
        paddingVertical: 9,
      }}
    >
      <Body style={[detailUI.text, { flex: 1 }]}>{label}</Body>
      <Body
        style={[
          detailUI.amount,
          {
            flexShrink: 1,
            textAlign: "right",
            color: discount ? c.success : c.text,
          },
        ]}
      >
        {value}
      </Body>
    </View>
  );
}
export function PaymentBreakdown({
  order,
  billing,
  server,
}: {
  order: Order;
  billing: OrderBilling;
  server: boolean;
}) {
  const raw = billing.order;
  const value = (n: unknown, discount = false) =>
    n == null || n === "" || !Number.isFinite(Number(n))
      ? "No disponible"
      : `${discount && Number(n) > 0 ? "−" : ""}${money(Number(n))}`;
  const rows = server
    ? ([
        ["Prendas y servicios", raw?.itemsSubtotal, false],
        ["Servicios adicionales", raw?.extrasTotal, false],
        ["Promoción", raw?.discount, true],
        ["Beneficio de membresía", raw?.membershipDiscount, true],
        ["Envío", raw?.logisticsFee, false],
        ["Impuestos", raw?.tax, false],
      ] as const)
    : ([
        ["Prendas y servicios", order.pricing.itemsSubtotal, false],
        ["Servicios adicionales", order.pricing.extrasTotal, false],
        ["Promoción", order.pricing.discount, true],
        [
          "Beneficio de membresía",
          order.pricing.membershipBenefitDiscount,
          true,
        ],
        ["Envío", order.pricing.deliveryFee, false],
      ] as const);
  return (
    <View style={{ gap: 8 }}>
      <Body style={detailUI.small}>Pedido {order.id}</Body>
      <Body style={detailUI.small}>
        {order.pricingStatus === "ESTIMATED"
          ? "Valor estimado"
          : order.pricingStatus === "PENDING_WEIGHT"
            ? "El valor depende del pesaje en planta"
            : "Importes registrados para tu pedido"}
      </Body>
      {rows.map(([label, amount, discount]) => (
        <ValueRow
          key={label}
          label={label}
          value={value(amount, discount)}
          discount={discount}
        />
      ))}
      {server && rows.some(([, amount]) => amount == null) ? (
        <Body style={detailUI.small}>
          El servidor no ha proporcionado todos los conceptos. Se conserva el
          total registrado.
        </Body>
      ) : null}
      {billing.adjustments.map((item) => (
        <View key={item.id} style={detailUI.line}>
          <ValueRow
            label={item.customerMessage}
            value={`${Number(item.amountDifference) > 0 ? "+" : ""}${value(item.amountDifference)}`}
          />
          <Body style={detailUI.small}>
            {item.status === "APPROVED"
              ? "Aplicado"
              : item.status === "PENDING_CUSTOMER"
                ? "Requiere tu aprobación"
                : "Rechazado"}
          </Body>
        </View>
      ))}
      <ValueRow
        label="Total registrado"
        value={
          order.pricingStatus === "PENDING_WEIGHT"
            ? "Por calcular"
            : value(server ? raw?.total : order.pricing.total)
        }
      />
      {server ? (
        <>
          <ValueRow label="Monto pagado" value={value(raw?.amountPaid)} />
          <ValueRow label="Saldo pendiente" value={value(raw?.amountDue)} />
        </>
      ) : null}
    </View>
  );
}
