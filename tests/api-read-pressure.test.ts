import assert from "node:assert/strict";
import { test } from "node:test";
import { apiRequest, ApiError, parseResponse } from "../src/services/api/apiClient";

test("las lecturas simultáneas se comparten sin guardar respuestas ni repetir pagos", async () => {
  const original = globalThis.fetch;
  let reads = 0, writes = 0;
  globalThis.fetch = async (_url, options) => {
    if (options?.method === "POST") writes++; else reads++;
    await new Promise(resolve => setTimeout(resolve, 10));
    return new Response(JSON.stringify({ version: reads }), { status: 200 });
  };
  try {
    const [a, b] = await Promise.all([apiRequest("/orders/shared"), apiRequest("/orders/shared")]);
    assert.deepEqual(a, b); assert.equal(reads, 1);
    await apiRequest("/orders/shared"); assert.equal(reads, 2);
    await Promise.all([apiRequest("/orders/shared/pay", { method: "POST" }), apiRequest("/orders/shared/pay", { method: "POST" })]);
    assert.equal(writes, 2);
  } finally { globalThis.fetch = original; }
});

test("un 429 respeta Retry-After sin enviar nuevas lecturas durante la espera", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response('{}', { status: 429, headers: { 'Retry-After': '1' } });
  };
  try {
    for (let i = 0; i < 3; i++) await assert.rejects(apiRequest("/orders/cooldown"), error => error instanceof ApiError && error.retryAfterMs! > 0);
    assert.equal(calls, 1);
    // A different session must never inherit another account's cooldown.
    await assert.rejects(apiRequest("/orders/cooldown", { accessToken: 'other-session' }));
    assert.equal(calls, 2);
  } finally { globalThis.fetch = original; }
});

test("una espera sin cabecera tiene respaldo de 60 segundos", async () => {
  await assert.rejects(parseResponse(new Response('{}', { status: 429 })), error => error instanceof ApiError && error.retryAfterMs === 60_000);
});

test("después de un cambio no reutiliza una lectura iniciada antes de guardar", async () => {
  const original = globalThis.fetch;
  let release!: () => void, version = 1, calls = 0;
  globalThis.fetch = async (_url, options) => {
    if (options?.method === "POST") { version++; return new Response('{}'); }
    const snapshot = version;
    if (++calls === 1) await new Promise<void>(resolve => { release = resolve; });
    return new Response(JSON.stringify({ version: snapshot }));
  };
  try {
    const old = apiRequest("/orders/updated");
    await apiRequest("/orders/updated/change", { method: "POST" });
    assert.deepEqual(await apiRequest("/orders/updated"), { version: 2 });
    release(); await old;
    assert.equal(calls, 2);
  } finally { globalThis.fetch = original; }
});
