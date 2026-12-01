import { useEffect, useState } from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Icon } from "../../../components/ui";
import { contentColors } from "../../../design-system/classic";
import type { PromoImageCrop } from "../../../domain/models";
import { cropPlacement } from "../model/imageCrop";

type Size = { width: number; height: number };

/**
 * Imagen de la promoción con el encuadre definido para este lugar de la app. Sin encuadre se
 * ajusta tipo cover, centrada. Sin imagen o si no carga, fondo suave de la marca con el ícono de
 * promoción: la tarjeta nunca queda bloqueada.
 */
export function PromotionImage({
  uri,
  crop,
  style,
  iconSize = 28,
}: {
  uri?: string | null;
  crop?: PromoImageCrop;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const [box, setBox] = useState<Size | null>(null);
  const [natural, setNatural] = useState<Size | null>(null);
  const showImage = Boolean(uri) && failed !== uri;

  // El tamaño original solo hace falta para aplicar un encuadre.
  useEffect(() => {
    setNatural(null);
    if (!uri || !crop) return;
    let active = true;
    Image.getSize(
      uri,
      (width, height) => active && width > 0 && height > 0 && setNatural({ width, height }),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [uri, Boolean(crop)]);

  const placement = crop && box && natural ? cropPlacement(crop, natural, box) : null;

  return (
    <View
      style={[styles.frame, style]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) setBox({ width, height });
      }}
    >
      {showImage ? (
        <Image
          source={{ uri: uri! }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          onError={() => setFailed(uri ?? null)}
          style={placement ? [styles.cropped, placement] : StyleSheet.absoluteFill}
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
  cropped: { position: "absolute", maxWidth: undefined },
});
