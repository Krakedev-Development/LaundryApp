import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Button, Card, Icon, Title, useAction } from "./ui";
import { fonts, theme } from "../design-system/tokens";
import { orderService, type IssuedHandoff } from "../services/orders/orderService";
import { handoffQrValue } from "../services/orders/handoffQr";

type CustomerHandoffType = "CUSTOMER_TO_DRIVER" | "DRIVER_TO_CUSTOMER" | "FACILITY_TO_CUSTOMER";


const minutesLeft = (expiresAt: string, now = Date.now()) =>
  Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 60_000));

/**
 * Código de custodia que el cliente muestra al chofer (o a la sede). Se pide al servidor al
 * tocar el botón y solo vive mientras la pantalla está abierta: el servidor no lo guarda en
 * claro, así que si se cierra hay que generar otro (el anterior queda invalidado).
 */
export function ServerHandoffCode({
  orderId,
  type,
  title,
  description,
  requestOnOpen = false,
  triggerLabel = "Mostrar código",
}: {
  orderId: string;
  type: CustomerHandoffType;
  title: string;
  description: string;
  requestOnOpen?: boolean;
  triggerLabel?: string;
}) {
  const a = useAction();
  const [issued, setIssued] = useState<IssuedHandoff | null>(null);
  const [now, setNow] = useState(Date.now());
  const requested = useRef(false);

  useEffect(() => {
    if (!issued) return;
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [issued]);

  const generate = () =>
    a.asyncRun(async () => {
      setIssued(await orderService.issueHandoff(orderId, type));
      setNow(Date.now());
    });

  useEffect(() => {
    if (requestOnOpen && !requested.current) { requested.current = true; void generate(); }
  }, [requestOnOpen]);

  const left = issued ? minutesLeft(issued.expiresAt, now) : 0;
  const expired = !!issued && left === 0;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconBadge}>
          <Icon name="shield-checkmark-outline" size={18} color="#8FCF6A" />
        </View>
        <Title style={styles.title}>{title}</Title>
      </View>
      <Text style={styles.desc}>{description}</Text>
      {a.feedback}

      {issued && !expired ? (
        <View testID="handoff_code" style={styles.codeBox}>
          <View style={styles.qrCard}>
            <QRCode
              value={handoffQrValue(orderId, type, issued.qrToken)}
              size={theme.layout.qr}
            />
          </View>
          <View style={styles.pinBox}>
            <Text style={styles.pinOverline}>CÓDIGO PIN</Text>
            <Text
              accessibilityLabel={`Código ${issued.code.split("").join(" ")}`}
              style={styles.code}
            >
              {issued.code.slice(0, 3)} {issued.code.slice(3)}
            </Text>
          </View>
          <Text style={styles.expiry}>
            {left === 1 ? "Vence en 1 minuto." : `Vence en ${left} minutos.`} Muéstralo solo a la
            persona de Laundry que recibe tu ropa.
          </Text>
          <Button
            label="Generar otro código"
            secondary
            icon="refresh-outline"
            style={styles.regenBtn}
            textStyle={styles.regenBtnText}
            busy={a.busy}
            onPress={() => void generate()}
          />
        </View>
      ) : (
        <>
          {expired ? <Text style={styles.expiry}>El código venció. Genera uno nuevo.</Text> : null}
          <Button
            label={a.busy ? "Generando código..." : triggerLabel}
            icon="qr-code-outline"
            style={styles.primaryBtn}
            textStyle={styles.primaryBtnText}
            busy={a.busy}
            onPress={() => void generate()}
          />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: "#133B70",
    backgroundColor: "#0A1F44",
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#133B70",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  desc: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19, color: "#B9DEFF" },
  codeBox: { alignItems: "center", gap: 14 },
  qrCard: {
    padding: 18,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  pinBox: {
    width: "100%",
    backgroundColor: "#EAF6FF",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    gap: 2,
  },
  pinOverline: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#0D3E7C",
  },
  code: {
    fontFamily: fonts.mono,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700",
    letterSpacing: 5,
    color: "#0A1F44",
    fontVariant: ["tabular-nums"],
  },
  expiry: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: "#8FCF6A",
    textAlign: "center",
  },
  regenBtn: {
    width: "100%",
    backgroundColor: "#133B70",
    borderColor: "rgba(185,222,255,0.28)",
    borderRadius: 14,
    minHeight: 46,
  },
  regenBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  primaryBtn: {
    backgroundColor: "#8FCF6A",
    borderRadius: 14,
    minHeight: 50,
  },
  primaryBtnText: { color: "#0A1F44", fontSize: 15, fontWeight: "700" },
});
