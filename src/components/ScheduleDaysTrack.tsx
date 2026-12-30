import { useEffect, useRef } from "react";
import { ScrollView, type ScrollViewInstance } from "react-native";
import type { ScheduleDaysTrackProps } from "./ScheduleDaysTrack.types";

export function ScheduleDaysTrack({ children, itemWidth, viewportWidth, selectedIndex }: ScheduleDaysTrackProps) {
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (viewportWidth > 0 && selectedIndex >= 0) scroll.current?.scrollTo({
      x: Math.max(0, selectedIndex * (itemWidth + 12) - (viewportWidth - itemWidth) / 2),
      animated: false,
    });
  }, [selectedIndex, itemWidth, viewportWidth]);
  return <ScrollView
    ref={scroll}
    horizontal
    showsHorizontalScrollIndicator={false}
    snapToInterval={itemWidth + 12}
    snapToAlignment="start"
    decelerationRate="fast"
    disableIntervalMomentum
    nestedScrollEnabled
    contentContainerStyle={{ gap: 12 }}
  >{children}</ScrollView>;
}
