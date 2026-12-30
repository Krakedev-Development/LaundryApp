import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button, Icon } from "../../../components/ui";
import { contentColors, contentTheme } from "../../../design-system/classic";
import type { Promo } from "../../../domain/models";
import {
  promoAccessibilityLabel,
  promoBenefit,
  promoMainCondition,
  promoRestrictions,
  promoValidity,
} from "../model/promotionPresentation";
import { PromotionImage } from "./PromotionImage";

/**
 * Tarjeta de Beneficios. Jerarquía: beneficio, nombre, condición principal, vigencia y código,
 * restricciones. La parte superior abre el detalle; "Usar promoción" va directo a la solicitud.
 */
export function PromotionCard({
  promo,
  onDetail,
  onUse,
}: {
  promo: Promo;
  onDetail(promo: Promo): void;
  onUse(code: string): void;
}) {
  const condition = promoMainCondition(promo);
  const validity = promoValidity(promo);
  const restrictions = promoRestrictions(promo);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={promoAccessibilityLabel(promo)}
        accessibilityHint="Abre el detalle y las condiciones"
        onPress={() => onDetail(promo)}
        style={({ pressed }) => pressed && { opacity: 0.92 }}
      >
        <PromotionImage uri={promo.imageUrl} crop={promo.imageCrops?.card} style={styles.image} iconSize={32} />
        <View style={styles.info}>
          {promo.name ? <Text style={styles.name}>{promo.name}</Text> : null}
          <Text style={styles.benefit}>{promoBenefit(promo)}</Text>
          {condition ? <Text style={styles.condition}>{condition}</Text> : null}
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{validity ?? ""}</Text>
            <View style={styles.detailLink}>
              <Text style={styles.detailText}>Ver detalle</Text>
              <Icon name="chevron-forward" size={14} color={contentColors.primary} />
            </View>
          </View>
        </View>
      </Pressable>

      <View style={styles.footer}>
        <View style={styles.codeRow}>
          <View style={styles.code}>
            <Text style={styles.codeLabel}>Cupón</Text>
            <Text style={styles.codeValue} selectable numberOfLines={1}>
              {promo.code}
            </Text>
          </View>
          <Button
            label="Usar promoción"
            style={styles.use}
            textStyle={styles.useText}
            onPress={() => onUse(promo.code)}
          />
        </View>
        {restrictions.length > 0 && (
          <Text style={styles.restrictions}>{restrictions.join(" · ")}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 280,
    minWidth: 0,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: contentColors.border,
    backgroundColor: contentColors.surface,
    overflow: "hidden",
    ...contentTheme.shadow.subtle,
  },
  image: { height: 160 },
  info: { paddingHorizontal: 16, paddingTop: 14, gap: 3 },
  name: { fontFamily: contentTheme.fonts.body, fontSize: 13, lineHeight: 18, fontWeight: "600", color: contentTheme.accent.limeInk },
  benefit: {
    fontFamily: contentTheme.fonts.display,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    color: contentColors.primary,
    letterSpacing: -0.25,
  },
  condition: { fontFamily: contentTheme.fonts.body, fontSize: 13, lineHeight: 19, color: contentColors.text },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 6,
    minHeight: 32,
  },
  meta: { flex: 1, fontFamily: contentTheme.fonts.body, fontSize: 12, lineHeight: 17, color: contentColors.muted },
  detailLink: { flexDirection: "row", alignItems: "center", gap: 2 },
  detailText: { fontFamily: contentTheme.fonts.body, fontSize: 13, lineHeight: 18, fontWeight: "700", color: contentColors.primary },
  footer: {
    marginHorizontal: 16,
    marginTop: 10,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: contentColors.divider,
  },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  code: {
    flexShrink: 1,
    minWidth: 0,
    gap: 1,
    backgroundColor: contentTheme.accent.limeSoft,
    borderWidth: 1,
    borderColor: contentTheme.accent.limeBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: "auto",
  },
  codeLabel: { fontFamily: contentTheme.fonts.body, fontSize: 10, lineHeight: 13, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase", color: contentTheme.accent.limeInk },
  codeValue: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: contentTheme.accent.limeInk,
  },
  use: { minHeight: 42, borderRadius: 999, paddingHorizontal: 18, backgroundColor: contentColors.primary },
  useText: { fontFamily: contentTheme.fonts.body, fontSize: 13, fontWeight: "700" },
  restrictions: { fontFamily: contentTheme.fonts.body, fontSize: 12, lineHeight: 17, color: contentColors.muted },
});
