import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { contentTheme } from "../design-system/classic";
import { contentColors, Card, Icon, type IconName  } from "./ui";

export function GarmentSurface({
  icon,
  children,
  controls,
}: {
  icon: IconName;
  children: ReactNode;
  controls: ReactNode;
}) {
  return (
    <Card style={garmentStyles.garment}>
      <View style={garmentStyles.garmentTop}>
        <View style={garmentStyles.icon}>
          <Icon name={icon} size={22} color={contentColors.primary} />
        </View>
        <View style={garmentStyles.info}>{children}</View>
      </View>
      <View style={garmentStyles.controls}>{controls}</View>
    </Card>
  );
}

const tones: Record<string, { color: string; icon: IconName }> = {
  "ext-1": { color: contentColors.primary, icon: "layers-outline" },
  "ext-2": { color: contentColors.aqua, icon: "flower-outline" },
  "ext-3": { color: "#7C3AED", icon: "bag-outline" },
  "ext-4": { color: contentColors.success, icon: "shield-checkmark-outline" },
};
export const extraTone = (id: string, name = "") => {
  if (tones[id]) return tones[id];
  const label = `${id} ${name}`.toLowerCase();
  if (label.includes("perfum") || label.includes("fragancia"))
    return tones["ext-2"];
  if (label.includes("empaque") || label.includes("protector"))
    return tones["ext-3"];
  if (label.includes("hipoalerg") || label.includes("suavizante"))
    return tones["ext-4"];
  if (label.includes("desmanch"))
    return { color: contentColors.primary, icon: "sparkles-outline" as IconName };
  return tones["ext-1"];
};

/** Visual content for the existing Check control; selection stays in NewOrderScreen. */
export function ExtraContent({
  id,
  name,
  description,
  price,
  checked,
}: {
  id: string;
  name: string;
  description: string;
  price: string;
  checked: boolean;
}) {
  const tone = extraTone(id, name);
  return (
    <>
      <View
        style={[
          garmentStyles.icon,
          {
            backgroundColor: checked ? tone.color : tone.color + "18",
          },
        ]}
      >
        <Icon
          name={tone.icon}
          size={20}
          color={checked ? contentColors.onPrimary : tone.color}
        />
      </View>
      <View style={garmentStyles.info}>
        <Text style={garmentStyles.extraName}>{name}</Text>
        <Text style={garmentStyles.description}>{description}</Text>
      </View>
      <View style={garmentStyles.extraRight}>
        <Text style={[garmentStyles.extraPrice, { color: tone.color }]}>
          {price}
        </Text>
        <View
          style={[
            garmentStyles.checkbox,
            checked && { backgroundColor: tone.color, borderColor: tone.color },
          ]}
        >
          {checked && <Icon name="checkmark" size={14} color={contentColors.onPrimary} />}
        </View>
      </View>
    </>
  );
}

export const garmentStyles = StyleSheet.create({
  card: {
    backgroundColor: contentColors.surface,
    borderWidth: 1,
    borderColor: contentColors.border,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    ...contentTheme.shadow.subtle,
  },
  catalog: {
    backgroundColor: "transparent",
    borderWidth: 0,
    padding: 0,
    gap: 12,
    shadowOpacity: 0,
    elevation: 0,
  },
  sectionTitle: {
    fontFamily: contentTheme.fonts.display,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    color: contentColors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  garment: {
    backgroundColor: contentColors.surface,
    borderWidth: 1,
    borderColor: contentColors.border,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    ...contentTheme.shadow.subtle,
  },
  garmentTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: contentColors.infoSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: contentTheme.fonts.body, fontSize: 15, lineHeight: 21, fontWeight: "700", color: contentColors.text },
  description: { fontFamily: contentTheme.fonts.body, fontSize: 12.5, lineHeight: 18, color: contentColors.muted },
  service: {
    fontFamily: contentTheme.fonts.body,
    fontSize: 11.5,
    lineHeight: 17,
    color: contentColors.primary,
    fontWeight: "700",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: contentColors.divider,
    paddingTop: 10,
  },
  quantityButton: {
    borderWidth: 1.5,
    borderColor: contentColors.primary,
    borderRadius: 24,
    backgroundColor: contentColors.surface,
  },
  quantity: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    color: contentColors.text,
    minWidth: 36,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  choice: {
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 14,
    backgroundColor: contentColors.surface,
    padding: 13,
  },
  selectedChoice: { borderColor: contentColors.vividBlue, backgroundColor: contentColors.infoSoft },
  choiceText: { fontFamily: contentTheme.fonts.body, fontSize: 13.5, lineHeight: 19, fontWeight: "700" },
  input: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: contentColors.surfaceLow,
    fontFamily: contentTheme.fonts.mono,
    fontSize: 16,
    fontVariant: ["tabular-nums"],
  },
  label: { fontFamily: contentTheme.fonts.body, fontSize: 13, lineHeight: 19, fontWeight: "700", color: contentColors.text },
  extra: {
    flexWrap: "nowrap",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 16,
    padding: 14,
    backgroundColor: contentColors.surface,
    ...contentTheme.shadow.subtle,
  },
  selectedExtra: {
    backgroundColor: "#F4F9FF",
    borderWidth: 2,
  },
  extraName: {
    fontFamily: contentTheme.fonts.body,
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: "700",
    color: contentColors.text,
  },
  extraRight: { alignItems: "flex-end", gap: 6 },
  extraPrice: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: contentColors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  next: { backgroundColor: contentColors.primary, borderRadius: 14, minHeight: 52 },
});
