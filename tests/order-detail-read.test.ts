import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../src/services/api/apiClient";
import { OrderDetailSyncError, orderDetailErrorMessage, readOrderWithRetry } from "../src/features/orders/model/orderDetailRead";

test("un fallo temporal al abrir un pedido recién creado reintenta solo su lectura", async () => {
  for (const failure of [new TypeError("Network request failed"), new ApiError("Unavailable", 503)]) {
    let calls = 0;
    const order = { id: "new-order", version: 1 };
    const actual = await readOrderWithRetry(async () => {
      if (++calls === 1) throw failure;
      return order;
    }, () => true, async () => {});
    assert.equal(actual, order);
    assert.equal(calls, 2);
  }
});
test("un fallo persistente no genera un bucle de consultas", async () => {
  let calls = 0;
  await assert.rejects(readOrderWithRetry(async () => { calls++; throw new TypeError("Failed to fetch"); }, () => true, async () => {}));
  assert.equal(calls, 2);
});
test("sesión vencida, falta de permiso y pedido eliminado no se reintentan", async () => {
  for (const status of [401, 403, 404, 429]) {
    let calls = 0;
    await assert.rejects(readOrderWithRetry(async () => { calls++; throw new ApiError("Rejected", status); }, () => true, async () => {}));
    assert.equal(calls, 1);
  }
});
test("no vuelve a consultar si el usuario abandonó el detalle", async () => {
  let calls = 0, active = true;
  await assert.rejects(readOrderWithRetry(async () => { calls++; throw new TypeError("Failed to fetch"); }, () => active, async () => { active = false; }));
  assert.equal(calls, 1);
});
test("el aviso distingue conexión, permisos, eliminación y sincronización del dispositivo", () => {
  assert.match(orderDetailErrorMessage(new TypeError("Network request failed")), /conexión/);
  assert.match(orderDetailErrorMessage(new ApiError("Forbidden", 403)), /no tiene acceso/);
  assert.match(orderDetailErrorMessage(new ApiError("Not found", 404)), /ya no está disponible/);
  assert.match(orderDetailErrorMessage(new OrderDetailSyncError()), /El servidor respondió/);
});
