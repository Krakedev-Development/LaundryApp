import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { contentColors, Icon, type IconName  } from "./ui";

/** Confirmation surfaces from 4fa1bd3; agenda, prices and submission stay current. */
export function ConfirmationGroup({
  icon,
  children,
}: {
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <View style={confirmationStyles.agendaRow}>
      <View style={confirmationStyles.agendaIconWrap}>
        <Icon name={icon} size={15} color={contentColors.primary} />
      </View>
      <View style={confirmationStyles.agendaContent}>{children}</View>
    </View>
  );
}

export const confirmationStyles = StyleSheet.create({
  card: {
    backgroundColor: contentColors.surface,
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: contentColors.border,
    shadowColor: contentColors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  title: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: contentColors.text,
  },
  agendaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: contentColors.soft,
  },
  agendaIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: contentColors.infoSoft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  agendaContent: { flex: 1, minWidth: 0, gap: 3 },
  address: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "700",
    color: contentColors.text,
  },
  caption: {
    fontSize: 12,
    lineHeight: 18,
    color: contentColors.muted,
    fontVariant: ["tabular-nums"],
  },
  notice: {
    backgroundColor: contentColors.background,
    borderRadius: 10,
    padding: 12,
    fontSize: 12,
    lineHeight: 18,
    color: contentColors.muted,
    borderWidth: 1,
    borderColor: contentColors.border,
  },
  promoRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  promoField: { flex: 1, minWidth: 0 },
  label: { fontSize: 12, lineHeight: 18, fontWeight: "700", color: contentColors.text },
  input: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: contentColors.surface,
  },
  apply: {
    backgroundColor: contentColors.primary,
    borderRadius: 10,
    width: 124,
    paddingHorizontal: 10,
  },
  applyText: { fontSize: 13.5, lineHeight: 19, fontWeight: "700" },
  promoApplied: { flexDirection: "row", alignItems: "center", gap: 6 },
  promoText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "700",
    color: contentColors.success,
  },
  priceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  priceLabel: { fontSize: 14, lineHeight: 20, color: contentColors.muted, flexShrink: 1 },
  priceValue: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: contentColors.text,
    fontVariant: ["tabular-nums"],
  },
  discount: { color: contentColors.success },
  totalRow: {
    borderTopWidth: 1.5,
    borderTopColor: contentColors.border,
    marginTop: 6,
    paddingTop: 12,
  },
  totalLabel: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    color: contentColors.text,
  },
  totalAmount: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: "800",
    color: contentColors.primary,
    fontVariant: ["tabular-nums"],
  },
  paymentChoice: {
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: contentColors.surface,
  },
  paymentSelected: { borderColor: contentColors.focus, backgroundColor: contentColors.infoSoft },
  paymentText: { fontSize: 13.5, lineHeight: 19, fontWeight: "600" },
  confirm: { backgroundColor: contentColors.primary, borderRadius: 12, padding: 16 },
});
