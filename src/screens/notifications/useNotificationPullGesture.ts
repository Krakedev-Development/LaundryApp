import type { RefObject } from "react";
import type { FlatList } from "react-native";
import type { NotificationItem } from "../../domain/models";

export function useNotificationPullGesture(
  _list: RefObject<FlatList<NotificationItem> | null>,
  _refresh: () => Promise<void>,
  _disabled: boolean,
): number {
  // Native FlatList supplies its own RefreshControl.
  return 0;
}
