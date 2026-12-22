import { View } from "react-native";
import { contentTheme } from "../../design-system/classic";
import { SearchField, useSearch } from "../../components/presentation";
import { OrderList } from "../../components/OrderList";
import { useEffect, useState } from "react";
import { orderService } from "../../services/orders/orderService";
import { Page } from "../../components/Page";
import { IconButton } from "../../components/ui";
import { useApp } from "../../store/AppProvider";
import { visibleOrders } from "../../domain/repository";
import {
  modeLabels,
  statusLabels,
  terminalStatuses,
  type Mode,
} from "../../domain/models";
import { useLaundryNavigation } from "../../navigation/useLaundryNavigation";
import { OrdersHeader } from "../../widgets/client-orders/OrdersHeader";
import { OrderModeFilter } from "../../features/orders/ui/OrderModeFilter";

export function ClientOrdersScreen() {
  const navigation = useLaundryNavigation(),
    { state, execute } = useApp();
  useEffect(() => {
    let active = true;
    void orderService
      .listOrders()
      .then((backendOrders) => {
        if (!active || !backendOrders?.length) return;
        execute((repo) => repo.syncOrdersFromApi(backendOrders));
      })
      .catch(() => {
        // Fallback to local state orders
      });
    return () => {
      active = false;
    };
  }, []);
  const [history, setHistory] = useState(false),
    [mode, setMode] = useState<Mode | "ALL">("ALL"),
    [search, setSearch] = useState(""),
    [filters, setFilters] = useState(false);
  const query = useSearch(search);
  const orders = visibleOrders(state).filter(
    (o) =>
      terminalStatuses.includes(o.status) === history &&
      (mode === "ALL" || o.fulfillmentPlan.mode === mode) &&
      (
        o.id +
        " " +
        modeLabels[o.fulfillmentPlan.mode] +
        " " +
        statusLabels[o.status]
      )
        .toLocaleLowerCase()
        .includes(query),
  );
  return (
    <Page
      scroll={false}
      header={
        <View
          style={{
            paddingHorizontal: contentTheme.spacing.screen,
            paddingVertical: 8,
            backgroundColor: contentTheme.colors.background,
          }}
        >
          <OrdersHeader history={history} onHistoryChange={setHistory} />
        </View>
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Buscar solicitudes"
          />
        </View>
        <View
          style={{
            borderRadius: 12,
            backgroundColor:
              mode === "ALL"
                ? contentTheme.colors.surface
                : contentTheme.colors.soft,
            borderWidth: 1,
            borderColor:
              mode === "ALL"
                ? contentTheme.colors.divider
                : contentTheme.colors.primary,
          }}
        >
          <IconButton
            label={
              mode === "ALL"
                ? "Filtrar modalidad"
                : "Filtrar modalidad: " + modeLabels[mode]
            }
            icon="options-outline"
            onPress={() => setFilters(true)}
          />
        </View>
      </View>
      <OrderList
        orders={orders}
        appearance="orders"
        onDetail={(o) =>
          navigation.navigate("ClientOrderDetail", { orderId: o.id })
        }
        onTrack={(o) =>
          navigation.navigate("ClientTracking", { orderId: o.id })
        }
        onClear={() => {
          setSearch("");
          setMode("ALL");
        }}
      />
      <OrderModeFilter
        mode={mode}
        visible={filters}
        onChange={setMode}
        onClose={() => setFilters(false)}
      />
    </Page>
  );
}
