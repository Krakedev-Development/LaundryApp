import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useFeedback } from "../../../components/overlay/OverlayContext";
import { contentColors } from "../../../design-system/classic";
import { tactile } from "../../../design-system/interaction";

// Copiar solo donde el sistema lo ofrece sin dependencias nuevas (navegador). En el teléfono el
// código se puede seleccionar y copiar con una pulsación larga; "Usar promoción" ya lo aplica.
function webClipboard(): { writeText(text: string): Promise<void> } | null {
  if (Platform.OS !== "web") return null;
  const nav = (globalThis as { navigator?: { clipboard?: { writeText(t: string): Promise<void> } } })
    .navigator;
  return nav?.clipboard ?? null;
}

/** Código de la promoción, seleccionable y con acción de copiar cuando es posible. */
export function PromotionCode({ code }: { code: string }) {
  const notify = useFeedback();
  const clipboard = webClipboard();

  return (
    <View style={styles.box}>
      <View style={styles.texts}>
        <Text style={styles.label}>Código</Text>
        <Text style={styles.code} selectable accessibilityLabel={`Código ${code}`}>
          {code}
        </Text>
      </View>
      {clipboard && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Copiar código ${code}`}
          hitSlop={8}
          onPress={() => {
            void clipboard.writeText(code).then(
              () => {
                tactile("success");
                notify?.("Código copiado", "success");
              },
              () => notify?.("No se pudo copiar el código", "warning"),
            );
          }}
          style={({ pressed }) => [styles.copy, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.copyText}>Copiar</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: contentColors.border,
    backgroundColor: contentColors.background,
  },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontSize: 12, lineHeight: 16, color: contentColors.muted },
  code: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    letterSpacing: 1,
    color: contentColors.text,
  },
  copy: { minHeight: 40, paddingHorizontal: 12, justifyContent: "center" },
  copyText: { fontSize: 14, fontWeight: "700", color: contentColors.primary },
});
