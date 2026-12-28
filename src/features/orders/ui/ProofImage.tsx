import { useEffect, useState } from "react";
import { Image, Platform } from "react-native";
import { Body, Button } from "../../../components/ui";
import { API_BASE_URL, ApiError } from "../../../services/api/apiClient";
import { withSession } from "../../../services/auth/withSession";
import { imageResource, type ImageResource } from "../../../services/media/imageResource";

export function ProofImage({ orderId, proofId }: { orderId: string; proofId: string }) {
  const [uri, setUri] = useState<string>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let resource: ImageResource | undefined;
    setUri(undefined); setError(false);
    void withSession(async token => {
      const response = await fetch(`${API_BASE_URL.replace(/\/$/, "")}/orders/${encodeURIComponent(orderId)}/transfer-proofs/${encodeURIComponent(proofId)}/image`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" });
      if (!response.ok) throw new ApiError("No pudimos cargar el comprobante.", response.status);
      const blob = await response.blob();
      resource = await imageResource(blob, Platform.OS === "web");
      return resource.uri;
    }).then(value => { if (active) setUri(value); else resource?.dispose(); }).catch(() => { if (active) setError(true); });
    return () => { active = false; resource?.dispose(); };
  }, [orderId, proofId, attempt]);
  return error ? <><Body>No pudimos cargar la imagen del comprobante.</Body><Button label="Reintentar imagen" secondary onPress={() => setAttempt(v => v + 1)} /></> : uri ? <Image key={uri} accessibilityLabel="Comprobante de transferencia enviado" source={{ uri }} onError={() => setError(true)} resizeMode="contain" style={{ width: "100%", height: 280 }} /> : <Body>Cargando comprobante...</Body>;
}
