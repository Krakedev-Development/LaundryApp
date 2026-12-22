import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { contentTheme as theme } from "../design-system/classic";
import { Card, Icon, Title, type IconName } from "./ui";

// Visual reference: 4fa1bd3. Catalog, eligibility and transactions stay in the screen.
// Las tarjetas de promoción viven en features/promotions.

const planTones: Record<string, { ink: string; soft: string }> = {
  "plan-basic": { ink: theme.colors.muted, soft: theme.colors.soft },
  "plan-standard": { ink: theme.colors.primary, soft: theme.colors.soft },
  "plan-premium": { ink: "#7C3AED", soft: "#EDE9FE" },
};
const dynamicPlanPalette: { ink: string; soft: string }[] = [
  { ink: theme.colors.primary, soft: theme.colors.soft },
  { ink: theme.colors.success, soft: theme.colors.successSoft },
  { ink: "#7C3AED", soft: "#EDE9FE" },
  { ink: theme.colors.warning, soft: theme.colors.warningSoft },
];
export const membershipTone = (idOrName: string, name = "", index?: number) => {
  if (planTones[idOrName]) return planTones[idOrName];
  const label = `${idOrName} ${name}`.toLowerCase();
  if (label.includes("premium")) return planTones["plan-premium"];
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
      <Icon name={name} size={20} color={theme.colors.onPrimary} />
    </View>
  );
}

export function PointsSummary({ points, children }: { points: number; children: ReactNode }) {
  return (
    <Card style={benefitStyles.pointsCard}>
      <View style={benefitStyles.pointsRow}>
        <View style={benefitStyles.pointsIconBadge}>
          <Icon name="star" size={24} color={theme.colors.warning} />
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
  sectionTitle: { fontSize: 18, lineHeight: 25, fontWeight: "800" },
  promoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  promoListHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
  },
  promoListTitle: { fontSize: 17, lineHeight: 24, fontWeight: "700" },
  promoCount: { fontSize: 13, lineHeight: 18, color: theme.colors.muted },
  conditionText: { flex: 1, fontSize: 12, lineHeight: 18 },
  pointsCard: {
    backgroundColor: theme.colors.warningSoft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.warningSoft,
    padding: 18,
    gap: 12,
    shadowColor: theme.colors.warning,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  pointsRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  pointsIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.colors.warningSoft,
    borderWidth: 1,
    borderColor: theme.colors.warning,
    alignItems: "center",
    justifyContent: "center",
  },
  pointsHeading: { flex: 1, color: theme.colors.warning },
  pointsNumber: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  pointsLabel: { fontSize: 12, lineHeight: 18, fontWeight: "600" },
  pointsExplanation: { color: theme.colors.warning, fontSize: 12, lineHeight: 18 },
  rewardCard: {
    padding: 16,
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: theme.colors.text,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  rewardHeading: { flexDirection: "row", alignItems: "center", gap: 12 },
  rewardIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  rewardInfo: { flex: 1, minWidth: 0, gap: 4 },
  rewardTitle: { fontSize: 15, lineHeight: 21, fontWeight: "700" },
  rewardCost: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
    color: theme.colors.primary,
    fontVariant: ["tabular-nums"],
  },
  rewardDescription: { fontSize: 13, lineHeight: 19, color: theme.colors.text },
  rewardButton: { borderRadius: 12, minHeight: 48 },
  redemption: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  planCard: {
    padding: 20,
    gap: 16,
    borderWidth: 2,
    borderRadius: 18,
    shadowColor: theme.colors.text,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  currentPlan: {
    backgroundColor: theme.colors.background,
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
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
  planBadgeText: { fontSize: 11, lineHeight: 17, fontWeight: "800" },
  planHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  planName: { fontSize: 22, lineHeight: 29, fontWeight: "800" },
  planPriceRow: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  planPrice: {
    fontSize: 28,
    lineHeight: 35,
    fontWeight: "800",
    color: theme.colors.text,
    fontVariant: ["tabular-nums"],
  },
  planPeriod: { fontSize: 14, lineHeight: 20 },
  features: { gap: 10 },
  feature: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  featureText: { flex: 1, fontSize: 13, lineHeight: 19, color: theme.colors.text },
  planButton: { borderRadius: 12, borderWidth: 0, paddingVertical: 14 },
});
