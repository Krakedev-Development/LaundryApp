import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { fonts } from "../../design-system/tokens";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfileHero({
  title,
  email,
  children,
}: {
  title: string;
  email: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.hero}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initialsOf(title)}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {email}
        </Text>
        <View style={styles.badgeWrap}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingTop: 6,
    paddingBottom: 6,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#133B70",
    borderWidth: 2,
    borderColor: "#8FCF6A",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    color: "#8FCF6A",
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  email: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: "#B9DEFF",
  },
  badgeWrap: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
  },
});
