import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { AppState, Platform } from "react-native";
import { getStoredAuthSession } from "../auth/authService";
import { notificationsService } from "./notificationsService";
import { createNotificationHistory, notificationChannel, notificationData, type NativeAppType, type PushNotificationData } from "./nativeNotificationPolicy";

type NotificationsModule = typeof import("expo-notifications");
export interface NativeNotificationStatus {
  permission: "unknown" | "granted" | "denied" | "unsupported";
  remote: "idle" | "registered" | "unconfigured" | "unavailable" | "failed";
  reason?: "expo_go" | "missing_project_id" | "registration_failed" | "native_module_unavailable";
}

export function createNativeNotifications(app: NativeAppType, storageKey: string) {
  let modulePromise: Promise<NotificationsModule | null> | null = null;
  let registration: { owner: string; promise: Promise<string | null> } | null = null;
  let registered: { owner: string; token: string; at: number } | null = null;
  let status: NativeNotificationStatus = { permission: "unknown", remote: "idle" };
  const history = createNotificationHistory();
  const responses = createNotificationHistory();
  const warned = new Set<string>();
  const warn = (reason: NonNullable<NativeNotificationStatus["reason"]>) => {
    status = { ...status, reason };
    if (typeof __DEV__ !== "undefined" && __DEV__ && !warned.has(reason)) {
      warned.add(reason);
      console.warn(`[Laundry ${app}] Notificaciones nativas: ${reason}. Consulta docs/native-notifications.md.`);
    }
  };

  const ensureModule = (): Promise<NotificationsModule | null> => {
    if (Platform.OS === "web") {
      status = { permission: "unsupported", remote: "unavailable" };
      return Promise.resolve(null);
    }
    modulePromise ??= (async () => {
      try {
        const Notifications = await import("expo-notifications");
        Notifications.setNotificationHandler({
          handleNotification: async notification => {
            const data = notificationData(notification.request.content.data);
            const show = data.nativeSource === "socket" || history.claim(data.notificationId);
            return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: show };
          },
        });
        if (Platform.OS === "android") {
          const channels = [
            ["orders", "Pedidos"], ["chat", "Mensajes"], ["system", "Avisos de Laundry"],
            ...(app === "DRIVER" ? [["assignments", "Asignaciones"]] : [["promotions", "Promociones"]]),
          ];
          for (const [id, name] of channels) {
            // Keep the user's existing channel preferences, including sound and visibility.
            if (await Notifications.getNotificationChannelAsync(id)) continue;
            await Notifications.setNotificationChannelAsync(id, {
              name, importance: id === "assignments" ? Notifications.AndroidImportance.MAX : Notifications.AndroidImportance.HIGH,
              sound: "default", enableVibrate: true, vibrationPattern: [0, 250, 250, 250],
              showBadge: true, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
            });
          }
        }
        if (Constants.executionEnvironment !== "storeClient") {
          Notifications.addPushTokenListener(() => {
            registered = null;
            if (registration) void registration.promise.then(() => { registered = null; return register(); });
            else void register();
          });
        }
        return Notifications;
      } catch {
        status = { permission: "unknown", remote: "unavailable" };
        warn("native_module_unavailable"); modulePromise = null;
        return null;
      }
    })();
    return modulePromise;
  };

  const performRegistration = async (session: Awaited<ReturnType<typeof getStoredAuthSession>>): Promise<string | null> => {
    const owner = session.user!.id;
    const Notifications = await ensureModule();
    if (!Notifications) return null;
    try {
      let permissions = await Notifications.getPermissionsAsync();
      if (!permissions.granted && permissions.canAskAgain) {
        permissions = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
      }
      if (!permissions.granted) {
        registered = null; status = { permission: "denied", remote: "idle" }; return null;
      }
      status = { ...status, permission: "granted" };
      if (Constants.executionEnvironment === "storeClient") {
        status = { permission: "granted", remote: "unavailable" }; warn("expo_go"); return null;
      }
      const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || Constants.easConfig?.projectId ||
        (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
      if (!projectId) {
        status = { permission: "granted", remote: "unconfigured" }; warn("missing_project_id"); return null;
      }
      const stored = await AsyncStorage.getItem(storageKey);
      if (registered?.owner === owner && registered.token === stored && Date.now() - registered.at < 30 * 60_000) return stored;
      const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
      const current = await getStoredAuthSession();
      if (!token || current.user?.id !== owner || !current.accessToken) return null;
      const Device = await import("expo-device");
      await notificationsService.registerDeviceToken({
        token, platform: Platform.OS === "ios" ? "IOS" : "ANDROID", appType: app, deviceName: Device.modelName ?? undefined,
      }, current.accessToken);
      if ((await getStoredAuthSession()).user?.id !== owner) {
        await notificationsService.unregisterDeviceToken(token, current.accessToken).catch(() => {}); return null;
      }
      await AsyncStorage.setItem(storageKey, token);
      registered = { owner, token, at: Date.now() };
      status = { permission: "granted", remote: "registered" };
      return token;
    } catch {
      registered = null; status = { ...status, remote: "failed" }; warn("registration_failed"); return null;
    }
  };

  async function register(): Promise<string | null> {
    if (Platform.OS === "web") return null;
    const session = await getStoredAuthSession();
    if (!session.accessToken || !session.user || session.user.role !== app) return null;
    if (registration) {
      if (registration.owner === session.user.id) return registration.promise;
      await registration.promise; return register();
    }
    const promise = performRegistration(session).finally(() => { if (registration?.promise === promise) registration = null; });
    registration = { owner: session.user.id, promise };
    return promise;
  }

  async function presentRealtime(value: unknown): Promise<void> {
    if (Platform.OS === "web" || AppState.currentState !== "active" || !value || typeof value !== "object") return;
    const raw = value as { id?: string; title?: string; body?: string; category?: string; orderId?: string; data?: unknown };
    if (!raw.id || typeof raw.title !== "string" || typeof raw.body !== "string") return;
    const session = await getStoredAuthSession();
    if (!session.accessToken || session.user?.role !== app || registered?.owner === session.user.id) return;
    const Notifications = await ensureModule();
    if (!Notifications || !(await Notifications.getPermissionsAsync()).granted || !history.claim(raw.id)) return;
    const data = notificationData({ ...notificationData(raw.data), notificationId: raw.id, category: raw.category, orderId: raw.orderId, nativeSource: "socket" });
    try {
      if (AppState.currentState !== "active" || (await getStoredAuthSession()).user?.id !== session.user.id) {
        history.forget(raw.id); return;
      }
      await Notifications.scheduleNotificationAsync({
        identifier: `laundry-${raw.id}`,
        content: { title: raw.title, body: raw.body, data: { ...data }, sound: "default" },
        trigger: Platform.OS === "android" ? { channelId: notificationChannel(app, data) } : null,
      });
    } catch { history.forget(raw.id); }
  }

  function subscribe(onOpen: (data: PushNotificationData) => void): () => void {
    let active = true;
    let subscription: { remove(): void } | undefined;
    void ensureModule().then(async Notifications => {
      if (!active || !Notifications) return;
      const open = (response: import("expo-notifications").NotificationResponse) => {
        if (!active) return;
        const key = `${response.notification.request.identifier}:${response.actionIdentifier}`;
        if (!responses.claim(key)) return;
        const data = notificationData(response.notification.request.content.data);
        onOpen(data);
        void Notifications.clearLastNotificationResponseAsync().catch(() => {});
      };
      subscription = Notifications.addNotificationResponseReceivedListener(open);
      const initial = await Notifications.getLastNotificationResponseAsync().catch(() => null);
      if (active && initial) open(initial);
    }).catch(() => warn("native_module_unavailable"));
    return () => { active = false; subscription?.remove(); };
  }

  async function unregister(accessToken?: string | null) {
    registered = null;
    if (Platform.OS === "web") return;
    const token = await AsyncStorage.getItem(storageKey).catch(() => null);
    if (token) await notificationsService.unregisterDeviceToken(token, accessToken).catch(() => {});
    await AsyncStorage.removeItem(storageKey).catch(() => {});
  }
  return { register, presentRealtime, subscribe, unregister, getStatus: () => ({ ...status }) };
}
