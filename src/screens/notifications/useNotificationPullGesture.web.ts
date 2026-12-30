import { useEffect, useRef, useState, type RefObject } from "react";
import type { FlatList } from "react-native";
import type { NotificationItem } from "../../domain/models";

const THRESHOLD = 72;

/** React Native Web's RefreshControl is a placeholder; observe the actual scroll element. */
export function useNotificationPullGesture(
  list: RefObject<FlatList<NotificationItem> | null>,
  refresh: () => Promise<void>,
  disabled: boolean,
): number {
  const [progress, setProgress] = useState(0);
  const latest = useRef({ refresh, disabled });
  latest.current = { refresh, disabled };
  useEffect(() => {
    const element = list.current?.getScrollableNode();
    if (!(element instanceof HTMLElement)) return;
    let gesture: { x: number; y: number; distance: number } | undefined;
    let suppressClick = false;
    const start = (x: number, y: number) => {
      suppressClick = false;
      gesture = !latest.current.disabled && element.scrollTop <= 0 ? { x, y, distance: 0 } : undefined;
    };
    const move = (event: Event, x: number, y: number) => {
      if (!gesture || latest.current.disabled) return;
      const dy = y - gesture.y, dx = x - gesture.x;
      if (dy < -8 || Math.abs(dx) > Math.max(12, Math.abs(dy))) {
        gesture = undefined; setProgress(0); return;
      }
      if (dy > 8 && element.scrollTop <= 0) {
        if (event.cancelable) event.preventDefault();
        suppressClick = true;
        gesture.distance = dy;
        setProgress(Math.min(dy / THRESHOLD, 1));
      }
    };
    const finish = () => {
      const ready = gesture && gesture.distance >= THRESHOLD;
      gesture = undefined; setProgress(0);
      if (ready && !latest.current.disabled) void latest.current.refresh();
    };
    const cancel = () => { gesture = undefined; setProgress(0); };
    const touchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) { cancel(); return; }
      start(event.touches[0].clientX, event.touches[0].clientY);
    };
    const touchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) { cancel(); return; }
      move(event, event.touches[0].clientX, event.touches[0].clientY);
    };
    const pointerStart = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button === 0) start(event.clientX, event.clientY);
    };
    const pointerMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse") move(event, event.clientX, event.clientY);
    };
    const pointerEnd = (event: PointerEvent) => { if (event.pointerType === "mouse") finish(); };
    const click = (event: MouseEvent) => {
      if (suppressClick) { event.preventDefault(); event.stopPropagation(); suppressClick = false; }
    };
    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchmove", touchMove, { passive: false });
    element.addEventListener("touchend", finish);
    element.addEventListener("touchcancel", cancel);
    element.addEventListener("pointerdown", pointerStart);
    element.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", pointerEnd);
    window.addEventListener("pointercancel", cancel);
    element.addEventListener("click", click, true);
    return () => {
      element.removeEventListener("touchstart", touchStart);
      element.removeEventListener("touchmove", touchMove);
      element.removeEventListener("touchend", finish);
      element.removeEventListener("touchcancel", cancel);
      element.removeEventListener("pointerdown", pointerStart);
      element.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", pointerEnd);
      window.removeEventListener("pointercancel", cancel);
      element.removeEventListener("click", click, true);
    };
  }, [list]);
  return progress;
}
