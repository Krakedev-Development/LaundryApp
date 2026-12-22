import type { ReactNode } from "react";

export type PromotionTrackProps = {
  children: ReactNode;
  interval: number;
  gap: number;
  endPadding: number;
  onOffsetChange(offset: number): void;
};
