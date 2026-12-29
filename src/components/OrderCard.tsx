import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { contentColors } from "../design-system/classic";
import { fonts } from "../design-system/tokens";
import { tactile } from "../design-system/interaction";
import { Card, Icon } from "./ui";
import { StatusChip } from "./presentation";
import {
  canTrack,
  garmentCount,
  modeLabels,
  money,
  terminalStatuses,
  type Order,
} from "../domain/models";
import { perPound } from "./WeightServiceCard";

function weightSummary(order: Order) {
  const parts = ["Ropa por peso"];
  if (order.weightTierName) parts.push(order.weightTierName);
  if (order.pricePerLb > 0) parts.push(`${perPound(order.pricePerLb)} / lb`);
  return parts.join(" · ");
}

function serviceSummary(order: Order) {
  return order.pricingModel === "PER_WEIGHT"
    ? weightSummary(order)
    : `${garmentCount(order)} prendas · ${order.items[0]?.serviceType ?? "Lavado y cuidado"}`;
}

export function OrderCard({
  order,
  onDetail,
  onTrack,
  appearance = "default",
}: {
  order: Order;
  onDetail(): void;
  onTrack?(): void;
  appearance?: "default" | "home" | "orders";
}) {
  const home = appearance === "home";
  const isTerminal = terminalStatuses.includes(order.status);
  const trackable = Boolean(onTrack && canTrack(order));
  const priceText =
    order.pricingStatus === "PENDING_WEIGHT"
      ? "Por pesar"
      : money(order.pricing.total);

  if (home) {
    return (
      <Card style={styles.homeCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Ver detalle de " + order.id}
          onPress={() => {
            tactile("selection");
            onDetail();
          }}
          style={({ pressed }) => [
            styles.homeBody,
            pressed && { opacity: 0.9 },
          ]}
        >
          <View style={styles.homeTopRow}>
            <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
              <View style={styles.codeStatusRow}>
                <Text style={styles.codeText}>{order.id}</Text>
                <StatusChip status={order.status} />
              </View>
              <Text style={styles.homeModeTitle} numberOfLines={2}>
                {modeLabels[order.fulfillmentPlan.mode]} ·{" "}
                {order.pricingModel === "PER_WEIGHT"
                  ? "Por peso"
                  : `${garmentCount(order)} prendas`}
              </Text>
            </View>
            <Image
              source={require("../../assets/stitch/home-van.png")}
              style={styles.homeThumb}
              resizeMode="cover"
              accessible={false}
            />
          </View>

          <View style={styles.metaRow}>
            <Icon name="time-outline" size={15} color="#0D3E7C" />
            <Text style={styles.metaText} numberOfLines={1}>
              {order.pickup.date}
              {order.pickup.timeSlot ? `, ${order.pickup.timeSlot}` : ""}
              {order.pickup.addressFull ? ` · ${order.pickup.addressFull}` : ""}
            </Text>
          </View>
        </Pressable>

        <View style={styles.homeDivider} />

        <View style={styles.homeActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={trackable ? "Seguir entrega" : "Ver solicitud"}
            onPress={() => {
              tactile("selection");
              if (trackable && onTrack) onTrack();
              else onDetail();
            }}
            style={({ pressed }) => [
              styles.homePrimaryBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
            ]}
          >
            <Icon
              name={trackable ? "car-outline" : "document-text-outline"}
              size={16}
              color="#FFFFFF"
            />
            <Text style={styles.homePrimaryBtnText}>
              {trackable ? "Seguir entrega" : "Ver solicitud"}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver código QR"
            onPress={() => {
              tactile("selection");
              onDetail();
            }}
            style={({ pressed }) => [
              styles.homeQrBtn,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
          >
            <Icon name="qr-code-outline" size={16} color="#0D3E7C" />
            <Text style={styles.homeQrBtnText}>QR</Text>
          </Pressable>
        </View>
      </Card>
    );
  }

  return (
    <Card style={[styles.ordersCard, !isTerminal && styles.ordersCardActive]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Ver detalle de " + order.id}
        onPress={() => {
          tactile("selection");
          onDetail();
        }}
        style={({ pressed }) => [
          styles.ordersPress,
          pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
        ]}
      >
        <View style={styles.ordersHeader}>
          <Text style={styles.codeText}>{order.id}</Text>
          <StatusChip status={order.status} />
        </View>

        <View style={{ gap: 3 }}>
          <Text style={styles.ordersModeTitle} numberOfLines={2}>
            {modeLabels[order.fulfillmentPlan.mode]}
          </Text>
          <Text style={styles.ordersSubtitle} numberOfLines={2}>
            {serviceSummary(order)}
            {order.pickup.date
              ? ` · ${order.pickup.date} ${order.pickup.timeSlot || ""}`
              : ""}
          </Text>
        </View>

        <View style={styles.ordersFooter}>
          <Text style={styles.ordersPrice}>{priceText}</Text>
          <View style={styles.ordersCtaWrap}>
            {trackable ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Seguir chofer de " + order.id}
                onPress={(e) => {
                  e.stopPropagation?.();
                  tactile("selection");
                  onTrack?.();
                }}
                style={({ pressed }) => [
                  styles.ordersPillBtn,
                  pressed && { opacity: 0.88 },
                ]}
              >
                <Text style={styles.ordersPillBtnText}>Seguir entrega</Text>
                <Icon name="arrow-forward" size={14} color="#FFFFFF" />
              </Pressable>
            ) : (
              <View style={styles.ordersDetailLink}>
                <Text style={styles.ordersDetailLinkText}>Ver detalle</Text>
                <Icon name="chevron-forward" size={15} color="#0D3E7C" />
              </View>
            )}
          </View>
        </View>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  homeCard: {
    backgroundColor: "#EAF6FF",
    borderWidth: 1.5,
    borderColor: "#1579E6",
    borderRadius: 18,
    padding: 16,
    gap: 12,
    shadowColor: "#0D3E7C",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 2,
  },
  homeBody: { gap: 10 },
  homeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  codeStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  codeText: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: "#0D3E7C",
    letterSpacing: 0.3,
    fontVariant: ["tabular-nums"],
  },
  homeModeTitle: {
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    color: "#0A1F44",
  },
  homeThumb: {
    width: 56,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CFE4FA",
    backgroundColor: "#FFFFFF",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: "#0A1F44",
  },
  homeDivider: {
    height: 1,
    backgroundColor: "#CFE4FA",
  },
  homeActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  homePrimaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#0D3E7C",
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 16,
  },
  homePrimaryBtnText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  homeQrBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DFE2EE",
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 16,
  },
  homeQrBtnText: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: "#0D3E7C",
  },
  ordersCard: {
    backgroundColor: contentColors.surface,
    borderWidth: 1,
    borderColor: "#DFE2EE",
    borderRadius: 18,
    padding: 0,
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  ordersCardActive: {
    backgroundColor: "#EAF6FF",
    borderWidth: 1.5,
    borderColor: "#1579E6",
  },
  ordersPress: {
    padding: 16,
    gap: 12,
  },
  ordersHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  ordersModeTitle: {
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    color: "#0A1F44",
  },
  ordersSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: "#434750",
  },
  ordersFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(13,62,124,0.1)",
    paddingTop: 12,
  },
  ordersPrice: {
    fontFamily: fonts.mono,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    color: "#0D3E7C",
    fontVariant: ["tabular-nums"],
  },
  ordersCtaWrap: {
    flexDirection: "row",
    alignItems: "center",
  },
  ordersPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#0D3E7C",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  ordersPillBtnText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  ordersDetailLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  ordersDetailLinkText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: "#0D3E7C",
  },
});
