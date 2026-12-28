import { theme } from "../design-system/tokens";
import { tactile } from "../design-system/interaction";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { clientTabs, type Tab } from "../navigation/primaryTabs";
import { useLaundryNavigation } from "../navigation/useLaundryNavigation";
import { colors, Icon, type IconName } from "./ui";
const selectedIcons: Partial<Record<Tab["route"], IconName>> = {
  ClientHome: "home",
  ClientOrders: "receipt",
  ClientBenefits: "gift",
  ClientProfile: "person",
};
export function NavigationBar({
  tabs,
  activeRoute,
  onSelect,
}: {
  tabs: Tab[];
  activeRoute: string;
  onSelect(route: Tab["route"]): void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {tabs.map((tab) => {
        const selected = activeRoute === tab.route;
        const primaryAction = tab.route === "ClientNewOrderWizard";
        const ink = selected ? colors.primary : theme.colors.muted;
        return (
          <Pressable
            key={tab.route}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => {
              tactile("selection");
              onSelect(tab.route);
            }}
            style={({ pressed }) => [
              styles.tab,
              {
                opacity: pressed ? theme.opacity.pressed : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}
          >
            {primaryAction ? (
              <View style={styles.primaryAction}>
                <Icon name="add" size={28} color={colors.lime} />
              </View>
            ) : (
              <>
                <View style={styles.iconSlot}>
                  <Icon
                    name={
                      selected
                        ? (selectedIcons[tab.route] ?? tab.icon)
                        : tab.icon
                    }
                    size={22}
                    color={ink}
                  />
                </View>
                <Text
                  style={[
                    styles.label,
                    { fontWeight: selected ? "700" : "500", color: ink },
                  ]}
                >
                  {tab.label}
                </Text>
                <View
                  style={[
                    styles.indicator,
                    { opacity: selected ? 1 : 0 },
                  ]}
                />
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 6,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 70,
    paddingTop: 10,
    paddingBottom: 6,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  iconSlot: { height: 24, alignItems: "center", justifyContent: "center" },
  label: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
    letterSpacing: 0.1,
  },
  indicator: {
    width: 22,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#8FCF6A",
    marginTop: 2,
  },
  primaryAction: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#0D3E7C",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ translateY: -8 }],
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 6,
  },
});
export function MainTabBar({ state, navigation }: BottomTabBarProps) {
  const appNavigation = useLaundryNavigation();
  return (
    <SafeAreaView
      edges={["bottom"]}
      style={{ backgroundColor: colors.surface }}
    >
      <NavigationBar
        tabs={clientTabs}
        activeRoute={state.routes[state.index].name}
        onSelect={(name) => {
          if (name === "ClientNewOrderWizard") {
            appNavigation.navigate(name);
            return;
          }
          const target = state.routes.find((route) => route.name === name);
          if (!target) return;
          const event = navigation.emit({
            type: "tabPress",
            target: target.key,
            canPreventDefault: true,
          });
          if (!event.defaultPrevented) navigation.navigate(name);
        }}
      />
    </SafeAreaView>
  );
}
