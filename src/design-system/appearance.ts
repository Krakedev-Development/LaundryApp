import { Appearance, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export function enforceLightAppearance() {
  void AsyncStorage.removeItem("laundry.map-theme-mode.v1").catch(() => {});
  if (Platform.OS === "web") {
    if (typeof document !== "undefined") {
      document.documentElement.style.colorScheme = "light";
      document.body.style.colorScheme = "light";
    }
  } else {
    Appearance.setColorScheme("light");
  }
}
