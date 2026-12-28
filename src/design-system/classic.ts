import { fonts, theme, type Palette } from "./tokens";

/** Stitch CFL Laundry Clean & Fresh (Glacier + Pistachio). */
export const contentColors: Palette = {
  ...theme.colors,
};

export const contentTheme = {
  ...theme,
  fonts,
  colors: contentColors,
  spacing: { ...theme.spacing, screen: 16, sm: 8 },
  radius: { ...theme.radius, lg: 16, xl: 24 },
  typography: {
    ...theme.typography,
    display: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, fontWeight: "700" as const, letterSpacing: -0.25 },
    title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, fontWeight: "700" as const, letterSpacing: -0.2 },
    section: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, fontWeight: "700" as const },
    body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
    secondary: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
    caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, fontWeight: "600" as const },
    button: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20, fontWeight: "700" as const },
    mono: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, fontWeight: "600" as const, fontVariant: ["tabular-nums"] as ("tabular-nums")[] },
  },
  shadow: {
    subtle: {
      shadowColor: "#0A1F44",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
      elevation: 2,
    },
  },
  accent: {
    limeSoft: "#F3FBE6",
    limeBorder: "#C7E9A5",
    limeInk: "#2E5D2C",
    aquaSoft: "#EAF6FF",
    surfaceLow: "#F1F5FA",
    purple: "#7C3AED",
    purpleSoft: "#EDE9FE",
    complete: "#434750",
    completeSoft: "#F1F5FA",
  },
};
