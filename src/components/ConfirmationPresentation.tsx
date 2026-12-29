import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { contentTheme } from "../design-system/classic";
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
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: contentColors.border,
    ...contentTheme.shadow.subtle,
  },
  title: {
    fontFamily: contentTheme.fonts.display,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
    color: contentColors.text,
  },
  agendaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: contentColors.divider,
  },
  agendaIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: contentColors.infoSoft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  agendaContent: { flex: 1, minWidth: 0, gap: 3 },
  address: {
    fontFamily: contentTheme.fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "700",
    color: contentColors.text,
  },
  caption: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 12,
    lineHeight: 17,
    color: contentColors.muted,
    fontVariant: ["tabular-nums"],
  },
  notice: {
    backgroundColor: contentColors.surfaceLow,
    borderRadius: 12,
    padding: 12,
    fontSize: 12,
    lineHeight: 18,
    color: contentColors.muted,
    borderWidth: 1,
    borderColor: contentColors.border,
  },
  promoRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  promoField: { flex: 1, minWidth: 0 },
  label: { fontFamily: contentTheme.fonts.body, fontSize: 12, lineHeight: 18, fontWeight: "700", color: contentColors.text },
  input: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: contentTheme.fonts.mono,
    fontSize: 14,
    backgroundColor: contentColors.surfaceLow,
  },
  apply: {
    backgroundColor: contentColors.primary,
    borderRadius: 12,
    width: 128,
    minHeight: 46,
    paddingHorizontal: 10,
  },
  applyText: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
  promoApplied: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    backgroundColor: contentTheme.accent.limeSoft,
    borderWidth: 1,
    borderColor: contentTheme.accent.limeBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  promoText: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: contentTheme.accent.limeInk,
  },
  priceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  priceLabel: { fontFamily: contentTheme.fonts.body, fontSize: 14, lineHeight: 20, color: contentColors.muted, flexShrink: 1 },
  priceValue: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: contentColors.text,
    fontVariant: ["tabular-nums"],
  },
  discount: { color: contentTheme.accent.limeInk },
  totalRow: {
    borderTopWidth: 1.5,
    borderTopColor: contentColors.border,
    marginTop: 6,
    paddingTop: 12,
  },
  totalLabel: {
    fontFamily: contentTheme.fonts.display,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    color: contentColors.text,
  },
  totalAmount: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    color: contentColors.primary,
    fontVariant: ["tabular-nums"],
  },
  paymentChoice: {
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 14,
    padding: 13,
    backgroundColor: contentColors.surface,
  },
  paymentSelected: { borderColor: contentColors.vividBlue, backgroundColor: contentColors.infoSoft },
  paymentText: { fontFamily: contentTheme.fonts.body, fontSize: 13.5, lineHeight: 19, fontWeight: "600" },
  confirm: { backgroundColor: contentColors.primary, borderRadius: 14, minHeight: 52 },
});
