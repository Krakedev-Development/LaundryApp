import { Pressable, StyleSheet, Text, View } from "react-native";
import { contentTheme as theme } from "../design-system/classic";
import { fonts } from "../design-system/tokens";
import { tactile } from "../design-system/interaction";
import { Icon, type IconName } from "./ui";

/** Stitch Home metric cell inside the split white summary card. */
export function HomeMetric({
  title,
  amount,
  caption,
  icon,
  tone = "blue",
  onPress,
}: {
  title: string;
  amount: string;
  caption: string;
  icon: IconName;
  color?: string;
  tone?: "blue" | "green";
  onPress(): void;
}) {
  const isGreen = tone === "green";
  const iconBg = isGreen ? "#F3FBE6" : "#EAF6FF";
  const iconBorder = isGreen ? "#C7E9A5" : "#D6EAFF";
  const iconInk = isGreen ? "#2E5D2C" : "#0D3E7C";
  const captionInk = isGreen ? "#2E5D2C" : "#434750";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        tactile("selection");
        onPress();
      }}
      style={({ pressed }) => [
        homeStyles.metric,
        {
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={homeStyles.metricTop}>
        <View
          style={[
            homeStyles.metricIconBadge,
            { backgroundColor: iconBg, borderColor: iconBorder },
          ]}
        >
          <Icon name={icon} size={18} color={iconInk} />
        </View>
        <Icon name="chevron-forward" size={16} color="#434750" />
      </View>
      <Text style={homeStyles.metricAmount}>{amount}</Text>
      <Text
        style={[
          homeStyles.metricCaption,
          { color: captionInk, fontWeight: isGreen ? "600" : "400" },
        ]}
      >
        {caption}
      </Text>
    </Pressable>
  );
}

export const homeStyles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  greetingCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  greeting: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: "#B9DEFF",
  },
  headerHeadline: {
    fontFamily: fonts.display,
    fontSize: 25,
    lineHeight: 30,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  schedulePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#8FCF6A",
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 10,
    minHeight: 42,
  },
  schedulePillText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
    color: "#0A1F44",
  },
  hero: {
    backgroundColor: "#0D3E7C",
    borderRadius: 16,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: "#0D3E7C",
  },
  heroTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  heroBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: "rgba(255,255,255,0.92)",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F3FBE6",
    borderWidth: 1,
    borderColor: "#C7E9A5",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#8FCF6A",
  },
  liveBadgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    color: "#2E5D2C",
  },
  promoSection: { gap: 10 },
  promoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  seeAll: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: "#0D3E7C",
  },
  promoSkeleton: {
    height: 148,
    borderRadius: 16,
    backgroundColor: theme.colors.soft,
  },
  newRequest: { minHeight: 48, borderRadius: 12 },
  charges: {
    backgroundColor: theme.colors.warningSoft,
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderRadius: 16,
    shadowOpacity: 0,
    elevation: 0,
  },
  metrics: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 0,
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DFE2EE",
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  metric: {
    flex: 1,
    minWidth: 0,
    justifyContent: "space-between",
    paddingHorizontal: 12,
    gap: 6,
  },
  metricTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  metricIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  metricDivider: {
    width: 1,
    backgroundColor: "#DFE2EE",
    marginVertical: 4,
  },
  metricAmount: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    color: "#0A1F44",
    fontVariant: ["tabular-nums"],
  },
  metricCaption: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    color: "#0A1F44",
  },
  allOrders: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DFE2EE",
    borderRadius: 12,
    minHeight: 46,
  },
});
