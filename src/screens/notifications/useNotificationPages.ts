import { useCallback, useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useApp } from "../../store/AppProvider";
import type { NotificationItem } from "../../domain/models";
import { retainNotification } from "../../domain/notificationRetention";
import { listNotifications, mapServerNotificationToItem } from "../../services/notifications/notificationsService";
import { mergeNotificationPage, NOTIFICATION_PAGE_SIZE } from "./notificationPagination";

export function useNotificationPages(customerId: string, unreadOnly: boolean) {
  const { state, execute } = useApp();
  const focused = useIsFocused();
  const [rows, setRows] = useState<NotificationItem[]>(() => state.notifications
    .filter(n => n.customerId === customerId && retainNotification(n))
    .sort((a, b) => (Date.parse(b.createdAt ?? "") || 0) - (Date.parse(a.createdAt ?? "") || 0))
    .slice(0, NOTIFICATION_PAGE_SIZE));
  const [total, setTotal] = useState(0);
  const [allTotal, setAllTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [newAvailable, setNewAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const executeRef = useRef(execute);
  executeRef.current = execute;
  const generation = useRef(0);
  const busy = useRef(false);
  const page = useRef(0);
  const previousTotal = useRef(0);
  const cursor = useRef<{ before: string; beforeId: string } | null>(null);
  const load = useCallback(async (append = false) => {
    if (append && busy.current) return;
    const version = ++generation.current;
    busy.current = true; setLoading(true); setError(undefined);
    if (!append) { page.current = 0; cursor.current = null; setHasMore(false); }
    const nextPage = append ? page.current + 1 : 1;
    try {
      const result = await listNotifications({ pageSize: NOTIFICATION_PAGE_SIZE, page: nextPage,
        unread: unreadOnly, ...(append && cursor.current ? cursor.current : {}) });
      if (generation.current !== version) return;
      if (!Array.isArray(result.data)) throw Error("Notificaciones no disponibles");
      const incoming = result.data.map(row => ({ ...mapServerNotificationToItem(row, customerId), customerId }));
      if (append && result.total > previousTotal.current) setNewAvailable(true);
      if (!append) setNewAvailable(false);
      previousTotal.current = result.total;
      setRows(old => mergeNotificationPage(append ? old : [], incoming));
      setTotal(result.total); setUnread(result.unread);
      if (result.totalAll !== undefined || !unreadOnly) setAllTotal(result.totalAll ?? result.total);
      setHasMore(result.hasMore ?? nextPage * NOTIFICATION_PAGE_SIZE < result.total);
      page.current = nextPage; cursor.current = result.nextCursor ?? null;
      executeRef.current(repo => {
        repo.pruneReadNotifications();
        incoming.forEach(item => repo.upsertNotificationFromApi(item));
      });
    } catch {
      if (generation.current === version) setError(append ? "No pudimos cargar más notificaciones. Vuelve a intentarlo." : "No pudimos actualizar las notificaciones. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      if (generation.current === version) { busy.current = false; setLoading(false); }
    }
  }, [customerId, unreadOnly]);
  useEffect(() => {
    if (focused) void load();
    return () => { generation.current++; busy.current = false; };
  }, [focused, load]);
  const readLocally = (id: string) => {
    const wasUnread = rows.some(n => n.id === id && !n.isRead);
    setRows(old => old.map(n => n.id === id ? { ...n, isRead: true } : n));
    if (wasUnread) {
      setUnread(value => Math.max(0, value - 1));
      if (unreadOnly) { setTotal(value => Math.max(0, value - 1)); previousTotal.current = Math.max(0, previousTotal.current - 1); }
    }
  };
  const markAllLocally = () => {
    setRows(old => old.map(item => ({ ...item, isRead: true })));
    setUnread(0); if (unreadOnly) { setTotal(0); previousTotal.current = 0; }
  };
  return { rows: rows.filter(n => n.customerId === customerId && (!unreadOnly || !n.isRead)), total, allTotal, unread, hasMore, newAvailable, loading, error, load, readLocally, markAllLocally };
}
