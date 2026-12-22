import { ScrollView } from "react-native";
import type { PromotionTrackProps } from "./PromotionTrack.types";

export function PromotionTrack({ children, interval, gap, endPadding, onOffsetChange }: PromotionTrackProps) {
  return <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    snapToInterval={interval}
    snapToAlignment="start"
    decelerationRate="fast"
    disableIntervalMomentum
    onScroll={event => onOffsetChange(event.nativeEvent.contentOffset.x)}
    scrollEventThrottle={32}
    contentContainerStyle={{ gap, paddingRight: endPadding }}
  >{children}</ScrollView>;
}
