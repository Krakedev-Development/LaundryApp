import { Image, View } from "react-native";
import { useState } from "react";
import { Body, Button, Field, useAction } from "../../../components/ui";
import { pickPhoto } from "../../../services/media";

export type TransferDraft = { uri?: string; reference: string; valid?: boolean };
export function TransferProofForm({ draft, onChange, busy, canSubmit, feedback }: {
  draft: TransferDraft; onChange(draft: TransferDraft): void; busy: boolean; canSubmit: boolean;
  feedback?: React.ReactNode;
}) {
  const picker = useAction();
  const [choosing, setChoosing] = useState(false);
  const [imageError, setImageError] = useState(false);
  const choose = (source: "camera" | "library") => void picker.asyncRun(async () => {
    const uri = await pickPhoto(source);
    if (uri) { setChoosing(false); setImageError(false); onChange({ ...draft, uri, valid: false }); }
  });
  return <View style={{ gap: 14 }}>
    <Body>Adjunta una foto o captura de tu comprobante.</Body>
    {draft.uri ? <Image source={{ uri: draft.uri }} accessibilityLabel="Vista previa del comprobante" resizeMode="contain" onLoad={() => { if (!draft.valid) onChange({ ...draft, valid: true }); }} onError={() => { setImageError(true); if (draft.valid !== false) onChange({ ...draft, valid: false }); }} style={{ width: "100%", height: 140, borderRadius: 12 }} /> : null}
    {imageError ? <Body>No pudimos leer esta imagen. Elige otra foto o captura.</Body> : null}
    {draft.uri && !choosing ? <Button label="Cambiar imagen" secondary disabled={busy} onPress={() => setChoosing(true)} /> : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      <Button label="Tomar foto" icon="camera-outline" secondary disabled={busy || picker.busy} onPress={() => choose("camera")} />
      <Button label="Elegir de la galería" icon="image-outline" secondary disabled={busy || picker.busy} onPress={() => choose("library")} />
    </View>}
    {picker.feedback}
    <Body muted>Asegúrate de que se lean el monto, la fecha y la referencia.</Body>
    <Field label="Número de referencia (opcional)" value={draft.reference} editable={!busy} onChangeText={reference => onChange({ ...draft, reference })} placeholder="Ej. 12345678" />
    <Body muted>Lo encuentras en tu comprobante bancario.</Body>
    {!canSubmit ? <Body>El estado del pago cambió. Revisa Pago antes de enviar otro comprobante.</Body> : null}
    {feedback}
    {/* The actual submit button lives in the shared sheet footer, above the keyboard. */}
    <View accessible={false} style={{ height: 1 }} />
  </View>;
}
