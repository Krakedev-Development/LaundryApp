import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Platform, StyleSheet, View } from "react-native";
import { contentColors, Icon, type IconName } from "./ui";
import { useReducedMotion } from "../design-system/MotionProvider";

/** Current scheduled-result view, using the confirmation palette from 4fa1bd3. */
export function ScheduledCheck() {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(reduced ? 1 : 0.72)).current;

  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      return;
    }
    const animation = Animated.spring(scale, {
      toValue: 1,
      friction: 6,
      tension: 80,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [reduced, scale]);

  return (
    <Animated.View style={[scheduledStyles.checkOuter, { transform: [{ scale }] }]}>
      <View style={scheduledStyles.check}>
        <Icon name="checkmark" size={42} color={contentColors.success} />
      </View>
    </Animated.View>
  );
}

export function ScheduledInfo({
  icon,
  children,
}: {
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <View style={scheduledStyles.infoRow}>
      <View style={scheduledStyles.infoIconWrap}>
        <Icon name={icon} size={17} color={contentColors.primary} />
      </View>
      <View style={scheduledStyles.infoContent}>{children}</View>
    </View>
  );
}

export const scheduledStyles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: "center" },
  card: {
    backgroundColor: contentColors.surface,
    borderRadius: 18,
    padding: 24,
    gap: 16,
    borderWidth: 1,
    borderColor: contentColors.border,
    shadowColor: contentColors.text,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  checkOuter: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: contentColors.successSoft,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  check: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: contentColors.successSoft,
  },
  title: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "800",
    color: contentColors.text,
    textAlign: "center",
  },
  id: { alignSelf: "center" },
  info: {
    backgroundColor: contentColors.background,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: contentColors.border,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: contentColors.infoSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: { flex: 1, minWidth: 0 },
  divider: { height: 1, backgroundColor: contentColors.border },
  text: {
    fontSize: 13.5,
    lineHeight: 19,
    color: contentColors.text,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  action: { backgroundColor: contentColors.primary, borderRadius: 12, padding: 15 },
  secondary: {
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 12,
    backgroundColor: contentColors.surface,
  },
  secondaryText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
    color: contentColors.muted,
  },
});
