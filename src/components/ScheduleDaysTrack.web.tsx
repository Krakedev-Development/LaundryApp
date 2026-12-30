import { Children, useEffect, useRef, useState } from "react";
import type { ScheduleDaysTrackProps } from "./ScheduleDaysTrack.types";

// Browser scrolling avoids competing responders with the sheet's vertical ScrollView.
export function ScheduleDaysTrack({ children, itemWidth, viewportWidth, selectedIndex }: ScheduleDaysTrackProps) {
  const track = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; offset: number } | undefined>(undefined);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const interval = itemWidth + 12;
  useEffect(() => {
    if (viewportWidth > 0 && selectedIndex >= 0) track.current?.scrollTo({
      left: Math.max(0, selectedIndex * interval - (viewportWidth - itemWidth) / 2),
    });
  }, [selectedIndex, interval, viewportWidth]);
  const finish = () => {
    if (!gesture.current) return;
    gesture.current = undefined;
    setDragging(false);
    if (suppressClick.current) requestAnimationFrame(() => {
      const element = track.current;
      if (element) element.scrollTo({ left: Math.round(element.scrollLeft / interval) * interval, behavior: "smooth" });
    });
  };
  return <div
    ref={track}
    data-testid="schedule-days-track"
    onDragStart={event => event.preventDefault()}
    onPointerDown={event => {
      suppressClick.current = false;
      if (event.pointerType === "mouse" && event.button === 0) {
        gesture.current = { x: event.clientX, y: event.clientY, offset: event.currentTarget.scrollLeft };
      }
    }}
    onPointerMove={event => {
      const current = gesture.current;
      if (!current) return;
      const dx = event.clientX - current.x, dy = event.clientY - current.y;
      if (!suppressClick.current && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        suppressClick.current = true;
        setDragging(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      if (suppressClick.current) {
        event.preventDefault();
        event.currentTarget.scrollLeft = current.offset - dx;
      }
    }}
    onPointerUp={finish}
    onPointerCancel={finish}
    onLostPointerCapture={finish}
    onClickCapture={event => {
      if (suppressClick.current) {
        event.preventDefault(); event.stopPropagation(); suppressClick.current = false;
      }
    }}
    style={{
      display: "flex", flexDirection: "row", gap: 12, width: "100%", minWidth: 0,
      overflowX: "auto", overflowY: "hidden", scrollbarWidth: "none",
      scrollSnapType: dragging ? "none" : "x mandatory", overscrollBehaviorX: "contain",
      touchAction: "pan-x pan-y pinch-zoom", cursor: dragging ? "grabbing" : "grab", userSelect: "none",
    }}
  >{Children.map(children, child => <div style={{ flex: "0 0 auto", scrollSnapAlign: "start" }}>{child}</div>)}</div>;
}
