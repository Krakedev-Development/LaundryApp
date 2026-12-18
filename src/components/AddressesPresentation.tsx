import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { contentColors, Card, Icon  } from "./ui";

/** Saved-address surfaces from 4fa1bd3, adapted to the current options sheet. */
export function AddressSurface({
  title,
  isPrimary,
  children,
  action,
}: {
  title: string;
  isPrimary: boolean;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <Card style={[addressStyles.card, isPrimary && addressStyles.primaryCard]}>
      <View
        style={[addressStyles.icon, isPrimary && addressStyles.primaryIcon]}
      >
        <Icon
          name={
            title.trim().toLocaleLowerCase() === "casa"
              ? "home-outline"
              : "business-outline"
          }
          size={20}
          color={isPrimary ? contentColors.onPrimary : contentColors.focus}
        />
      </View>
      <View style={addressStyles.info}>{children}</View>
      {action}
    </Card>
  );
}

export const addressStyles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: contentColors.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1.5,
    borderColor: contentColors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryCard: { borderColor: contentColors.focus },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: contentColors.infoSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryIcon: { backgroundColor: contentColors.focus },
  info: { flex: 1, minWidth: 0, gap: 3 },
  heading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
    color: contentColors.text,
    flexShrink: 1,
  },
  primaryBadge: {
    backgroundColor: contentColors.infoSoft,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontSize: 10,
    lineHeight: 16,
    color: contentColors.focus,
    fontWeight: "700",
    overflow: "hidden",
  },
  address: { fontSize: 12, lineHeight: 17, color: contentColors.muted },
  reference: { fontSize: 12, lineHeight: 17, color: contentColors.muted },
  add: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: contentColors.focus,
    borderStyle: "dashed",
    borderRadius: 12,
    padding: 14,
  },
  addText: {
    color: contentColors.focus,
    fontWeight: "600",
    fontSize: 15,
    lineHeight: 21,
  },
  form: {
    backgroundColor: contentColors.surface,
    borderWidth: 1,
    borderColor: contentColors.border,
    borderRadius: 12,
    padding: 16,
    gap: 16,
    elevation: 0,
    shadowOpacity: 0,
  },
  formTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    color: contentColors.text,
  },
  label: { fontSize: 13, lineHeight: 19, fontWeight: "600", color: contentColors.text },
  input: { borderRadius: 10, fontSize: 15, color: contentColors.text },
  save: { backgroundColor: contentColors.focus, borderRadius: 12, padding: 14 },
  saveText: { fontSize: 15, lineHeight: 21, fontWeight: "700" },
});
