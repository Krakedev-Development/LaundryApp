import { useRef, useState } from "react";
import { ActivityIndicator, FlatList, Platform, View } from "react-native";
import { SegmentedControl } from "../../components/presentation";
import { Page } from "../../components/Page";
import { Body, Button, contentColors } from "../../components/ui";
import { NotificationCard, NotificationsEmptyState, notificationStyles } from "../../components/NotificationsPresentation";
import { currentCustomer } from "../../domain/repository";
import type { NotificationItem } from "../../domain/models";
import { useApp } from "../../store/AppProvider";
import { useLaundryNavigation } from "../../navigation/useLaundryNavigation";
import { markNotificationRead } from "../../services/notifications/notificationsService";
import { useNotificationPages } from "./useNotificationPages";
import { useNotificationPullGesture } from "./useNotificationPullGesture";

export function NotificationsScreen() {
  const navigation = useLaundryNavigation();
  const { state, execute } = useApp();
  const customer = currentCustomer(state);
  const [filter, setFilter] = useState("Todas");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const feed = useNotificationPages(customer.id, filter === "Sin leer");
  const list = useRef<FlatList<NotificationItem>>(null);
  const refreshingRef = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    if (refreshingRef.current || feed.loading || busy) return;
    refreshingRef.current = true; setRefreshing(true); setActionError("");
    try { await feed.load(); }
    finally { refreshingRef.current = false; setRefreshing(false); }
  };
  const pullProgress = useNotificationPullGesture(list, refresh, feed.loading || busy || refreshing);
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
  return <Page
    scroll={false}
    headerTitle="Notificaciones"
    headerOverline={feed.unread > 0 ? `${feed.unread} sin leer` : "Todas al día"}
  >
    <SegmentedControl value={filter} onChange={value => { setFilter(value); setActionError(""); }} options={[
      { value: "Todas", label: `Todas (${feed.allTotal})` },
      { value: "Sin leer", label: `Sin leer (${feed.unread})` },
    ]} />
    <Body muted>Las notificaciones leídas de más de 30 días se eliminan automáticamente. Las no leídas se conservan.</Body>
    {feed.newAvailable ? <Body>Hay nuevas notificaciones. Desliza hacia abajo desde el inicio de la lista para verlas.</Body> : null}
    {actionError || feed.error ? <View accessibilityRole="alert"><Body style={{ color: contentColors.danger }}>{actionError || feed.error}</Body></View> : null}
    {Platform.OS === "web" && (pullProgress > 0 || refreshing) ? <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 40 }}>
      {refreshing ? <ActivityIndicator color={contentColors.primary} /> : null}
      <Body muted>{refreshing ? "Actualizando notificaciones…" : pullProgress >= 1 ? "Suelta para actualizar" : "Desliza para actualizar"}</Body>
    </View> : null}
    <FlatList ref={list} testID="notification-list" data={feed.rows} keyExtractor={item => item.id} ItemSeparatorComponent={() => <View style={notificationStyles.separator} />}
      refreshing={refreshing}
      onRefresh={() => void refresh()}
      alwaysBounceVertical
      style={{ flex: 1 }}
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
      contentContainerStyle={[notificationStyles.list, { flexGrow: 1 }]}
    />
  </Page>;
}
