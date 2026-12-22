import type { ReactNode } from "react";

export type PromotionTrackProps = {
  children: ReactNode;
  interval: number;
  gap: number;
  onOffsetChange(offset: number): void;
};
