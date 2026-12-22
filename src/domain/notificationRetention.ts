import type { NotificationItem } from "./models";

export function retainNotification(item: NotificationItem, now = Date.now()) {
  if (!item.isRead || !item.createdAt) return true;
  const created = Date.parse(item.createdAt);
  return !Number.isFinite(created) || created >= now - 30 * 86400000;
}
