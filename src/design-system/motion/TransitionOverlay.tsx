import { useEffect, useRef } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";
import { theme } from "../tokens";
import { useReducedMotion } from "../MotionProvider";
import { BubbleField } from "./BubbleField";
import {
  transitionBlocksTouches,
  useTransitionPhase,
} from "./transitionStore";
import { WasherMark } from "./WasherMark";

export function TransitionOverlay() {
  const phase = useTransitionPhase();
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const login =
    phase === "login-enter" ||
    phase === "login-wash" ||
    phase === "login-reject" ||
    phase === "login-exit";
  const logout = phase === "logout-cover" || phase === "logout-reveal";
  const visible = login || logout;

  useEffect(() => {
    const show = phase === "login-enter" || phase === "login-wash" || phase === "login-reject" || phase === "logout-cover";
    const hide = phase === "idle" || phase === "login-exit" || phase === "logout-reveal";
    Animated.timing(opacity, {
      toValue: show ? 1 : hide ? 0 : 0,
      duration: reduced ? 0 : phase === "login-enter" ? 280 : 280,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [opacity, phase, reduced]);

  if (!visible) return null;

  const caption =
    phase === "login-reject"
      ? "No se pudo entrar"
      : phase === "login-exit"
        ? "Listo"
        : logout
          ? "Cerrando sesión…"
          : "Lavando tu acceso…";

  return (
    <View
      pointerEvents={transitionBlocksTouches(phase) ? "auto" : "none"}
      style={styles.layer}
      accessibilityLiveRegion="polite"
    >
      {logout ? <BubbleField active={logout} /> : null}
      {login ? (
        <Animated.View
          style={[
            styles.loginStage,
            {
              opacity,
              backgroundColor:
                phase === "login-enter" ? "transparent" : theme.colors.background,
            },
          ]}
        >
          <WasherMark
            size={148}
            washing={phase === "login-wash" || phase === "login-enter"}
            rejected={phase === "login-reject"}
          />
          <Text style={styles.caption}>{caption}</Text>
        </Animated.View>
      ) : (
        <Text style={styles.logoutCaption}>{caption}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  loginStage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  caption: {
    color: theme.colors.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  logoutCaption: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
  },
});
