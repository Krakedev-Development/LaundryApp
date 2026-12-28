import React from "react";
import { StyleSheet, View } from "react-native";
import { fonts } from "../../design-system/tokens";
import { Title } from "../ui";

export function ProfileSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Title style={styles.sectionTitle}>{title}</Title>
      <View style={styles.list}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  sectionTitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    color: "#434750",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  list: { gap: 10 },
});
