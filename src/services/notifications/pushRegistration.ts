import { createNativeNotifications } from "./nativeNotificationRuntime";
export type { PushNotificationData } from "./nativeNotificationPolicy";

export const PUSH_TOKEN_STORAGE_KEY = "laundry.client.expoPushToken";
const nativeNotifications = createNativeNotifications("CLIENT", PUSH_TOKEN_STORAGE_KEY);
export const registerForPushNotificationsAsync = nativeNotifications.register;
export const unregisterPushNotificationsAsync = nativeNotifications.unregister;
export const subscribeNotificationResponses = nativeNotifications.subscribe;
export const getNativeNotificationStatus = nativeNotifications.getStatus;
export const presentRealtimeNotification = (value: unknown) => nativeNotifications.presentRealtime(value).catch(() => {});
