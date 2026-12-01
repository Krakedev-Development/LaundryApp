import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button, Icon } from "../../../components/ui";
import { contentColors } from "../../../design-system/classic";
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
  },
  image: { height: 140 },
  info: { paddingHorizontal: 16, paddingTop: 14, gap: 2 },
  name: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: contentColors.text },
  benefit: {
    fontSize: 24,
    lineHeight: 31,
    fontWeight: "800",
    color: contentColors.primary,
    letterSpacing: -0.2,
  },
  condition: { fontSize: 14, lineHeight: 20, color: contentColors.text },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 6,
    minHeight: 32,
  },
  meta: { flex: 1, fontSize: 13, lineHeight: 18, color: contentColors.muted },
  detailLink: { flexDirection: "row", alignItems: "center", gap: 2 },
  detailText: { fontSize: 13, lineHeight: 18, fontWeight: "700", color: contentColors.primary },
  footer: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: contentColors.divider,
  },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  code: { flex: 1, minWidth: 0, gap: 1 },
  codeLabel: { fontSize: 12, lineHeight: 16, color: contentColors.muted },
  codeValue: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: contentColors.text,
  },
  use: { minHeight: 44, borderRadius: 12, paddingHorizontal: 16 },
  useText: { fontSize: 14 },
  restrictions: { fontSize: 12, lineHeight: 18, color: contentColors.muted },
});
