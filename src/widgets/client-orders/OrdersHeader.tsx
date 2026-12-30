import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts } from "../../design-system/tokens";
import { tactile } from "../../design-system/interaction";

export function OrdersHeader({
  history,
  onHistoryChange,
  activeCount,
  historyCount,
}: {
  history: boolean;
  onHistoryChange(value: boolean): void;
  activeCount?: number;
  historyCount?: number;
}) {
  const options: { history: boolean; label: string; display: string }[] = [
    {
      history: false,
      label: "Activos",
      display: activeCount !== undefined ? `Activos (${activeCount})` : "Activos",
    },
    {
      history: true,
      label: "Historial",
      display: historyCount !== undefined ? `Historial (${historyCount})` : "Historial",
    },
  ];
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Estado de solicitudes"
      style={styles.track}
    >
      {options.map((option) => {
        const selected = history === option.history;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            onPress={() => {
              tactile("selection");
              onHistoryChange(option.history);
            }}
            style={({ pressed }) => [
              styles.option,
              selected && styles.selected,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>
              {option.display}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    borderRadius: 14,
    backgroundColor: "#F1F5FA",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  option: {
    flex: 1,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  selected: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  text: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
    color: "#434750",
  },
  selectedText: {
    color: "#0D3E7C",
    fontWeight: "700",
  },
});
