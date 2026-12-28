import { Fragment } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts } from "../../design-system/tokens";
import { Card } from "../ui";

export function ProfileStats({
  items,
}: {
  items: readonly {
    label: string;
    text: string | number;
    actionLabel?: string;
    tone?: "blue" | "green";
    onPress?(): void;
  }[];
}) {
  return (
    <Card style={styles.card}>
      {items.map((item, index) => {
        const isGreen = item.tone === "green";
        const content = (
          <View style={styles.stat}>
            <Text style={styles.label}>{item.label}</Text>
            <Text style={[styles.value, isGreen && styles.valueGreen]}>
              {item.text}
            </Text>
            {item.actionLabel ? (
              <Text
                style={[styles.action, isGreen && styles.actionGreen]}
              >
                {item.actionLabel}
              </Text>
            ) : null}
          </View>
        );
        return (
          <Fragment key={item.label}>
            {index > 0 && <View style={styles.divider} />}
            {item.onPress ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.actionLabel ?? item.label}
                onPress={item.onPress}
                style={({ pressed }) => [
                  { flex: 1 },
                  pressed && { opacity: 0.78 },
                ]}
              >
                {content}
              </Pressable>
            ) : (
              <View style={{ flex: 1 }}>{content}</View>
            )}
          </Fragment>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
    padding: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DFE2EE",
    borderRadius: 18,
    shadowColor: "#0A1F44",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  stat: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    paddingHorizontal: 10,
  },
  divider: {
    width: 1,
    height: 54,
    backgroundColor: "#DFE2EE",
  },
  label: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
    color: "#434750",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "700",
    color: "#0A1F44",
    fontVariant: ["tabular-nums"],
  },
  valueGreen: {
    color: "#0D3E7C",
    fontSize: 22,
    lineHeight: 28,
  },
  action: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    color: "#0D3E7C",
  },
  actionGreen: {
    color: "#2E5D2C",
  },
});
