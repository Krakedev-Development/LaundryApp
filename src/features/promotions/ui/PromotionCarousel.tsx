import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Icon } from "../../../components/ui";
import { contentColors } from "../../../design-system/classic";
import { tactile } from "../../../design-system/interaction";
import type { Promo } from "../../../domain/models";
import {
  promoAccessibilityLabel,
  promoBenefit,
  promoMainCondition,
} from "../model/promotionPresentation";
import { PromotionImage } from "./PromotionImage";

const GAP = 12;
// Lo que se ve de la siguiente tarjeta, como pista de que hay más.
const PEEK = 28;

/** Variante compacta del Home: beneficio, nombre, condición principal y "Ver promoción". */
export function PromotionBanner({
  promo,
  width,
  onPress,
}: {
  promo: Promo;
  width?: number;
  onPress(promo: Promo): void;
}) {
  const condition = promoMainCondition(promo);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={promoAccessibilityLabel(promo)}
      accessibilityHint="Abre el detalle de la promoción"
      onPress={() => {
        tactile("selection");
        onPress(promo);
      }}
      style={({ pressed }) => [
        styles.banner,
        width !== undefined && { width },
        pressed && { opacity: 0.92 },
      ]}
    >
      <View style={styles.content}>
        {promo.name ? (
          <Text style={styles.name} numberOfLines={2}>
            {promo.name}
          </Text>
        ) : null}
        <Text style={styles.benefit} numberOfLines={2}>
          {promoBenefit(promo)}
        </Text>
        {condition ? (
          <Text style={styles.condition} numberOfLines={2}>
            {condition}
          </Text>
        ) : null}
        <View style={styles.link}>
          <Text style={styles.linkText}>Ver promoción</Text>
          <Icon name="arrow-forward" size={14} color={contentColors.primary} />
        </View>
      </View>
      <PromotionImage uri={promo.imageUrl} crop={promo.imageCrops?.banner} style={styles.image} />
    </Pressable>
  );
}

/**
 * Promociones del Home. Una sola: banner fijo a todo el ancho. Dos o más: carrusel manual con
 * ajuste a cada tarjeta e indicadores de posición. Sin promociones no se muestra (el Home usa su
 * banner corporativo).
 */
export function PromotionCarousel({
  promos,
  onPress,
}: {
  promos: Promo[];
  onPress(promo: Promo): void;
}) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  if (promos.length === 0) return null;
  if (promos.length === 1) return <PromotionBanner promo={promos[0]} onPress={onPress} />;

  const cardWidth = Math.max(width - PEEK - GAP, 0);
  const interval = cardWidth + GAP;
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!interval) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / interval);
    setIndex(Math.min(Math.max(next, 0), promos.length - 1));
  };

  return (
    <View
      style={styles.carousel}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityLabel={`Promociones, ${index + 1} de ${promos.length}`}
    >
      {width > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={interval}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentContainerStyle={styles.track}
        >
          {promos.map((promo) => (
            <PromotionBanner key={promo.code} promo={promo} width={cardWidth} onPress={onPress} />
          ))}
        </ScrollView>
      )}
      <View style={styles.dots} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {promos.map((promo, i) => (
          <View key={promo.code} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "stretch",
    minHeight: 148,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: contentColors.border,
    backgroundColor: contentColors.surface,
    overflow: "hidden",
  },
  content: {
    flex: 58,
    minWidth: 0,
    padding: 16,
    gap: 4,
    justifyContent: "center",
  },
  name: { fontSize: 14, lineHeight: 19, fontWeight: "600", color: contentColors.text },
  benefit: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    color: contentColors.primary,
    letterSpacing: -0.2,
  },
  condition: { fontSize: 13, lineHeight: 18, color: contentColors.muted },
  link: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  linkText: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: contentColors.primary },
  image: { flex: 42, minHeight: 148 },
  carousel: { gap: 10 },
  track: { gap: GAP },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: contentColors.border },
  dotActive: { width: 18, backgroundColor: contentColors.primary },
});
