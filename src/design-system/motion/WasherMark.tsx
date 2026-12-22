import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { theme } from "../tokens";
import { useReducedMotion } from "../MotionProvider";

export function WasherMark({
  size = 128,
  washing = false,
  rejected = false,
}: {
  size?: number;
  washing?: boolean;
  rejected?: boolean;
}) {
  const reduced = useReducedMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    spin.stopAnimation();
    spin.setValue(0);
    if (!washing || reduced) return;
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1050,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, spin, washing]);

  useEffect(() => {
    if (!rejected || reduced) {
      shake.setValue(0);
      return;
    }
    const animation = Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 70, useNativeDriver: Platform.OS !== "web" }),
      Animated.timing(shake, { toValue: -1, duration: 70, useNativeDriver: Platform.OS !== "web" }),
      Animated.timing(shake, { toValue: 1, duration: 70, useNativeDriver: Platform.OS !== "web" }),
      Animated.timing(shake, { toValue: 0, duration: 70, useNativeDriver: Platform.OS !== "web" }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [rejected, reduced, shake]);

  const height = Math.round(size * 1.28);
  const swirl = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });
  const drum = size * 0.42;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height,
        transform: [
          {
            translateX: shake.interpolate({
              inputRange: [-1, 1],
              outputRange: [-7, 7],
            }),
          },
        ],
      }}
    >
      <Svg width={size} height={height} viewBox="0 0 160 210">
        <Rect x="16" y="22" width="126" height="168" rx="7" fill="#F6F9FC" />
        <Path
          d="M30 19 H145 V172"
          fill="none"
          stroke={theme.colors.primary}
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M13 42 V193 H132"
          fill="none"
          stroke={theme.colors.primary}
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx="122" cy="40" r="4.5" fill="#7A7F87" />
        <Path
          d="M20 40 C20 26 33 17 49 18 C49 33 39 44 20 40 Z"
          fill={theme.colors.lime}
          stroke="#5B8F43"
          strokeWidth="1.2"
        />
        <Path
          d="M23 38 C30 33 38 27 46 21"
          fill="none"
          stroke="#2E5D2C"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <Circle cx="80" cy="112" r="46" fill="#F8FBFE" />
        <Circle cx="80" cy="112" r="34" fill={washing ? "#D3EBFF" : "#EAF6FF"} />
        {washing ? (
          <Path
            d="M48 118 Q64 110 80 118 T112 118 V146 H48 Z"
            fill={theme.colors.aqua}
            opacity="0.55"
          />
        ) : null}
        <Circle
          cx="80"
          cy="112"
          r="42"
          fill="none"
          stroke={theme.colors.primary}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray="228 36"
          transform="rotate(-38 80 112)"
        />
        <Path
          d="M58 98 A24 24 0 0 1 74 84"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.75"
        />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: (size - drum) / 2,
          top: height * (112 / 210) - drum / 2,
          width: drum,
          height: drum,
          opacity: washing ? 1 : 0.35,
          transform: [{ rotate: swirl }],
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: drum / 2,
            borderWidth: 3,
            borderColor: theme.colors.aqua,
            borderTopColor: "transparent",
            borderLeftColor: "transparent",
          }}
        />
      </Animated.View>
    </Animated.View>
  );
}
