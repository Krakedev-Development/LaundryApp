import { theme, type Palette } from "./tokens";

/** Glacier + Pistachio. Navigation, motion and layout contracts stay current. */
export const contentColors: Palette = {
  ...theme.colors,
};

export const contentTheme = {
  ...theme,
  colors: contentColors,
  spacing: { ...theme.spacing, screen: 16, sm: 8 },
  radius: { ...theme.radius, lg: 12 },
  typography: {
    ...theme.typography,
    display: { fontSize: 28, lineHeight: 36, fontWeight: "700" as const },
    title: { fontSize: 22, lineHeight: 29, fontWeight: "700" as const },
    section: { fontSize: 17, lineHeight: 24, fontWeight: "700" as const },
    body: { fontSize: 14, lineHeight: 21, fontWeight: "400" as const },
    secondary: { fontSize: 12, lineHeight: 18, fontWeight: "400" as const },
    caption: { fontSize: 12, lineHeight: 18, fontWeight: "500" as const },
    button: { fontSize: 16, lineHeight: 22, fontWeight: "700" as const },
  },
  shadow: {
    subtle: {
      shadowColor: "#0A1F44",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
  },
  accent: {
    limeSoft: "#F3FBE6",
    limeInk: "#2E5D2C",
    aquaSoft: "#EAF6FF",
    purple: "#7C3AED",
    purpleSoft: "#EDE9FE",
    complete: "#55657F",
    completeSoft: "#EAF1F8",
  },
};
