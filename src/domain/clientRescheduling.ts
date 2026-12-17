/** El cliente sólo modifica la salida mientras las prendas permanecen en planta. */
export function clientCanChangeSchedule(status: string, leg = "OUTBOUND") {
  return (
    leg === "OUTBOUND" &&
    [
      "AT_FACILITY",
      "WEIGHING",
      "INSPECTION",
      "PRICING_PENDING",
      "CUSTOMER_APPROVAL_PENDING",
      "IN_PROCESS",
      "QUALITY_CONTROL",
      "READY_FOR_DELIVERY",
      "READY_FOR_PICKUP",
      "DELIVERY_SCHEDULED",
      "DELIVERY_ASSIGNED",
    ].includes(status)
  );
}

/** Compara la fecha civil de la franja con el reloj en la zona operativa. */
export function clientSlotHasEnded(
  date: string | undefined,
  end: string | undefined,
  timezone = "America/Guayaquil",
  now = Date.now(),
) {
  if (!date || !end) return false;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const part = (name: string) =>
      parts.find((item) => item.type === name)?.value;
    const current = `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}`;
    return `${date.slice(0, 10)} ${end.slice(0, 5)}` <= current;
  } catch {
    return true;
  }
}
