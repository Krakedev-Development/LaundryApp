import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { tactile } from "../design-system/interaction";
import { contentColors, Body, Icon, Title, type IconName  } from "./ui";
import { ListItem } from "./presentation";

/** Pickup/delivery surfaces from 4fa1bd3, retaining the current place/time panels. */
export function FulfillmentRow({
  appearance,
  selected,
  title,
  subtitle,
  icon,
  onPress,
}: {
  appearance: "default" | "request";
  selected: boolean;
  title: string;
  subtitle: string;
  icon: IconName;
  onPress(): void;
}) {
  if (appearance === "default")
    return (
      <ListItem
        title={title}
        subtitle={subtitle}
        icon={icon}
        onPress={onPress}
      />
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        tactile("selection");
        onPress();
      }}
      style={({ pressed }) => [
        requestStyles.row,
        selected && requestStyles.selectedRow,
        {
          opacity: pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <View
        style={[requestStyles.icon, selected && requestStyles.selectedIcon]}
      >
        <Icon name={icon} size={18} color={selected ? contentColors.onPrimary : contentColors.muted} />
      </View>
      <View style={requestStyles.info}>
        <Title style={requestStyles.rowTitle}>{title}</Title>
        <Body
          style={[
            requestStyles.rowText,
            selected && requestStyles.selectedText,
          ]}
        >
          {subtitle}
        </Body>
      </View>
      <Icon
        name={selected ? "checkmark-circle" : "chevron-forward"}
        size={18}
        color={selected ? contentColors.primary : contentColors.disabled}
      />
    </Pressable>
  );
}

export function FulfillmentHint({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  return active ? (
    <View style={requestStyles.hint}>
      <Icon name="car-outline" size={20} color={contentColors.primary} />
      <View style={requestStyles.info}>{children}</View>
    </View>
  ) : (
    <>{children}</>
  );
}

export const requestStyles = StyleSheet.create({
  card: {
    padding: 0,
    gap: 16,
    backgroundColor: contentColors.surface,
    shadowOpacity: 0,
    elevation: 0,
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
    color: contentColors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  hint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: contentColors.infoSoft,
    borderWidth: 1,
    borderColor: contentColors.infoSoft,
    borderRadius: 12,
    padding: 14,
  },
  hintText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: contentColors.primary,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 14,
    padding: 13,
    minHeight: 64,
    backgroundColor: contentColors.surface,
  },
  selectedRow: { backgroundColor: contentColors.infoSoft, borderColor: contentColors.aqua },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: contentColors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedIcon: { backgroundColor: contentColors.primary },
  info: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "700",
    color: contentColors.text,
  },
  rowText: { fontSize: 12, lineHeight: 17, color: contentColors.muted },
  selectedText: { color: contentColors.primary, fontWeight: "600" },
  choice: {
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 12,
    backgroundColor: contentColors.background,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 48,
  },
  selectedChoice: {
    borderColor: contentColors.focus,
    backgroundColor: contentColors.infoSoft,
  },
  choiceText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  date: { borderRadius: 24, backgroundColor: contentColors.surface },
  noteCard: {
    padding: 0,
    borderWidth: 1,
    borderColor: contentColors.border,
    borderRadius: 14,
    backgroundColor: contentColors.surface,
    shadowOpacity: 0,
    elevation: 0,
  },
  next: { backgroundColor: contentColors.primary, borderRadius: 12, padding: 16 },
});
