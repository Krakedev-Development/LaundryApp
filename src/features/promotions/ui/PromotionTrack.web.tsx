import { Children } from "react";
import type { PromotionTrackProps } from "./PromotionTrack.types";

// A browser scroll container needs no JS responder lock. Nesting two RN web
// ScrollViews lets them both claim a diagonal touch, producing responder rejection.
export function PromotionTrack({ children, gap, onOffsetChange }: PromotionTrackProps) {
  return <div
    role="region"
    aria-label="Promociones disponibles"
    tabIndex={0}
    onScroll={event => onOffsetChange(event.currentTarget.scrollLeft)}
    style={{
      display: "flex",
      flexDirection: "row",
      width: "100%",
      minWidth: 0,
      overflowX: "auto",
      overflowY: "hidden",
      gap,
      scrollSnapType: "x mandatory",
      scrollbarWidth: "none",
      overscrollBehaviorX: "contain",
      touchAction: "pan-x pan-y pinch-zoom",
    }}
  >
    {Children.map(children, child => <div style={{ flex: "0 0 auto", scrollSnapAlign: "start" }}>{child}</div>)}
  </div>;
}
