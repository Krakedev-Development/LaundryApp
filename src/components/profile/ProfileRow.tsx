import { Pressable, StyleSheet, Text, View } from "react-native";
import { contentTheme as theme } from "../../design-system/classic";
import { tactile } from "../../design-system/interaction";
import { Icon, type IconName } from "../ui";

const tones = {
  blue: { ink: theme.colors.primary, background: theme.colors.infoSoft },
  green: { ink: theme.colors.success, background: theme.colors.successSoft },
  purple: { ink: "#7C3AED", background: "#F5F3FF" },
  amber: { ink: theme.colors.warning, background: theme.colors.warningSoft },
  red: { ink: theme.colors.danger, background: theme.colors.dangerSoft },
  gray: { ink: theme.colors.muted, background: theme.colors.soft },
};
export function ProfileRow({
  title,
  label = title,
  subtitle,
  icon,
  tone = "blue",
  last = false,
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
      style={({ pressed }) => [
        styles.row,
        !last && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: color.background }]}>
        <Icon name={icon} size={18} color={color.ink} />
      </View>
      <View style={styles.rowContent}>
        <Text style={[styles.rowLabel, subtitle && styles.balanceLabel]}>
          {label}
        </Text>
        {subtitle ? <Text style={styles.balanceAmount}>{subtitle}</Text> : null}
      </View>
      <View style={styles.chevronBadge}>
        <Icon name="chevron-forward" size={15} color={theme.colors.muted} />
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
    minHeight: 64,
  },
  rowPressed: {
    backgroundColor: theme.colors.background,
    transform: [{ scale: 0.99 }],
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: theme.colors.soft },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  rowContent: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    color: theme.colors.text,
  },
  balanceLabel: { fontSize: 12, lineHeight: 18, color: theme.colors.muted },
  balanceAmount: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "800",
    color: theme.colors.primary,
    fontVariant: ["tabular-nums"],
  },
  chevronBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
