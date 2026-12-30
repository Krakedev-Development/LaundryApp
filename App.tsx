import { View } from "react-native";
import { enforceLightAppearance } from "./src/design-system/appearance";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AppProvider } from "./src/store/AppProvider";
import { MotionProvider } from "./src/design-system/MotionProvider";
import { TransitionOverlay } from "./src/design-system/motion/TransitionOverlay";
import { AppNavigation } from "./src/navigation/AppNavigation";
enforceLightAppearance();

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <MotionProvider>
        <AppProvider>
          <View style={{ flex: 1 }}>
            <AppNavigation />
            <TransitionOverlay />
          </View>
        </AppProvider>
      </MotionProvider>
    </SafeAreaProvider>
  );
}
