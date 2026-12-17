import { useEffect, useState } from "react";
import { Image, View, useWindowDimensions } from "react-native";
import { FullScreenOverlay } from "../../../components/overlay/OverlayPortal";
import { Body, Button } from "../../../components/ui";
import { orderService } from "../../../services/orders/orderService";
import { releaseProtectedImage } from "../../../services/api/protectedImage";

export function RequestProofPreview({
  orderId,
  proofId,
  visible,
  onClose,
}: {
  orderId?: string;
  proofId?: string;
  visible: boolean;
  onClose(): void;
}) {
  const [uri, setUri] = useState<string>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { height } = useWindowDimensions();
  useEffect(() => {
    if (!visible || !orderId || !proofId) return;
    let active = true;
    let owned: string | undefined;
    setUri(undefined);
    setError("");
    void orderService
      .fetchTransferProofImage(orderId, proofId)
      .then((url) => {
        if (!active) return releaseProtectedImage(url);
        owned = url;
        setUri(url);
      })
      .catch(() => {
        if (active)
          setError("No pudimos abrir el comprobante. Vuelve a intentarlo.");
      });
    return () => {
      active = false;
      releaseProtectedImage(owned);
    };
  }, [visible, orderId, proofId, attempt]);
  return (
    <FullScreenOverlay
      title="Comprobante de transferencia"
      visible={visible}
      onClose={onClose}
    >
      <View style={{ gap: 12 }}>
        {error ? (
          <>
            <Body>{error}</Body>
            <Button
              label="Volver a cargar comprobante"
              secondary
              onPress={() => setAttempt((value) => value + 1)}
            />
          </>
        ) : uri ? (
          <Image
            accessibilityLabel="Comprobante enviado para este pedido"
            source={{ uri }}
            resizeMode="contain"
            style={{ width: "100%", height: height * 0.72 }}
            onError={() => setError("No se pudo mostrar el comprobante.")}
          />
        ) : (
          <Body>Consultando comprobante…</Body>
        )}
      </View>
    </FullScreenOverlay>
  );
}
