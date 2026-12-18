import { useMemo } from "react";
import { SectionList, View } from "react-native";
import { Page } from "../../../components/Page";
import { contentColors, Body, Button  } from "../../../components/ui";
import { useApp } from "../../../store/AppProvider";
import { visibleOrders } from "../../../domain/repository";
import { useLaundryNavigation } from "../../../navigation/useLaundryNavigation";
import type { ScreenProps } from "../../../navigation/routes";
import { useServerOrderRefresh } from "../model/useServerOrderRefresh";
import { eventDate, recentEvents } from "../model/detailPresentation";
import {
  ActivityRecord,
  RequestDetailHeader,
  detailUI,
} from "./RequestDetailSections";

/** Historial extenso virtualizado, sin listas anidadas dentro de un sheet. */
export function ClientOrderHistoryScreen({
  route,
}: ScreenProps<"ClientOrderHistory">) {
  const { state } = useApp();
  const navigation = useLaundryNavigation();
  const order = visibleOrders(state).find(
    (item) =>
      item.id === route.params.orderId ||
      item.backendId === route.params.orderId,
  );
  const { error, retry } = useServerOrderRefresh(
    order?.backendId,
    20_000,
    false,
  );
  const sections = useMemo(() => {
    const result: { title: string; data: ReturnType<typeof recentEvents> }[] =
      [];
    for (const event of recentEvents(order?.timeline ?? [])) {
      const title = eventDate(event.timestamp, route.params.timezone).day;
      const previous = result[result.length - 1];
      if (previous?.title === title) previous.data.push(event);
      else result.push({ title, data: [event] });
    }
    return result;
  }, [order?.timeline, route.params.timezone]);
  const back = () =>
    navigation.canGoBack()
      ? navigation.goBack()
      : navigation.navigate("ClientOrders");
  return (
    <Page
      scroll={false}
      onBack={back}
      header={
        <RequestDetailHeader
          title="Historial completo"
          backLabel="Volver al detalle"
          id={order?.id ?? ""}
          onBack={back}
        />
      }
    >
      {error ? (
        <View>
          <Body>{error}</Body>
          <Button label="Actualizar historial" secondary onPress={retry} />
        </View>
      ) : null}
      <SectionList
        sections={sections}
        keyExtractor={(event) => event.key}
        initialNumToRender={15}
        stickySectionHeadersEnabled
        accessibilityLabel="Historial completo del pedido"
        ListEmptyComponent={<Body>Aún no hay actividad disponible.</Body>}
        renderSectionHeader={({ section }) => (
          <View style={{ backgroundColor: contentColors.surface, paddingVertical: 10 }}>
            <Body style={{ ...detailUI.small, fontWeight: "600" }}>
              {section.title}
            </Body>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={{ paddingVertical: 10 }}>
            <ActivityRecord
              event={item}
              timezone={route.params.timezone}
              showDay={false}
            />
          </View>
        )}
      />
    </Page>
  );
}
