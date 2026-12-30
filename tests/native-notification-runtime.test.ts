import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import ts from "typescript";
import * as policy from "../src/services/notifications/nativeNotificationPolicy";

// Exercise the real runtime with OS/network adapters: Node cannot load React Native native modules.
function harness(options: { app?: "CLIENT" | "DRIVER"; platform?: "ios" | "android"; project?: boolean; granted?: boolean; askAgain?: boolean; expoGo?: boolean; initial?: any; existingChannels?: boolean } = {}) {
  const app = options.app ?? "CLIENT";
  let session = { accessToken: "test-access", user: { id: "test-owner", role: app } };
  let permission = options.granted ?? true;
  let handler: any, listener: any;
  let registrationBarrier: Promise<void> | undefined;
  const stored = new Map<string, string>();
  const calls = { tokens: 0, requests: 0, devices: [] as any[], removed: [] as any[], scheduled: [] as any[], channels: [] as string[], clears: 0, unsubscribed: 0, rotations: 0 };
  const sdk = {
    setNotificationHandler: (value: any) => { handler = value; },
    getNotificationChannelAsync: async () => options.existingChannels ? { importance: 1 } : null,
    setNotificationChannelAsync: async (id: string) => { calls.channels.push(id); },
    addPushTokenListener: () => { calls.rotations++; return { remove() {} }; },
    AndroidImportance: { HIGH: 4, MAX: 5 }, AndroidNotificationVisibility: { PRIVATE: 2 },
    getPermissionsAsync: async () => ({ granted: permission, canAskAgain: options.askAgain ?? false }),
    requestPermissionsAsync: async () => { calls.requests++; permission = true; return { granted: true }; },
    getExpoPushTokenAsync: async () => { calls.tokens++; return { data: "ExpoPushToken[test-device]" }; },
    scheduleNotificationAsync: async (value: any) => { calls.scheduled.push(value); return value.identifier; },
    addNotificationResponseReceivedListener: (value: any) => { listener = value; return { remove() { calls.unsubscribed++; } }; },
    getLastNotificationResponseAsync: async () => options.initial ?? null,
    clearLastNotificationResponseAsync: async () => { calls.clears++; },
  };
  const adapters: Record<string, any> = {
    "@react-native-async-storage/async-storage": {
      getItem: async (key: string) => stored.get(key) ?? null,
      setItem: async (key: string, value: string) => { stored.set(key, value); },
      removeItem: async (key: string) => { stored.delete(key); },
    },
    "expo-constants": { executionEnvironment: options.expoGo ? "storeClient" : "standalone", easConfig: null, expoConfig: {} },
    "react-native": { Platform: { OS: options.platform ?? "android" }, AppState: { currentState: "active" } },
    "../auth/authService": { getStoredAuthSession: async () => ({ ...session }) },
    "./notificationsService": { notificationsService: {
      registerDeviceToken: async (payload: any, access: string) => { calls.devices.push({ payload, access }); await registrationBarrier; },
      unregisterDeviceToken: async (...args: any[]) => { calls.removed.push(args); },
    } },
    "./nativeNotificationPolicy": policy,
    "expo-notifications": sdk,
    "expo-device": { modelName: "Test device" },
  };
  const source = readFileSync(resolve("src/services/notifications/nativeNotificationRuntime.ts"), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const compiled = { exports: {} as any };
  runInNewContext(output, { exports: compiled.exports, module: compiled,
    require: (name: string) => { assert.ok(name in adapters, `Unexpected native adapter: ${name}`); return adapters[name]; },
    process: { env: options.project === false ? {} : { EXPO_PUBLIC_EAS_PROJECT_ID: "test-project" } },
    __DEV__: false, console, Date,
  });
  return {
    manager: compiled.exports.createNativeNotifications(app, "test-native-token"), calls, stored,
    async settle() { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)); },
    handle: (data: any) => handler.handleNotification({ request: { content: { data } } }),
    respond: (value: any) => listener(value),
    setSession: (owner: string) => { session = { accessToken: `access-${owner}`, user: { id: owner, role: app } }; },
    holdRegistration: (barrier: Promise<void>) => { registrationBarrier = barrier; },
    setAppState: (state: string) => { adapters["react-native"].AppState.currentState = state; },
  };
}

test("el registro concurrente pide permiso y registra el dispositivo una sola vez", async () => {
  const h = harness({ granted: false, askAgain: true });
  await Promise.all([h.manager.register(), h.manager.register(), h.manager.register()]);
  assert.equal(h.calls.requests, 1); assert.equal(h.calls.tokens, 1); assert.equal(h.calls.devices.length, 1);
  assert.ok(h.calls.channels.includes("orders")); assert.ok(h.calls.channels.includes("chat"));
  assert.equal(h.calls.devices[0].payload.appType, "CLIENT");
  await h.manager.register(); assert.equal(h.calls.devices.length, 1);
  assert.equal(h.manager.getStatus().remote, "registered");
});

test("el conductor registra su audiencia y su canal de asignaciones", async () => {
  const h = harness({ app: "DRIVER" });
  await h.manager.register();
  assert.equal(h.calls.devices[0].payload.appType, "DRIVER");
  assert.ok(h.calls.channels.includes("assignments"));
});

test("permisos denegados no generan nuevos diálogos ni registros remotos", async () => {
  const h = harness({ granted: false, askAgain: false });
  assert.equal(await h.manager.register(), null);
  assert.equal(h.calls.requests, 0); assert.equal(h.calls.tokens, 0); assert.equal(h.calls.devices.length, 0);
  assert.equal(h.manager.getStatus().permission, "denied");
  await h.manager.presentRealtime({ id: "denied", title: "Aviso", body: "Sin permiso" });
  assert.equal(h.calls.scheduled.length, 0);
});

test("el respaldo local no simula recepción con la app en segundo plano o cerrada", async () => {
  const h = harness({ project: false }); await h.manager.register();
  h.setAppState("background");
  await h.manager.presentRealtime({ id: "background", title: "Aviso", body: "Segundo plano" });
  assert.equal(h.calls.scheduled.length, 0);
});

test("los canales nativos existentes conservan las preferencias del usuario", async () => {
  const h = harness({ existingChannels: true }); await h.manager.register();
  assert.equal(h.calls.channels.length, 0); assert.equal(h.calls.devices.length, 1);
});

test("sin proyecto remoto se presenta un aviso local y no se duplica al llegar el remoto", async () => {
  const h = harness({ project: false });
  await h.manager.register();
  assert.equal(h.manager.getStatus().remote, "unconfigured");
  const payload = { id: "notice-1", category: "CHAT", title: "Mensaje", body: "Mensaje del pedido", orderId: "order-1" };
  await h.manager.presentRealtime(payload); await h.manager.presentRealtime(payload);
  assert.equal(h.calls.scheduled.length, 1);
  const local = h.calls.scheduled[0];
  assert.equal(local.trigger.channelId, "chat"); assert.equal(local.content.data.orderId, "order-1");
  assert.equal((await h.handle(local.content.data)).shouldShowBanner, true);
  assert.equal((await h.handle({ notificationId: "notice-1" })).shouldShowBanner, false);
});

test("con registro remoto no se programa un aviso local adicional", async () => {
  const h = harness(); await h.manager.register();
  await h.manager.presentRealtime({ id: "notice-2", category: "ORDER_STATUS", title: "Pedido", body: "En camino" });
  assert.equal(h.calls.scheduled.length, 0);
  const first = await h.handle({ notificationId: "notice-2" });
  assert.equal(first.shouldShowBanner, true); assert.equal(first.shouldShowList, true); assert.equal(first.shouldPlaySound, true);
  assert.equal((await h.handle({ notificationId: "notice-2" })).shouldShowBanner, false);
});

test("en Expo Go el respaldo iOS es local y no promete recepción con la app cerrada", async () => {
  const h = harness({ expoGo: true, platform: "ios" }); await h.manager.register();
  assert.equal(h.calls.tokens, 0); assert.equal(h.calls.rotations, 0);
  assert.equal(h.manager.getStatus().reason, "expo_go");
  await h.manager.presentRealtime({ id: "notice-3", category: "ORDER_STATUS", title: "Pedido", body: "En camino" });
  assert.equal(h.calls.scheduled.length, 1); assert.equal(h.calls.scheduled[0].trigger, null);
});

test("la respuesta inicial y el listener no abren dos veces la misma notificación", async () => {
  const initial = { actionIdentifier: "default", notification: { request: { identifier: "native-1", content: { data: { category: "CHAT", orderId: "order-1" } } } } };
  const h = harness({ initial }); const opened: any[] = [];
  const stop = h.manager.subscribe((value: any) => opened.push(value)); await h.settle();
  h.respond(initial); await h.settle();
  assert.equal(opened.length, 1); assert.equal(opened[0].type, "CHAT");
  assert.equal(h.calls.clears, 1); stop(); assert.equal(h.calls.unsubscribed, 1);
});

test("cerrar la suscripción durante el arranque no abre una notificación antigua", async () => {
  const h = harness(); const opened: any[] = [];
  const stop = h.manager.subscribe((value: any) => opened.push(value)); stop(); await h.settle();
  assert.equal(opened.length, 0);
});

test("cambiar de cuenta durante el registro elimina la asociación anterior antes de guardar", async () => {
  const h = harness(); let release!: () => void;
  h.holdRegistration(new Promise<void>(resolve => { release = resolve; }));
  const registering = h.manager.register(); await h.settle();
  assert.equal(h.calls.devices.length, 1);
  h.setSession("next-owner"); release(); assert.equal(await registering, null);
  assert.equal(h.calls.removed.length, 1); assert.equal(h.stored.size, 0);
  await h.manager.register(); assert.equal(h.calls.devices.length, 2);
  assert.equal(h.calls.devices[1].access, "access-next-owner");
});
