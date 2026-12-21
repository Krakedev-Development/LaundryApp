import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Platform, useWindowDimensions, View } from "react-native";
import { theme } from "../tokens";

const COUNT = 72;

type Bubble = {
  left: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  tint: string;
};

export function BubbleField({ active }: { active: boolean }) {
  const { width, height } = useWindowDimensions();
  const progress = useRef(
    Array.from({ length: COUNT }, () => new Animated.Value(0)),
  ).current;
  const bubbles = useMemo<Bubble[]>(
    () =>
      Array.from({ length: COUNT }, (_, index) => ({
        left: ((index * 47) % 100) / 100,
        size: 8 + (index % 7) * 3,
        delay: (index % 12) * 40,
        duration: 780 + (index % 5) * 90,
        drift: ((index % 9) - 4) * 8,
        tint: index % 3 === 0 ? theme.colors.lime : index % 3 === 1 ? "#5BAFF9" : theme.colors.aqua,
      })),
    [],
  );

  useEffect(() => {
    if (!active) {
      progress.forEach((value) => value.setValue(0));
      return;
    }
    const animations = progress.map((value, index) =>
      Animated.timing(value, {
        toValue: 1,
        duration: bubbles[index].duration,
        delay: bubbles[index].delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    Animated.parallel(animations).start();
    return () => animations.forEach((animation) => animation.stop());
  }, [active, bubbles, progress]);

  if (!active) return null;

  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
      {bubbles.map((bubble, index) => {
        const travel = progress[index].interpolate({
          inputRange: [0, 1],
          outputRange: [height + 24, -40],
        });
        const shift = progress[index].interpolate({
          inputRange: [0, 1],
          outputRange: [0, bubble.drift],
        });
        return (
          <Animated.View
            key={index}
            style={{
              position: "absolute",
              left: bubble.left * Math.max(width - bubble.size, 1),
              width: bubble.size,
              height: bubble.size,
              borderRadius: bubble.size / 2,
              borderWidth: 1.5,
              borderColor: bubble.tint,
              backgroundColor: "rgba(234, 246, 255, 0.35)",
              opacity: progress[index].interpolate({
                inputRange: [0, 0.15, 0.85, 1],
                outputRange: [0, 0.95, 0.9, 0],
              }),
              transform: [{ translateY: travel }, { translateX: shift }],
            }}
          />
        );
      })}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: height * 0.28,
          backgroundColor: "rgba(19, 111, 216, 0.18)",
        }}
      />
    </View>
  );
}
