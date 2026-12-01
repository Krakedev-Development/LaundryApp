import { useState } from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Icon } from "../../../components/ui";
import { contentColors } from "../../../design-system/classic";

/**
 * Imagen de la promoción ajustada al contenedor (cover). Sin imagen o si no carga, muestra un
 * fondo suave de la marca con el ícono de promoción: la tarjeta nunca queda bloqueada.
 */
export function PromotionImage({
  uri,
  style,
  iconSize = 28,
}: {
  uri?: string | null;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = Boolean(uri) && failed !== uri;

  return (
    <View style={[styles.frame, style]}>
      {showImage ? (
        <Image
          source={{ uri: uri! }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          onError={() => setFailed(uri ?? null)}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Icon name="pricetag-outline" size={iconSize} color={contentColors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: contentColors.soft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
