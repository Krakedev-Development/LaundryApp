import type { ReactNode } from "react";

export interface ScheduleDaysTrackProps {
  children: ReactNode;
  itemWidth: number;
  viewportWidth: number;
  selectedIndex: number;
}
