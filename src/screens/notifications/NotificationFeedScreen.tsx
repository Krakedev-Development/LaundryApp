import { useState } from "react";
import { FlatList, View } from "react-native";
import { SegmentedControl } from "../../components/presentation";
import { Page } from "../../components/Page";
import { Body, Button, contentColors } from "../../components/ui";
import { NotificationCard, NotificationsEmptyState, notificationStyles } from "../../components/NotificationsPresentation";
import { currentCustomer } from "../../domain/repository";
import type { NotificationItem } from "../../domain/models";
import { useApp } from "../../store/AppProvider";
import { useLaundryNavigation } from "../../navigation/useLaundryNavigation";
import { markAllNotificationsRead, markNotificationRead } from "../../services/notifications/notificationsService";
import { useNotificationPages } from "./useNotificationPages";

export function NotificationsScreen() {
  const navigation = useLaundryNavigation();
  const { state, execute } = useApp();
  const customer = currentCustomer(state);
  const [filter, setFilter] = useState("Todas");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const feed = useNotificationPages(customer.id, filter === "Sin leer");
  const read = async (item: NotificationItem) => {
    if (busy) return;
    setBusy(true); setActionError("");
    try {
      await markNotificationRead(item.id);
      execute(repo => repo.markNotificationRead(item.id));
      feed.readLocally(item.id);
      if (!item.relatedOrderId && item.createdAt && Date.parse(item.createdAt) < Date.now() - 30 * 86400000) await feed.load();
    } catch { setActionError("No pudimos marcar la notificación como leída. Inténtalo de nuevo."); }
    finally { setBusy(false); }
    if (item.relatedOrderId) navigation.navigate(item.category === "CHAT" ? "Chat" : "ClientOrderDetail", { orderId: item.relatedOrderId });
  };
  const readAll = async () => {
    if (busy) return;
    setBusy(true); setActionError("");
    try {
      await markAllNotificationsRead();
      execute(repo => state.notifications.filter(n => n.customerId === customer.id).forEach(n => repo.markNotificationRead(n.id)));
      feed.markAllLocally();
      await feed.load();
    } catch { setActionError("No pudimos marcar todas como leídas. Inténtalo de nuevo."); }
    finally { setBusy(false); }
  };
  return <Page
    scroll={false}
    headerTitle="Notificaciones"
    headerOverline={feed.unread > 0 ? `${feed.unread} sin leer` : "Todas al día"}
  >
    <SegmentedControl value={filter} onChange={value => { setFilter(value); setActionError(""); }} options={[
      { value: "Todas", label: `Todas (${feed.allTotal})` },
      { value: "Sin leer", label: `Sin leer (${feed.unread})` },
    ]} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center" }}>
      <Button label={feed.loading ? "Actualizando..." : "Actualizar"} secondary variant="ghost" icon="refresh-outline" disabled={feed.loading || busy} onPress={() => { setActionError(""); void feed.load(); }} />
      {feed.unread > 0 ? <Button label="Marcar todas leídas" secondary variant="ghost" icon="checkmark-done-outline" disabled={busy || feed.loading} onPress={() => void readAll()} /> : null}
    </View>
    <Body muted>Las notificaciones leídas de más de 30 días se eliminan automáticamente. Las no leídas se conservan.</Body>
    {feed.newAvailable ? <Body>Hay nuevas notificaciones. Pulsa Actualizar para verlas.</Body> : null}
    {actionError || feed.error ? <View accessibilityRole="alert"><Body style={{ color: contentColors.danger }}>{actionError || feed.error}</Body></View> : null}
    <FlatList data={feed.rows} keyExtractor={item => item.id} ItemSeparatorComponent={() => <View style={notificationStyles.separator} />}
      ListEmptyComponent={<NotificationsEmptyState text={feed.loading ? "Consultando notificaciones del servidor..." : "No tienes notificaciones en esta vista."} />}
      ListFooterComponent={<View style={{ gap: 12, paddingVertical: 16 }}>
        {feed.rows.length ? <Body muted>{`Mostrando ${feed.rows.length} de ${feed.total} notificaciones`}</Body> : null}
        {feed.hasMore ? <Button label={feed.loading ? "Cargando..." : "Cargar más"} secondary busy={feed.loading} disabled={feed.loading || busy} onPress={() => void feed.load(true)} /> : null}
      </View>}
      renderItem={({ item }) => <NotificationCard notification={item}><Button
        label={item.category === "CHAT" && item.relatedOrderId ? "Abrir chat del pedido" : item.relatedOrderId ? "Ver solicitud" : "Marcar como leída"}
        secondary variant="ghost" style={notificationStyles.action} textStyle={notificationStyles.actionText}
        icon={item.category === "CHAT" ? "chatbubble-outline" : item.relatedOrderId ? "chevron-forward" : "checkmark-outline"}
        disabled={busy || feed.loading} onPress={() => void read(item)}
      /></NotificationCard>}
      contentContainerStyle={notificationStyles.list}
    />
  </Page>;
}
