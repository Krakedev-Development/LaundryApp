import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { contentTheme as theme } from "../design-system/classic";
import { Card, Icon, Title, type IconName } from "./ui";

// Visual reference: 4fa1bd3. Catalog, eligibility and transactions stay in the screen.
// Las tarjetas de promoción viven en features/promotions.

const planTones: Record<string, { ink: string; soft: string; border: string; badge?: string }> = {
  "plan-basic": { ink: theme.colors.muted, soft: theme.colors.surfaceLow, border: theme.colors.border },
  "plan-standard": { ink: theme.colors.primary, soft: theme.colors.infoSoft, border: theme.colors.primary, badge: "Recomendado" },
  "plan-premium": { ink: theme.accent.limeInk, soft: theme.accent.limeSoft, border: theme.accent.limeBorder, badge: "Todo incluido" },
};
const dynamicPlanPalette: { ink: string; soft: string; border: string; badge?: string }[] = [
  { ink: theme.colors.primary, soft: theme.colors.infoSoft, border: theme.colors.primary },
  { ink: theme.accent.limeInk, soft: theme.accent.limeSoft, border: theme.accent.limeBorder },
  { ink: "#7C3AED", soft: "#EDE9FE", border: "#C4B5FD" },
  { ink: theme.colors.warning, soft: theme.colors.warningSoft, border: "#F5D79B" },
];
export const membershipTone = (idOrName: string, name = "", index?: number) => {
  if (planTones[idOrName]) return planTones[idOrName];
  const label = `${idOrName} ${name}`.toLowerCase();
  if (label.includes("premium") || label.includes("plus")) return planTones["plan-premium"];
  if (label.includes("estándar") || label.includes("estandar"))
    return planTones["plan-standard"];
  if (label.includes("básico") || label.includes("basico"))
    return planTones["plan-basic"];
  if (typeof index === "number") {
    return dynamicPlanPalette[index % dynamicPlanPalette.length];
  }
  return planTones["plan-basic"];
};

export function BenefitIcon({ name }: { name: IconName }) {
  return (
    <View style={benefitStyles.rewardIcon}>
      <Icon name={name} size={20} color="#0A1F44" />
    </View>
  );
}

export function PointsSummary({ points, children }: { points: number; children: ReactNode }) {
  return (
    <Card style={benefitStyles.pointsCard}>
      <View style={benefitStyles.pointsRow}>
        <View style={benefitStyles.pointsIconBadge}>
          <Icon name="star" size={24} color="#0A1F44" />
        </View>
        <Title style={benefitStyles.pointsHeading}>
          <Text style={benefitStyles.pointsNumber}>{points}</Text>
          {"\n"}
          <Text style={benefitStyles.pointsLabel}>puntos disponibles</Text>
        </Title>
      </View>
      {children}
    </Card>
  );
}

export const benefitStyles = StyleSheet.create({
  sectionTitle: {
    fontFamily: theme.fonts.display,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    color: theme.colors.text,
  },
  promoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  promoListHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
  },
  promoListTitle: { fontFamily: theme.fonts.display, fontSize: 17, lineHeight: 24, fontWeight: "700" },
  promoCount: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 18, color: theme.colors.muted },
  conditionText: { flex: 1, fontSize: 12, lineHeight: 18 },
  pointsCard: {
    backgroundColor: theme.accent.limeSoft,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.accent.limeBorder,
    padding: 18,
    gap: 12,
    ...theme.shadow.subtle,
  },
  pointsRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  pointsIconBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: "#8FCF6A",
    alignItems: "center",
    justifyContent: "center",
  },
  pointsHeading: { flex: 1, color: theme.accent.limeInk },
  pointsNumber: {
    fontFamily: theme.fonts.mono,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "700",
    color: "#0A1F44",
    fontVariant: ["tabular-nums"],
  },
  pointsLabel: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 18, fontWeight: "600", color: theme.accent.limeInk },
  pointsExplanation: { color: theme.accent.limeInk, fontSize: 12.5, lineHeight: 18 },
  rewardCard: {
    padding: 16,
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    ...theme.shadow.subtle,
  },
  rewardHeading: { flexDirection: "row", alignItems: "center", gap: 12 },
  rewardIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#8FCF6A",
    alignItems: "center",
    justifyContent: "center",
  },
  rewardInfo: { flex: 1, minWidth: 0, gap: 3 },
  rewardTitle: { fontFamily: theme.fonts.display, fontSize: 15.5, lineHeight: 21, fontWeight: "700", color: theme.colors.text },
  rewardCost: {
    fontFamily: theme.fonts.mono,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "700",
    color: theme.accent.limeInk,
    fontVariant: ["tabular-nums"],
  },
  rewardDescription: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 19, color: theme.colors.muted },
  rewardButton: { borderRadius: 999, minHeight: 46, backgroundColor: theme.colors.primary },
  redemption: {
    padding: 16,
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    ...theme.shadow.subtle,
  },
  couponBox: {
    backgroundColor: theme.colors.infoSoft,
    borderWidth: 1,
    borderColor: "#B9DEFF",
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  couponOverline: {
    fontFamily: theme.fonts.body,
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: theme.colors.primary,
  },
  couponCode: {
    fontFamily: theme.fonts.mono,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#0A1F44",
  },
  planCard: {
    padding: 20,
    gap: 14,
    borderWidth: 2,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    ...theme.shadow.subtle,
  },
  currentPlan: {
    backgroundColor: "#F4F9FF",
  },
  planBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  planBadgeText: { fontFamily: theme.fonts.body, fontSize: 11.5, lineHeight: 16, fontWeight: "700" },
  planHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  planName: { fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 28, fontWeight: "700" },
  planPriceRow: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  planPrice: {
    fontFamily: theme.fonts.mono,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "700",
    color: theme.colors.text,
    fontVariant: ["tabular-nums"],
  },
  planPeriod: { fontFamily: theme.fonts.body, fontSize: 13.5, lineHeight: 19 },
  features: { gap: 10 },
  feature: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  featureText: { flex: 1, fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 19, color: theme.colors.text },
  planButton: { borderRadius: 999, borderWidth: 0, minHeight: 48 },
});
