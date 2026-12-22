import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeNotificationPage } from "../src/screens/notifications/notificationPagination";
import { initializeSeededState } from "./fixtures/seedState";
import { transact } from "../src/domain/repository";
import type { NotificationItem } from "../src/domain/models";

test("reintentar la página no duplica avisos y conserva cambios de lectura", () => {
  const item = { id: "one", isRead: false } as NotificationItem;
  const rows = mergeNotificationPage([item], [{ ...item, isRead: true }, { ...item, id: "two" }]);
  assert.deepEqual(rows.map(n => n.id), ["one", "two"]);
  assert.equal(rows[0].isRead, true);
});
test("la caché conserva las no leídas antiguas, las recientes y las de otras cuentas", () => {
  const state = initializeSeededState();
  const customerId = state.customers[0].id;
  state.session = { id: customerId, role: "CLIENT" };
  const old = new Date(Date.now() - 31 * 86400000).toISOString();
  const item = { id: "old-read", customerId, isRead: true, createdAt: old } as NotificationItem;
  state.notifications = [item, { ...item, id: "old-unread", isRead: false }, { ...item, id: "recent", createdAt: new Date().toISOString() }, { ...item, id: "foreign", customerId: "other" }];
  const next = transact(state, repo => repo.pruneReadNotifications()).state;
  assert.deepEqual(next.notifications.map(n => n.id), ["old-unread", "recent", "foreign"]);
});
