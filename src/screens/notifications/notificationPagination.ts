import type { NotificationItem } from "../../domain/models";

export const NOTIFICATION_PAGE_SIZE = 10;
export function mergeNotificationPage(previous: NotificationItem[], incoming: NotificationItem[]) {
  const byId = new Map(previous.map(item => [item.id, item]));
  incoming.forEach(item => byId.set(item.id, item));
  return [...byId.values()];
}
