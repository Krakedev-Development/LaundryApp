export type NativeAppType = "CLIENT" | "DRIVER";
export interface PushNotificationData {
  type?: string;
  orderId?: string;
  category?: string;
  notificationId?: string;
  promoCode?: string;
  nativeSource?: string;
}

export function notificationData(value: unknown): PushNotificationData {
  if (!value || typeof value !== "object") return {};
  const raw = value as Record<string, unknown>;
  const result: Record<string, string> = {};
  for (const key of ["type", "orderId", "category", "notificationId", "promoCode", "nativeSource"]) {
    if (typeof raw[key] === "string" && raw[key].trim()) result[key] = raw[key].trim();
  }
  if (!result.type && result.category) result.type = result.category;
  return result;
}

export function notificationChannel(app: NativeAppType, data: PushNotificationData): string {
  const kind = (data.type || data.category || "").toUpperCase();
  if (kind === "CHAT") return "chat";
  if (["PROMO", "PROMOTION", "PROMOCION"].includes(kind)) return "promotions";
  if (kind === "SYSTEM") return "system";
  return app === "DRIVER" ? "assignments" : "orders";
}

/** Bounded, short-lived history: socket fallback and remote delivery share the database ID. */
export function createNotificationHistory(now = Date.now) {
  const entries = new Map<string, number>();
  return {
    claim(id?: string): boolean {
      if (!id) return true;
      const current = now();
      for (const [key, expires] of entries) if (expires <= current) entries.delete(key);
      if (entries.has(id)) return false;
      if (entries.size >= 256) entries.delete(entries.keys().next().value!);
      entries.set(id, current + 5 * 60_000);
      return true;
    },
    forget(id: string) { entries.delete(id); },
  };
}

/** Hold a cold-start tap until the navigator is ready, without replaying it on every render. */
export function createNotificationOpenQueue<T>(ready: () => boolean, open: (data: T) => void) {
  let pending: T | undefined;
  return {
    receive(data: T) {
      if (ready()) { pending = undefined; open(data); }
      else pending = data;
    },
    flush() {
      if (pending === undefined || !ready()) return;
      const next = pending; pending = undefined; open(next);
    },
    clear() { pending = undefined; },
  };
}
