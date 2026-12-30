import assert from "node:assert/strict";
import { test } from "node:test";
import { createNotificationHistory, createNotificationOpenQueue, notificationChannel, notificationData } from "../src/services/notifications/nativeNotificationPolicy";
import configure from "../app.config";
import type { ConfigContext } from "expo/config";

test("normaliza los datos remotos y conserva los destinos sin aceptar valores inválidos", () => {
  assert.deepEqual(notificationData(null), {});
  assert.deepEqual(notificationData({ category: "CHAT", orderId: " order-1 ", notificationId: "notice-1", promoCode: 42, ignored: "x" }), {
    category: "CHAT", type: "CHAT", orderId: "order-1", notificationId: "notice-1",
  });
  assert.deepEqual(notificationData({ type: "PROMO", promoCode: " LAUNDRY " }), { type: "PROMO", promoCode: "LAUNDRY" });
});

test("cada app usa un canal nativo para mensajes, pedidos y asignaciones", () => {
  assert.equal(notificationChannel("CLIENT", { category: "ORDER_STATUS" }), "orders");
  assert.equal(notificationChannel("DRIVER", { type: "ORDER_ASSIGNED" }), "assignments");
  assert.equal(notificationChannel("CLIENT", { type: "CHAT" }), "chat");
  assert.equal(notificationChannel("DRIVER", { category: "CHAT" }), "chat");
  assert.equal(notificationChannel("CLIENT", { type: "PROMO" }), "promotions");
  assert.equal(notificationChannel("DRIVER", { category: "SYSTEM" }), "system");
});

test("un mismo aviso no se presenta dos veces entre el socket y la recepción remota", () => {
  let now = 0;
  const history = createNotificationHistory(() => now);
  assert.equal(history.claim("same-notice"), true);
  assert.equal(history.claim("same-notice"), false);
  assert.equal(history.claim("other-notice"), true);
  now += 5 * 60_000;
  assert.equal(history.claim("same-notice"), true);
  history.forget("same-notice");
  assert.equal(history.claim("same-notice"), true);
});

test("el historial de deduplicación no crece sin límite", () => {
  const history = createNotificationHistory(() => 0);
  for (let i = 0; i <= 256; i++) assert.equal(history.claim(`notice-${i}`), true);
  assert.equal(history.claim("notice-0"), true);
  assert.equal(history.claim("notice-256"), false);
});

test("un toque con la app cerrada espera la navegación y abre el destino una sola vez", () => {
  let ready = false;
  const opened: unknown[] = [];
  const queue = createNotificationOpenQueue(() => ready, data => opened.push(data));
  const data = { type: "CHAT", orderId: "order-1" };
  queue.receive(data); queue.flush(); assert.deepEqual(opened, []);
  ready = true; queue.flush(); queue.flush(); assert.deepEqual(opened, [data]);
  queue.receive({ type: "SYSTEM" }); assert.equal(opened.length, 2);
});

test("cambiar de sesión descarta un destino pendiente", () => {
  let ready = false;
  const opened: unknown[] = [];
  const queue = createNotificationOpenQueue(() => ready, data => opened.push(data));
  queue.receive({ orderId: "previous-account-order" }); queue.clear();
  ready = true; queue.flush(); assert.deepEqual(opened, []);
});

test("el build vincula EAS y Firebase sin perder Google Maps ni la configuración existente", () => {
  const keys = ["EXPO_PUBLIC_EAS_PROJECT_ID", "GOOGLE_SERVICES_FILE", "GOOGLE_MAPS_ANDROID_API_KEY"] as const;
  const original = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID = "test-project-id";
    process.env.GOOGLE_SERVICES_FILE = "./test-google-services.json";
    process.env.GOOGLE_MAPS_ANDROID_API_KEY = "test-maps-key";
    const config = configure({ config: {
      name: "Test App", slug: "test-app", extra: { marker: true, eas: { owner: "existing-owner" } },
      android: { package: "com.example.test", config: { marker: true } },
    } } as unknown as ConfigContext);
    assert.equal(config.extra?.eas.projectId, "test-project-id");
    assert.equal(config.extra?.marker, true);
    assert.equal(config.extra?.eas.owner, "existing-owner");
    assert.equal(config.android?.googleServicesFile, "./test-google-services.json");
    assert.equal(config.android?.config?.googleMaps?.apiKey, "test-maps-key");
    assert.equal(config.android?.package, "com.example.test");
  } finally {
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key]; else process.env[key] = original[key];
    }
  }
});

test("los builds de distribución usan APNs de producción y conservan las opciones del plugin", () => {
  const previous = process.env.EAS_BUILD_PROFILE;
  try {
    for (const profile of ["preview", "production", "development"]) {
      process.env.EAS_BUILD_PROFILE = profile;
      const config = configure({ config: { name: "Test", slug: "test", plugins: [
        ["expo-notifications", { defaultChannel: "orders", enableRemoteNotifications: true }], "expo-font",
      ] } } as ConfigContext);
      const plugin = config.plugins?.[0] as [string, Record<string, unknown>];
      assert.equal(plugin[1].mode, profile === "development" ? "development" : "production");
      assert.equal(plugin[1].defaultChannel, "orders");
      assert.equal(plugin[1].enableRemoteNotifications, true);
      assert.equal(config.plugins?.[1], "expo-font");
    }
  } finally {
    if (previous === undefined) delete process.env.EAS_BUILD_PROFILE; else process.env.EAS_BUILD_PROFILE = previous;
  }
});
