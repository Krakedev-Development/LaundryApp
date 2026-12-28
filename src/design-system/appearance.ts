import { Appearance, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const GOOGLE_FONTS_ID = "cfl-stitch-fonts";
const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Radio+Canada+Big:wght@400;500;600;700&family=Red+Hat+Display:wght@600;700;800&family=Red+Hat+Mono:wght@500;600;700&display=swap";

export function enforceLightAppearance() {
  void AsyncStorage.removeItem("laundry.map-theme-mode.v1").catch(() => {});
  if (Platform.OS === "web") {
    if (typeof document !== "undefined") {
      document.documentElement.style.colorScheme = "light";
      document.body.style.colorScheme = "light";
      if (!document.getElementById(GOOGLE_FONTS_ID)) {
        const link = document.createElement("link");
        link.id = GOOGLE_FONTS_ID;
        link.rel = "stylesheet";
        link.href = GOOGLE_FONTS_HREF;
        document.head.appendChild(link);
      }
    }
  } else {
    Appearance.setColorScheme("light");
  }
}
