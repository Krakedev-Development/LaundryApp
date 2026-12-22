import { Children, useRef, useState } from "react";
import type { PromotionTrackProps } from "./PromotionTrack.types";

// A browser scroll container needs no JS responder lock. Nesting two RN web
// ScrollViews lets them both claim a diagonal touch, producing responder rejection.
export function PromotionTrack({ children, interval, gap, endPadding, onOffsetChange }: PromotionTrackProps) {
  const drag = useRef<{ id: number; x: number; y: number; offset: number; moved: boolean } | undefined>(undefined);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const finishDrag = (element: HTMLDivElement) => {
    if (!drag.current) return;
    const moved = drag.current.moved;
    drag.current = undefined;
    setDragging(false);
    if (moved) {
      // Restore snapping after the browser has applied the drag's final offset.
      requestAnimationFrame(() => element.scrollTo({ left: Math.round(element.scrollLeft / interval) * interval, behavior: "smooth" }));
    }
  };
  return <div
    role="region"
    aria-label="Promociones disponibles"
    tabIndex={0}
    onScroll={event => onOffsetChange(event.currentTarget.scrollLeft)}
    onDragStart={event => event.preventDefault()}
    onPointerDown={event => {
      suppressClick.current = false;
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: event.currentTarget.scrollLeft, moved: false };
    }}
    onPointerMove={event => {
      const gesture = drag.current;
      if (!gesture || gesture.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.moved) {
        if (Math.abs(dx) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) { drag.current = undefined; return; }
        gesture.moved = true;
        suppressClick.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
        event.currentTarget.style.scrollSnapType = "none";
      }
      event.preventDefault();
      event.currentTarget.scrollLeft = gesture.offset - dx;
    }}
    onPointerUp={event => finishDrag(event.currentTarget)}
    onPointerCancel={event => finishDrag(event.currentTarget)}
    onLostPointerCapture={event => finishDrag(event.currentTarget)}
    onClickCapture={event => {
      if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; }
    }}
    style={{
      display: "flex",
      flexDirection: "row",
      width: "100%",
      minWidth: 0,
      boxSizing: "border-box",
      paddingRight: endPadding,
      overflowX: "auto",
      overflowY: "hidden",
      gap,
      scrollSnapType: dragging ? "none" : "x mandatory",
      cursor: dragging ? "grabbing" : "grab",
      userSelect: "none",
      scrollbarWidth: "none",
      overscrollBehaviorX: "contain",
      touchAction: "pan-x pan-y pinch-zoom",
    }}
  >
    {Children.map(children, child => <div style={{ flex: "0 0 auto", scrollSnapAlign: "start" }}>{child}</div>)}
  </div>;
}
