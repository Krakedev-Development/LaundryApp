import { useEffect, useRef } from "react";
import { Animated, Platform } from "react-native";
import { LoginForm } from "../../features/auth/ui/LoginForm";
import { useApp } from "../../store/AppProvider";
import { useLaundryNavigation } from "../../navigation/useLaundryNavigation";
import { authService } from "../../services/auth/authService";
import { syncFullCatalog } from "../../services/catalog/catalogService";
import { useReducedMotion } from "../../design-system/MotionProvider";
import {
  runClientLogin,
  useTransitionPhase,
} from "../../design-system/motion/transitionStore";

export function LoginScreen() {
  const { execute } = useApp();
  const navigation = useLaundryNavigation();
  const reduced = useReducedMotion();
  const phase = useTransitionPhase();
  const sink = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const hidden =
      phase === "login-enter" || phase === "login-wash" || phase === "login-exit";
    Animated.timing(sink, {
      toValue: hidden ? 1 : 0,
      duration: reduced ? 0 : 420,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [phase, reduced, sink]);

  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: sink.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0],
        }),
        transform: [
          {
            scale: sink.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 0.18],
            }),
          },
          {
            translateY: sink.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 36],
            }),
          },
        ],
      }}
    >
      <LoginForm
        onLogin={async (email, hash, password) => {
          await runClientLogin(
            async () => {
              const response = await authService.login({ email, password });
              await syncFullCatalog(response.tokens.accessToken);
              return response;
            },
            (response) => {
              // El estado de verificación lo informa el servidor.
              execute((repo) => repo.authenticateFromApi(response.user, hash));
            },
            !reduced,
          );
        }}
        onRegister={() => navigation.navigate("RegisterStep1")}
        onForgotPassword={() => navigation.navigate("ForgotPassword")}
      />
    </Animated.View>
  );
}
