import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { contentTheme } from "../design-system/classic";
import { tactile } from "../design-system/interaction";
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
        <View style={garmentStyles.garmentIcon}>
          <Icon name={icon} size={20} color={contentColors.primary} />
        </View>
        <View style={garmentStyles.info}>{children}</View>
      <View style={garmentStyles.controls}>{controls}</View>
    </Card>
  );
}

export function PricingModelOption({ title, detail, label, icon, selected, disabled = false, onPress }: {
  title: string; detail: string; label: string; icon: IconName; selected: boolean; disabled?: boolean; onPress(): void;
}) {
  return <Pressable
    accessibilityRole="radio"
    accessibilityLabel={label}
    accessibilityState={{ checked: selected, disabled }}
    aria-checked={selected}
    disabled={disabled}
    onPress={() => { tactile("selection"); onPress(); }}
    style={({ pressed }) => [garmentStyles.modelOption, selected && garmentStyles.selectedChoice, disabled && { opacity: 0.55 }, pressed && { opacity: 0.8 }]}
  >
    <View style={garmentStyles.modelIcons}>
      <Icon name={icon} size={18} color={contentColors.primary} />
      <Icon name={selected ? "checkmark-circle" : "ellipse-outline"} size={15} color={selected ? contentColors.primary : contentColors.disabled} />
    </View>
    <Text style={garmentStyles.modelTitle}>{title}</Text>
    <Text style={[garmentStyles.modelDetail, selected && { color: contentColors.primary }]}>{detail}</Text>
  </Pressable>;
}

export function GarmentServiceSelector({ value, disabled, onPress }: { value: string; disabled: boolean; onPress(): void }) {
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel="Elegir servicio"
    accessibilityHint={value}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={() => { tactile("selection"); onPress(); }}
    style={({ pressed }) => [garmentStyles.serviceSelector, pressed && { opacity: 0.8 }]}
  >
    <Icon name="shirt-outline" size={20} color={contentColors.primary} />
    <Text style={garmentStyles.serviceValue}>{value || "Sin servicios disponibles"}</Text>
    <Icon name="chevron-down" size={18} color={contentColors.primary} />
  </Pressable>;
}

export function GarmentQuantityControls({ id, name, quantity, onDecrease, onIncrease }: {
  id: string; name: string; quantity: number; onDecrease(): void; onIncrease(): void;
}) {
  return <>
    <Pressable
      accessibilityRole="button" accessibilityLabel={`Quitar ${name}`}
      hitSlop={{ left: 6, right: 6 }}
      accessibilityState={{ disabled: quantity === 0 }} disabled={quantity === 0}
      onPress={() => { tactile("light"); onDecrease(); }}
      style={({ pressed }) => [garmentStyles.quantityTarget, pressed && { opacity: 0.7 }]}
    ><View style={[garmentStyles.quantityCircle, quantity === 0 && { opacity: 0.5 }]}>
      <Icon name="remove" size={17} color={quantity === 0 ? contentColors.disabled : contentColors.primary} />
    </View></Pressable>
    <Text testID={`garment_quantity_${id}`} accessibilityLabel={`Cantidad de ${name}: ${quantity}`} style={garmentStyles.quantity}>{quantity}</Text>
    <Pressable
      accessibilityRole="button" accessibilityLabel={`Agregar ${name}`}
      hitSlop={{ left: 6, right: 6 }}
      onPress={() => { tactile("light"); onIncrease(); }}
      style={({ pressed }) => [garmentStyles.quantityTarget, pressed && { opacity: 0.7 }]}
    ><View style={[garmentStyles.quantityCircle, garmentStyles.quantityAdd]}>
      <Icon name="add" size={17} color={contentColors.primary} />
    </View></Pressable>
  </>;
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
  stepTitle: { ...contentTheme.typography.section, fontSize: 16, lineHeight: 22, color: contentColors.text },
  modelOptions: { flexDirection: "row", gap: 8 },
  modelOption: {
    flex: 1, minWidth: 0, minHeight: 88, padding: 12, gap: 4,
    borderRadius: 16, borderWidth: 1, borderColor: contentColors.border, backgroundColor: contentColors.surface,
  },
  modelIcons: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 2 },
  modelTitle: { ...contentTheme.typography.body, fontWeight: "700", color: contentColors.text },
  modelDetail: { ...contentTheme.typography.caption, fontWeight: "400", color: contentColors.text },
  serviceSelector: {
    flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52,
    borderWidth: 1, borderColor: contentColors.border, borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 10, backgroundColor: contentColors.surface,
  },
  serviceValue: { ...contentTheme.typography.body, color: contentColors.primary, fontWeight: "600", flex: 1, minWidth: 0 },
  catalogHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  serviceBadge: {
    ...contentTheme.typography.caption, fontSize: 11, lineHeight: 16,
    color: contentColors.primary, backgroundColor: contentColors.infoSoft,
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, flexShrink: 1,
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
    padding: 12,
    gap: 8,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 82,
    ...contentTheme.shadow.subtle,
  },
  garmentIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: contentColors.infoSoft, alignItems: "center", justifyContent: "center" },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: contentColors.infoSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: contentTheme.fonts.body, fontSize: 14, lineHeight: 20, fontWeight: "700", color: contentColors.text },
  description: { fontFamily: contentTheme.fonts.body, fontSize: 12, lineHeight: 18, color: contentColors.muted },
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
    gap: 4,
    flexShrink: 0,
  },
  quantityTarget: { minWidth: 32, minHeight: 44, alignItems: "center", justifyContent: "center" },
  quantityCircle: { width: 30, height: 30, borderWidth: 1, borderColor: contentColors.border, borderRadius: 999, backgroundColor: contentColors.surface, alignItems: "center", justifyContent: "center" },
  quantityAdd: { borderColor: contentColors.focus, backgroundColor: contentColors.infoSoft },
  quantity: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "500",
    color: contentColors.text,
    minWidth: 20,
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
