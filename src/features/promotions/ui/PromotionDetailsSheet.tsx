import { StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "../../../components/overlay/OverlayPortal";
import { Button } from "../../../components/ui";
import { contentColors } from "../../../design-system/classic";
import type { Promo } from "../../../domain/models";
import { promoBenefit, promoConditions } from "../model/promotionPresentation";
import { PromotionCode } from "./PromotionCode";
import { PromotionImage } from "./PromotionImage";

/**
 * Detalle de una promoción, compartido por el Home y Beneficios. Usa el panel inferior del
 * proyecto (arrastre, cierre, desplazamiento y área segura). "Usar promoción" lo resuelve quien
 * lo abre, con la misma acción de la tarjeta.
 */
export function PromotionDetailsSheet({
  promo,
  onClose,
  onUse,
}: {
  promo: Promo | null;
  onClose(): void;
  onUse(code: string): void;
}) {
  const conditions = promo ? promoConditions(promo) : [];
  return (
    <BottomSheet
      title="Detalle de promoción"
      visible={promo !== null}
      onClose={onClose}
      footer={
        promo ? (
          <Button
            label="Usar promoción"
            icon="arrow-forward"
            style={styles.action}
            onPress={() => {
              onClose();
              onUse(promo.code);
            }}
          />
        ) : undefined
      }
    >
      {promo ? (
        <>
          <PromotionImage uri={promo.imageUrl} crop={promo.imageCrops?.detail} style={styles.image} iconSize={36} />
          <View style={styles.heading}>
            {promo.name ? <Text style={styles.name}>{promo.name}</Text> : null}
            <Text style={styles.benefit}>{promoBenefit(promo)}</Text>
          </View>
          {promo.description ? (
            <Text style={styles.description}>{promo.description}</Text>
          ) : null}
          {conditions.length > 0 && (
            <View style={styles.conditions}>
              <Text style={styles.sectionLabel} accessibilityRole="header">
                Condiciones
              </Text>
              {conditions.map((line) => (
                <View key={line} style={styles.conditionRow}>
                  <View style={styles.bullet} />
                  <Text style={styles.conditionText}>{line}</Text>
                </View>
              ))}
            </View>
          )}
          <PromotionCode code={promo.code} />
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  image: { height: 160, borderRadius: 14 },
  heading: { gap: 2 },
  name: { fontSize: 15, lineHeight: 21, fontWeight: "600", color: contentColors.text },
  benefit: { fontSize: 24, lineHeight: 31, fontWeight: "800", color: contentColors.primary },
  description: { fontSize: 14, lineHeight: 21, color: contentColors.text },
  conditions: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: contentColors.divider,
  },
  sectionLabel: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: contentColors.text },
  conditionRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 8,
    backgroundColor: contentColors.muted,
  },
  conditionText: { flex: 1, fontSize: 13, lineHeight: 20, color: contentColors.muted },
  action: { borderRadius: 12, minHeight: 48 },
});
