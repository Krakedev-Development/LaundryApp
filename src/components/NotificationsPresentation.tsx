import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Icon, Title, type IconName } from "./ui";
import type { NotificationItem } from "../domain/models";
import { contentTheme as theme } from "../design-system/classic";

const notificationTones: Record<
  string,
  { icon: IconName; color: string; background: string }
> = {
  CHOFER: { icon: "car-outline", color: theme.colors.success, background: theme.colors.successSoft },
  PEDIDO: { icon: "receipt-outline", color: theme.colors.focus, background: theme.colors.infoSoft },
  ORDER_STATUS: {
    icon: "receipt-outline",
    color: theme.colors.focus,
    background: theme.colors.infoSoft,
  },
  CHAT: {
    icon: "chatbubble-ellipses-outline",
    color: theme.colors.aqua,
    background: theme.colors.infoSoft,
  },
  POINTS: { icon: "star-outline", color: theme.colors.warning, background: theme.colors.warningSoft },
  INCIDENT: {
    icon: "warning-outline",
    color: theme.colors.danger,
    background: theme.colors.dangerSoft,
  },
  KYC: {
    icon: "shield-checkmark-outline",
    color: theme.colors.success,
    background: theme.colors.successSoft,
  },
  WALLET: {
    icon: "wallet-outline",
    color: theme.colors.success,
    background: theme.colors.successSoft,
  },
  MEMBERSHIP: {
    icon: "ribbon-outline",
    color: "#7C3AED",
    background: "#EDE9FE",
  },
  PROMO: { icon: "pricetag-outline", color: theme.colors.warning, background: theme.colors.warningSoft },
  PROMOCION: {
    icon: "pricetag-outline",
    color: theme.colors.warning,
    background: theme.colors.warningSoft,
  },
};
const systemTone = {
  icon: "notifications-outline" as const,
  color: "#7C3AED",
  background: "#EDE9FE",
};

/** Presentation from 4fa1bd3; reading and routing remain in NotificationsScreen. */
export function NotificationCard({
  notification,
  children,
}: {
  notification: NotificationItem;
  children: ReactNode;
}) {
  const category =
    typeof notification.category === "string"
      ? notification.category.toUpperCase()
      : "";
  const tone = notificationTones[category] ?? systemTone;
  return (
    <Card
      style={[
        notificationStyles.card,
        !notification.isRead && notificationStyles.unreadCard,
      ]}
    >
      <View style={notificationStyles.iconContainer}>
        <View
          style={[
            notificationStyles.icon,
            { backgroundColor: tone.background },
          ]}
        >
          <Icon name={tone.icon} color={tone.color} size={20} />
        </View>
      </View>
      <View style={notificationStyles.content}>
        <View style={notificationStyles.titleRow}>
          <Title
            style={[
              notificationStyles.title,
              !notification.isRead && notificationStyles.unreadTitle,
            ]}
          >
            {notification.title}
          </Title>
          {!notification.isRead && (
            <View style={notificationStyles.unreadIndicator}>
              <View style={notificationStyles.unreadDot} />
              <Text style={notificationStyles.unreadLabel}>Sin leer</Text>
            </View>
          )}
        </View>
        <Body style={notificationStyles.body}>{notification.body}</Body>
        <Body muted style={notificationStyles.time}>
          {notification.timeAgo}
        </Body>
        {children}
      </View>
    </Card>
  );
}

export function NotificationsEmptyState({ text }: { text: string }) {
  return (
    <View style={notificationStyles.empty}>
      <Icon
        name="notifications-off-outline"
        size={48}
        color={theme.colors.border}
      />
      <Title style={notificationStyles.emptyTitle}>Sin notificaciones</Title>
      <Body muted style={notificationStyles.emptyText}>
        {text}
      </Body>
    </View>
  );
}

export const notificationStyles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
    ...theme.shadow.subtle,
  },
  unreadCard: {
    backgroundColor: "#F4F9FF",
    borderColor: theme.colors.vividBlue,
    borderWidth: 1.5,
  },
  iconContainer: { flexShrink: 0 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flex: 1, gap: 4 },
  titleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  title: {
    flex: 1,
    minWidth: 90,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    color: theme.colors.text,
  },
  unreadTitle: { color: "#0A1F44", fontWeight: "700" },
  unreadIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: theme.colors.infoSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.vividBlue,
  },
  unreadLabel: {
    fontFamily: theme.fonts.body,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  body: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 18, color: theme.colors.muted },
  time: { fontFamily: theme.fonts.mono, fontSize: 11, lineHeight: 15, color: theme.colors.muted },
  action: {
    alignSelf: "flex-start",
    borderRadius: 999,
    minHeight: 40,
    paddingVertical: 6,
    paddingHorizontal: 0,
    flexDirection: "row-reverse",
  },
  actionText: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 18, fontWeight: "700" },
  separator: { height: 10 },
  list: { paddingBottom: 32 },
  empty: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 16,
    gap: 12,
  },
  emptyTitle: {
    fontFamily: theme.fonts.display,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
    color: theme.colors.muted,
    textAlign: "center",
  },
  emptyText: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 19, textAlign: "center" },
});
