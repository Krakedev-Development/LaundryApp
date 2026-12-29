import { Image, StyleSheet, Text, View } from "react-native";
import { contentTheme as theme } from "../design-system/classic";
import { Icon } from "./ui";

export function LoginBrand() {
  return (
    <View style={loginStyles.hero}>
      <View style={loginStyles.logoFrame}>
      <Image
        source={require("../../assets/logo-laundry-white.png")}
        accessibilityLabel="Laundry Clean & Fresh"
        resizeMode="contain"
        style={loginStyles.logo}
      />
      </View>
      <View style={loginStyles.ecoBadge}>
        <Icon name="leaf-outline" size={14} color={theme.colors.pistachio} />
        <Text style={loginStyles.ecoText}>Lavandería eco-amigable a domicilio</Text>
      </View>
      <Text accessibilityRole="header" style={loginStyles.title}>Bienvenido de vuelta</Text>
      <Text style={loginStyles.subtitle}>Tu ropa siempre limpia, fresca y natural.</Text>
    </View>
  );
}

export const loginStyles = StyleSheet.create({
  page: { flexGrow: 1, padding: 0, paddingBottom: 0, maxWidth: "100%", gap: 0 },
  hero: {
    alignItems: "center",
    backgroundColor: theme.colors.dark,
    borderBottomLeftRadius: theme.radius.xl,
    borderBottomRightRadius: theme.radius.xl,
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 32,
  },
  logoFrame: { width: 164, height: 32, alignItems: "center", justifyContent: "center" },
  logo: { width: 164, height: 48 },
  ecoBadge: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
  },
  ecoText: { ...theme.typography.caption, color: theme.colors.pistachio, textAlign: "center" },
  title: { ...theme.typography.display, color: theme.colors.onPrimary, textAlign: "center", marginTop: 16 },
  subtitle: { ...theme.typography.body, textAlign: "center", color: theme.colors.paleBlue, marginTop: 4 },
  content: { width: "100%", maxWidth: 448, alignSelf: "center", paddingHorizontal: 16, paddingTop: 24 },
  panels: { gap: 24 },
  form: {
    padding: 16,
    gap: 16,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    ...theme.shadow.subtle,
    shadowOpacity: 0.03,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  input: { ...theme.typography.body, backgroundColor: theme.colors.surfaceLow, borderRadius: theme.radius.md, outlineWidth: 0 },
  required: { ...theme.typography.caption, color: theme.colors.muted, letterSpacing: 0.4 },
  submit: { minHeight: 48, borderRadius: theme.radius.md, flexDirection: "row-reverse" },
  forgot: { paddingHorizontal: 0, paddingVertical: 0, minHeight: 24, flexShrink: 1, justifyContent: "center" },
  forgotText: { ...theme.typography.caption, textAlign: "right" },
  divider: { height: 1, backgroundColor: theme.colors.border, marginTop: 4 },
  trust: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  trustText: { ...theme.typography.secondary, color: theme.colors.muted, flexShrink: 1, textAlign: "center" },
  registration: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: 16,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.infoSoft,
    borderWidth: 1,
    borderColor: theme.colors.paleBlue,
  },
  registrationCopy: { flex: 1, minWidth: 0, gap: 2 },
  registrationPrompt: { ...theme.typography.secondary, color: theme.colors.muted },
  registrationTitle: { ...theme.typography.body, fontWeight: "700", color: theme.colors.text },
  register: { minHeight: 44, paddingVertical: 6, paddingHorizontal: 14, borderRadius: theme.radius.md },
  registerText: { ...theme.typography.caption, color: theme.colors.primary },
  footer: { flexGrow: 1, justifyContent: "flex-end", paddingHorizontal: 24, paddingTop: 48, paddingBottom: 24 },
  footerText: { ...theme.typography.caption, color: theme.colors.muted, textAlign: "center" },
});
