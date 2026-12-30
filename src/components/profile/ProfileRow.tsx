import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts } from "../../design-system/tokens";
import { tactile } from "../../design-system/interaction";
import { Icon, type IconName } from "../ui";

const tones = {
  blue: { ink: "#0D3E7C", background: "#EAF6FF", border: "#D6EAFF" },
  green: { ink: "#2E5D2C", background: "#F3FBE6", border: "#C7E9A5" },
  purple: { ink: "#7C3AED", background: "#F5F3FF", border: "#DDD6FE" },
  amber: { ink: "#0D3E7C", background: "#EAF6FF", border: "#D6EAFF" },
  red: { ink: "#BA1A1A", background: "#FFF0F2", border: "#FECDD3" },
  gray: { ink: "#434750", background: "#F1F5FA", border: "#DFE2EE" },
};

export function ProfileRow({
  title,
  label = title,
  subtitle,
  icon,
  tone = "blue",
  onPress,
}: {
  title: string;
  label?: string;
  subtitle?: string;
  icon: IconName;
  tone?: keyof typeof tones;
  last?: boolean;
  onPress(): void;
}) {
  const color = tones[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        tactile("selection");
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: color.background, borderColor: color.border },
        ]}
      >
        <Icon name={icon} size={20} color={color.ink} />
      </View>
      <View style={styles.rowContent}>
        <Text style={styles.rowLabel}>{label}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <Icon name="chevron-forward" size={18} color="#0D3E7C" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DFE2EE",
    padding: 14,
    gap: 12,
    minHeight: 68,
    shadowColor: "#0A1F44",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  rowPressed: {
    backgroundColor: "#F8FAFC",
    transform: [{ scale: 0.99 }],
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  rowContent: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: {
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
    color: "#0A1F44",
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: "#434750",
    fontVariant: ["tabular-nums"],
  },
});
