import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clientCanReschedule,
  customerDetailRecords,
  paymentControlsOpen,
  detailTracking,
  eventDate,
  recentEvents,
  scheduledDateLabel,
} from "../src/features/orders/model/detailPresentation";
import { initializeSeededState } from "./fixtures/seedState";
import type { Order } from "../src/domain/models";
const make = (status: Order["status"], home = true): Order => {
  const order = initializeSeededState(new Date("2026-12-17T15:00:00Z"))
    .orders[0];
  return {
    ...order,
    status,
    timeline: [],
    fulfillmentPlan: {
      ...order.fulfillmentPlan,
      mode: home ? "HOME_HOME" : "HOME_STORE",
      outbound: {
        ...order.fulfillmentPlan.outbound,
        method: home ? "DRIVER" : "CUSTOMER",
      },
    },
  };
};
test("asignar no completa recogida ni inicia reparto; modalidad cambia las etapas finales", () => {
  const pickup = detailTracking(make("PICKUP_ASSIGNED"));
  assert.equal(pickup.steps[0].state, "complete");
  assert.equal(pickup.steps[1].state, "current");
  assert.match(pickup.description, /aún no ha comenzado/);
  assert.equal(
    detailTracking(make("DELIVERY_ASSIGNED")).steps[3].state,
    "current",
  );
  assert.deepEqual(
    detailTracking(make("READY_FOR_PICKUP", false))
      .steps.map((s) => s.label)
      .slice(3),
    ["Listo", "Retiro"],
  );
});
test("regreso a inspección no conserva etapas futuras completadas y cancelación no simula progreso", () => {
  assert.equal(detailTracking(make("INSPECTION")).steps[3].state, "future");
  assert.deepEqual(detailTracking(make("CANCELLED")).steps, []);
  for (const status of ["DELIVERED", "COMPLETED", "CLOSED"] as const) {
    const view = detailTracking(make(status));
    assert.equal(view.nextLeg, null);
    assert.ok(view.steps.every((s) => s.state === "complete"));
  }
});
test("incidencia utiliza el último evento conocido, sin inferir avance cuando falta historia", () => {
  const order = make("INCIDENT");
  assert.ok(detailTracking(order).steps.every((s) => s.state === "future"));
  order.timeline = [
    {
      status: "IN_PROCESS",
      timestamp: "2026-12-17T14:00:00Z",
      title: "Lavado",
      description: "",
      completed: true,
    },
  ];
  assert.equal(detailTracking(order).steps[2].state, "blocked");
  assert.equal(detailTracking(order).steps[3].state, "future");
});
test("fecha civil no se desplaza; eventos UTC se formatean en zona del servidor", () => {
  assert.match(scheduledDateLabel("2026-12-18T00:00:00Z"), /18/);
  assert.equal(scheduledDateLabel(null), "Aún no programado");
  assert.equal(scheduledDateLabel("2026-02-31"), "Fecha no disponible");
  assert.equal(eventDate("2026-12-17T01:05:00Z").time, "20:05");
  assert.match(eventDate("2026-12-17T01:05:00Z").day, /16/);
  assert.equal(eventDate("2026-12-17").time, "");
  assert.equal(eventDate("invalida").day, "Fecha no disponible");
});
test("historial mantiene repeticiones, ordena fechas y conserva registros sin fecha", () => {
  const order = make("IN_PROCESS");
  order.timeline = [
    "2026-12-17T14:00:00Z",
    "2026-12-17T15:00:00Z",
    "2026-12-17T15:00:00Z",
    "invalida",
  ].map((timestamp) => ({
    timestamp,
    status: "IN_PROCESS",
    title: "Lavado",
    description: "",
    completed: true,
  }));
  const events = recentEvents(order.timeline);
  assert.equal(events.length, 4);
  assert.equal(events[0].originalIndex, 2);
  assert.equal(new Set(events.map((event) => event.key)).size, 4);
  assert.equal(events[3].timestamp, "invalida");
});

test("transferencia en revisión no completa confirmación y reprogramación usa señal oficial", () => {
  const order = make("PAYMENT_PENDING");
  const raw = {
    transferProofs: [{ status: "PENDING_REVIEW" }],
  } as unknown as import("../src/services/orders/orderService").BackendOrderDetails;
  const pending = detailTracking(order, raw);
  assert.match(pending.title, /verificando/);
  assert.equal(pending.steps[0].state, "current");
  assert.equal(pending.requiresReschedule, false);
  raw.scheduling = {
    requiresReschedule: true,
    expiredLegs: [],
    timezone: "America/Guayaquil",
  };
  assert.equal(detailTracking(order, raw).requiresReschedule, true);
  assert.equal(
    detailTracking(make("CANCELLED"), raw).requiresReschedule,
    false,
  );
  assert.equal(detailTracking(make("PICKED_UP")).steps[2].state, "future");
  assert.equal(
    detailTracking(make("OUT_FOR_DELIVERY")).steps[4].state,
    "current",
  );
});

test("ingreso anterior completado conserva constancia histórica sin habilitar custodia interna", () => {
  const order = make("READY_FOR_PICKUP", false);
  order.legacyInbound = {
    ...order.fulfillmentPlan.inbound,
    method: "CUSTOMER",
    status: "COMPLETED",
  };
  const old = {
    ...order.handoffs[0],
    type: "CUSTOMER_TO_FACILITY" as const,
    status: "USED" as const,
  };
  const internal = { ...old, type: "DRIVER_TO_FACILITY" as const };
  order.handoffs = [old, internal, { ...old, status: "ACTIVE" }];
  assert.deepEqual(customerDetailRecords(order), [old]);
  assert.equal(detailTracking(order).steps[1].label, "Recepción");
  assert.equal(detailTracking(order).nextLeg, "OUTBOUND");
});

test("cierre logístico no añade un bloqueo financiero que no existe en el servidor", () => {
  assert.equal(paymentControlsOpen("DELIVERED"), true);
  assert.equal(paymentControlsOpen("CLOSED"), true);
  assert.equal(paymentControlsOpen("COMPLETED"), false);
  assert.equal(paymentControlsOpen("CANCELLED"), false);
});

test("el cliente sólo cambia salida en planta, nunca franjas vencidas o datos sin consultar", () => {
  const makeRaw = () =>
    ({
      status: "IN_PROCESS",
      scheduling: {
        requiresReschedule: false,
        expiredLegs: [],
        timezone: "America/Guayaquil",
      },
      legs: [
        { kind: "OUTBOUND", slot: { date: "2026-12-18", endTime: "12:00" } },
      ],
    }) as unknown as import("../src/services/orders/orderService").BackendOrderDetails;
  const now = Date.parse("2026-12-17T15:00:00Z");
  const order = make("IN_PROCESS");
  const raw = makeRaw();
  assert.equal(clientCanReschedule(order, raw, true, now), true);
  assert.equal(clientCanReschedule(order, null, true, now), false);
  for (const status of [
    "CONFIRMED",
    "PICKUP_ASSIGNED",
    "HEADING_TO_PICKUP",
    "PICKED_UP",
    "HEADING_TO_FACILITY",
    "OUT_FOR_DELIVERY",
    "CANCELLED",
    "COMPLETED",
  ]) {
    raw.status = status;
    assert.equal(clientCanReschedule(order, raw, true, now), false, status);
  }
  raw.status = "IN_PROCESS";
  raw.scheduling!.expiredLegs = ["OUTBOUND"];
  assert.equal(clientCanReschedule(order, raw, true, now), false);
  raw.scheduling!.expiredLegs = [];
  raw.legs![0].slot!.date = "2026-12-17";
  assert.equal(
    clientCanReschedule(order, raw, true, Date.parse("2026-12-17T17:00:00Z")),
    false,
  );
  assert.equal(
    clientCanReschedule(order, raw, true, Date.parse("2026-12-17T16:59:00Z")),
    true,
  );
});
