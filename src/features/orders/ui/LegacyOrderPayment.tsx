import { View } from "react-native";
import { contentColors,
  Badge,
  Body,
  Button,
  Icon,
  Title,
  useAction,
 } from "../../../components/ui";
import { useApp } from "../../../store/AppProvider";
import { money, terminalStatuses, type Order } from "../../../domain/models";
import { detailStyles } from "../../../components/OrderDetailPresentation";
import { perPound } from "../../../components/WeightServiceCard";
/** Controles ya existentes para solicitudes locales sin UUID; nunca pagan un pedido del servidor. */
export function LegacyOrderPayment({
  order,
  action: a,
}: {
  order: Order;
  action: ReturnType<typeof useAction>;
}) {
  const { execute } = useApp();
  const closed = terminalStatuses.includes(order.status);
  return (
    <>
      {" "}
      {order.adjustments.map((adj) => (
        <View key={adj.id} style={detailStyles.warning}>
          <View style={detailStyles.warningHeader}>
            <Icon name="warning-outline" size={16} color={contentColors.warning} />
            <Title style={detailStyles.warningTitle}>
              Ajuste de planta · {money(adj.amountDifference)}
            </Title>
          </View>
          <Body style={detailStyles.warningText}>{adj.description}</Body>
          <Badge>
            {adj.status === "PENDING_CUSTOMER"
              ? "Requiere tu aprobación"
              : adj.status === "APPROVED"
                ? "Aprobado"
                : "Rechazado"}
          </Badge>
          {adj.status === "PENDING_CUSTOMER" && !closed && (
            <>
              <Button
                label="Aprobar ajuste"
                onPress={() =>
                  a.run(
                    () => execute((r) => r.approveAdjustment(order.id, adj.id)),
                    "Ajuste aprobado. Continúa el lavado.",
                  )
                }
              />
              <Button
                label="Rechazar ajuste"
                secondary
                onPress={() =>
                  a.run(
                    () =>
                      execute((r) =>
                        r.approveAdjustment(order.id, adj.id, false),
                      ),
                    "Continúa el tratamiento original.",
                  )
                }
              />
            </>
          )}
        </View>
      ))}
      {order.pricingModel === "PER_WEIGHT" && (
        <View style={detailStyles.card}>
          <Title style={detailStyles.sectionTitle}>Pesaje certificado</Title>
          <Body style={detailStyles.body}>
            {order.weightLb
              ? `${order.weightLb} lb · ${order.weightKg} kg · ${perPound(order.pricePerLb)} / lb`
              : `Pendiente en planta · ${order.weightTierName ? `${order.weightTierName}, ` : ""}estimado ${order.estimatedWeightLb ?? "—"} lb${order.pricePerLb > 0 ? ` · ${perPound(order.pricePerLb)} / lb` : ""}`}
          </Body>
          {order.pricingStatus === "CALCULATED" && !closed && (
            <>
              <Body>
                Confirma el valor final de {money(order.pricing.total)} para
                iniciar el lavado.
              </Body>
              <Button
                label="Confirmar peso y pagar con billetera"
                onPress={() =>
                  a.run(
                    () => execute((r) => r.confirmWeightAndPay(order.id)),
                    "Pago por peso confirmado.",
                  )
                }
              />
              <Button
                label="Confirmar peso y pagar con tarjeta"
                secondary
                onPress={() =>
                  a.run(
                    () =>
                      execute((r) =>
                        r.confirmWeightAndPay(order.id, "Tarjeta"),
                      ),
                    "Pago por peso confirmado.",
                  )
                }
              />
            </>
          )}
        </View>
      )}
    </>
  );
}
