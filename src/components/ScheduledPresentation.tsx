import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Platform, StyleSheet, View } from "react-native";
import { contentTheme } from "../design-system/classic";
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
        <Icon name="checkmark" size={38} color="#0A1F44" />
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
  page: { flexGrow: 1, padding: 0, gap: 0, paddingBottom: 32 },
  hero: {
    backgroundColor: "#0A1F44",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 56,
    alignItems: "center",
    gap: 12,
  },
  heroTitle: {
    fontFamily: contentTheme.fonts.display,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  heroSub: {
    fontFamily: contentTheme.fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: "#B9DEFF",
    textAlign: "center",
    maxWidth: 300,
  },
  codePill: {
    backgroundColor: "#133B70",
    borderWidth: 1,
    borderColor: "rgba(143,207,106,0.45)",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginTop: 4,
  },
  codePillText: {
    fontFamily: contentTheme.fonts.mono,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
    color: "#8FCF6A",
    letterSpacing: 0.6,
    fontVariant: ["tabular-nums"],
  },
  card: {
    backgroundColor: contentColors.surface,
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 16,
    marginTop: -32,
    gap: 16,
    borderWidth: 1,
    borderColor: contentColors.border,
    ...contentTheme.shadow.subtle,
  },
  checkOuter: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "rgba(143,207,106,0.2)",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  check: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#8FCF6A",
  },
  title: {
    fontFamily: contentTheme.fonts.display,
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "700",
    color: contentColors.text,
    textAlign: "center",
  },
  id: { alignSelf: "center" },
  info: {
    backgroundColor: contentColors.background,
    borderRadius: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: contentColors.border,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  infoIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: contentColors.infoSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: { flex: 1, minWidth: 0 },
  divider: { height: 1, backgroundColor: contentColors.divider },
  text: {
    fontFamily: contentTheme.fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    color: contentColors.text,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  action: { backgroundColor: contentColors.primary, borderRadius: 14, minHeight: 52 },
  secondary: {
    borderWidth: 1.5,
    borderColor: contentColors.border,
    borderRadius: 14,
    minHeight: 48,
    backgroundColor: contentColors.surface,
  },
  secondaryText: {
    fontFamily: contentTheme.fonts.body,
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: "700",
    color: contentColors.primary,
  },
});
