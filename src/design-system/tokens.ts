import { Platform } from "react-native";

const brand = {
  primary: "#0D3E7C",
  dark: "#0A1F44",
  lime: "#8FCF6A",
  aqua: "#1579E6",
};
export const lightColors = {
  ...brand,
  vividBlue: "#1579E6",
  softBlue: "#5BAFF9",
  paleBlue: "#B9DEFF",
  pistachio: "#8FCF6A",
  onPistachio: "#0A1F44",
  greenText: "#2E5D2C",
  greenSurface: "#F3FBE6",
  greenBorder: "#C7E9A5",
  surfaceLow: "#F1F5FA",
  background: "#F8FAFC",
  surface: "#FFFFFF",
  soft: "#EAF6FF",
  border: "#DFE2EE",
  divider: "#EAF1F8",
  text: "#0A1F44",
  muted: "#434750",
  disabled: "#8D909B",
  danger: "#BA1A1A",
  dangerSoft: "#FFF0F2",
  success: "#2E7D5B",
  successSoft: "#ECFAF3",
  warning: "#87500D",
  warningSoft: "#FFF5DE",
  info: "#0D3E7C",
  infoSoft: "#EAF6FF",
  overlay: "#0A1F4466",
  onPrimary: "#FFFFFF",
  skeleton: "#DCE6F1",
  focus: "#1579E6",
  transparent: "transparent",
};
export const fonts = {
  display: Platform.select({
    web: '"Red Hat Display", system-ui, -apple-system, sans-serif',
    default: undefined,
  }),
  body: Platform.select({
    web: '"Radio Canada Big", system-ui, -apple-system, sans-serif',
    default: undefined,
  }),
  mono: Platform.select({
    web: '"Red Hat Mono", ui-monospace, monospace',
    ios: "Menlo",
    android: "monospace",
    default: "monospace",
  }),
};
export type Palette = { [K in keyof typeof lightColors]: string };
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  huge: 40,
  screen: 20,
};
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };
export const typography = {
  display: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, fontWeight: "700" as const, letterSpacing: -0.25 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, fontWeight: "700" as const, letterSpacing: -0.25 },
  section: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, fontWeight: "700" as const },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, fontWeight: "400" as const },
  secondary: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, fontWeight: "600" as const },
  button: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, fontWeight: "700" as const },
  mono: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, fontWeight: "600" as const, fontVariant: ["tabular-nums"] as ("tabular-nums")[] },
};
export const motion = {
  fast: 140,
  normal: 220,
  screen: 280,
  sheet: 300,
  search: 250,
  toast: 6000,
};
export const opacity = { disabled: 0.55, pressed: 0.8 };
export const layout = {
  touch: 48,
  button: 52,
  maxWidth: 780,
  sheetMaxWidth: 600,
  drawerMaxWidth: 340,
  logoWidth: 136,
  logoHeight: 35,
  map: 320,
  mapCompact: 260,
  qr: 168,
};
export const shadow = {
  subtle: {
    shadowColor: "#0A1F44",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
};
export const zIndex = { content: 0, feedback: 10, overlay: 20 };
export const theme = {
  colors: lightColors,
  spacing,
  radius,
  typography,
  motion,
  opacity,
  layout,
  shadow,
  zIndex,
};
