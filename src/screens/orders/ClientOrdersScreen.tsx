import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { OrderList } from "../../components/OrderList";
import { useEffect, useState } from "react";
import { orderService } from "../../services/orders/orderService";
import { Page } from "../../components/Page";
import { Icon } from "../../components/ui";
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
import { useSearch } from "../../components/presentation";
import { tactile } from "../../design-system/interaction";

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

  const allOrders = visibleOrders(state);
  const activeCount = allOrders.filter((o) => !terminalStatuses.includes(o.status)).length;
  const historyCount = allOrders.filter((o) => terminalStatuses.includes(o.status)).length;

  const orders = allOrders.filter(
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
      headerTitle="Mis pedidos"
      headerBottom={
        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <Icon name="search-outline" size={18} color="#434750" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar por código o servicio"
              placeholderTextColor="#64748B"
              style={styles.searchInput}
              returnKeyType="search"
              accessibilityLabel="Buscar solicitudes"
            />
            {search.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                onPress={() => setSearch("")}
                hitSlop={8}
              >
                <Icon name="close-circle" size={18} color="#8D909B" />
              </Pressable>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              mode === "ALL"
                ? "Filtrar modalidad"
                : "Filtrar modalidad: " + modeLabels[mode]
            }
            onPress={() => {
              tactile("selection");
              setFilters(true);
            }}
            style={({ pressed }) => [
              styles.filterBtn,
              mode !== "ALL" && styles.filterBtnActive,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Icon
              name="options-outline"
              size={20}
              color={mode !== "ALL" ? "#0A1F44" : "#FFFFFF"}
            />
          </Pressable>
        </View>
      }
    >
      <OrdersHeader
        history={history}
        onHistoryChange={setHistory}
        activeCount={activeCount}
        historyCount={historyCount}
      />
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
        visible={filters}
        mode={mode}
        onClose={() => setFilters(false)}
        onChange={setMode}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: "#0A1F44",
    paddingVertical: 10,
  },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#133B70",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  filterBtnActive: {
    backgroundColor: "#8FCF6A",
    borderColor: "#8FCF6A",
  },
});
