import { useEffect, useState } from "react";
import { Image } from "react-native";
import { Body, Button } from "../../../components/ui";
import { API_BASE_URL, ApiError } from "../../../services/api/apiClient";
import { withSession } from "../../../services/auth/withSession";

export function ProofImage({ orderId, proofId }: { orderId: string; proofId: string }) {
  const [uri, setUri] = useState<string>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    setUri(undefined); setError(false);
    void withSession(async token => {
      const response = await fetch(`${API_BASE_URL.replace(/\/$/, "")}/orders/${encodeURIComponent(orderId)}/transfer-proofs/${encodeURIComponent(proofId)}/image`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" });
      if (!response.ok) throw new ApiError("No pudimos cargar el comprobante.", response.status);
      const blob = await response.blob();
      if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") return objectUrl = URL.createObjectURL(blob);
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => typeof reader.result === "string" ? resolve(reader.result) : reject(Error("Imagen no disponible"));
        reader.onerror = () => reject(Error("Imagen no disponible"));
        reader.readAsDataURL(blob);
      });
    }).then(value => { if (active) setUri(value); else if (objectUrl) URL.revokeObjectURL(objectUrl); }).catch(() => { if (active) setError(true); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [orderId, proofId, attempt]);
  return error ? <><Body>No pudimos cargar la imagen del comprobante.</Body><Button label="Reintentar imagen" secondary onPress={() => setAttempt(v => v + 1)} /></> : uri ? <Image accessibilityLabel="Comprobante de transferencia enviado" source={{ uri }} resizeMode="contain" style={{ width: "100%", height: 280 }} /> : <Body>Cargando comprobante...</Body>;
}
