import { test } from "node:test";
import assert from "node:assert/strict";
import { mapBackendOrderToDomain, type BackendOrderDetails, type PriceAdjustment, type TransferProof } from "../src/services/orders/orderService";
import { activeLeg, canReschedule, handoffType, paymentState, primaryAction, calendarDate } from "../src/features/orders/model/detailFlow";
import { initializeSeededState } from "./fixtures/seedState";
import { transact } from "../src/domain/repository";

const raw = { id: "5b7c1f0e-3a2d-4c8b-9e61-0f2a4d6c8e10", number: 18, mode: "HOME_HOME", status: "PAYMENT_PENDING", facilityId: "facility", version: 4, total: "16.68", amountDue: "16.68", amountPaid: "0", paymentStatus: "PENDING", paymentMethodKind: "TRANSFER", pricingStatus: "FINAL", createdAt: "2026-12-01T12:00:00Z" } as BackendOrderDetails;
const pending = { id: "proof", status: "PENDING_REVIEW", createdAt: "2026-12-01T12:00:00Z" } as TransferProof;
test("una transferencia en revisión bloquea billetera y otro comprobante", () => {
  const state = paymentState(raw, [], [pending]);
  assert.equal(state.canPay, false); assert.equal(state.canUpload, false);
  assert.equal(primaryAction(mapBackendOrderToDomain(raw), state, true), undefined);
  assert.equal(primaryAction(mapBackendOrderToDomain({ ...raw, status: "ARRIVED_FOR_PICKUP" }), state, true), "code");
});
test("aprobación pendiente, errores de consulta y saldo desconocido impiden cobrar", () => {
  const price = { id: "adjust", status: "PENDING_CUSTOMER" } as PriceAdjustment;
  const pendingOrder = { ...raw, status: "CUSTOMER_APPROVAL_PENDING" };
  const state = paymentState(pendingOrder, [price], []);
  assert.equal(primaryAction(mapBackendOrderToDomain(pendingOrder), state, true), "adjustment");
  assert.equal(state.canPay, false); assert.equal(state.canUpload, false);
  assert.equal(paymentState(raw, [], [], "Error").canPay, false);
  assert.equal(paymentState({ ...raw, amountDue: undefined }, [], []).canPay, false);
});
test("el comprobante rechazado habilita reenvío con el saldo vigente", () => {
  const state = paymentState(raw, [], [{ ...pending, status: "REJECTED" }]);
  assert.equal(state.canUpload, true); assert.equal(state.canPay, true);
  assert.equal(primaryAction(mapBackendOrderToDomain(raw), state, true), "upload");
  assert.equal(paymentState({ ...raw, amountDue: "0", paymentStatus: "PAID" }, [], [{ ...pending, status: "APPROVED" }]).canPay, false);
});
test("cada código exige la etapa y modalidad correspondiente, incluyendo retiro vencido", () => {
  const order = mapBackendOrderToDomain({ ...raw, status: "READY_FOR_PICKUP", mode: "HOME_STORE" });
  assert.equal(handoffType(order), "FACILITY_TO_CUSTOMER");
  assert.equal(handoffType({ ...order, scheduling: { timezone: "America/Guayaquil", requiresReschedule: true, expiredLegs: ["OUTBOUND"] } }), undefined);
  assert.equal(handoffType(mapBackendOrderToDomain({ ...raw, status: "ARRIVED_FOR_DELIVERY", mode: "HOME_STORE" })), undefined);
  assert.equal(handoffType(mapBackendOrderToDomain({ ...raw, status: "ARRIVED_FOR_DELIVERY", mode: "HOME_HOME" })), "DRIVER_TO_CUSTOMER");
});
test("cierre sin citas futuras; reprogramación solo en planta con corte de política", () => {
  const order = mapBackendOrderToDomain({ ...raw, status: "IN_PROCESS", scheduling: { timezone: "America/Guayaquil", cutoffMinutes: 90 }, legs: [{ kind: "OUTBOUND", status: "SCHEDULED", method: "DRIVER", slot: { id: "slot", date: "2026-12-24", startTime: "14:00", endTime: "16:00" } }] } as never);
  assert.equal(activeLeg(order), "outbound");
  assert.equal(canReschedule(order, Date.parse("2026-12-24T17:29:00Z")), true);
  assert.equal(canReschedule(order, Date.parse("2026-12-24T17:30:00Z")), true);
  assert.equal(canReschedule(order, Date.parse("2026-12-24T17:30:01Z")), false);
  assert.equal(canReschedule(order, Date.parse("2026-12-24T17:31:00Z")), false);
  for (const status of ["CANCELLED", "COMPLETED", "DELIVERED"] as const) {
    assert.equal(activeLeg({ ...order, status }), null);
    assert.equal(canReschedule({ ...order, status }), false);
  }
  assert.match(calendarDate("2026-12-24T00:00:00Z"), /24/);
});
test("las respuestas de lista y versiones antiguas no borran la agenda detallada", () => {
  const state = initializeSeededState(); state.session = { id: state.customers[0].id, role: "CLIENT" };
  const detail = { ...raw, status: "IN_PROCESS", itemsSubtotal: "16.68", legs: [{ id: "leg", kind: "OUTBOUND", method: "DRIVER", status: "SCHEDULED", addressText: "Dirección confirmada", slot: { id: "slot", date: "2026-12-24", startTime: "14:00", endTime: "16:00" } }] };
  const first = transact(state, r => r.syncOrdersFromApi([detail as never])).state;
  const second = transact(first, r => r.syncOrdersFromApi([{ ...raw, status: "QUALITY_CONTROL", version: 5 }])).state;
  const third = transact(second, r => r.syncOrdersFromApi([detail as never])).state;
  const order = third.orders.find(o => o.backendId === raw.id)!;
  assert.equal(order.status, "QUALITY_CONTROL");
  assert.equal(order.fulfillmentPlan.outbound.timeSlotText, "14:00 - 16:00");
  assert.equal(order.fulfillmentPlan.outbound.addressFull, "Dirección confirmada");
});
