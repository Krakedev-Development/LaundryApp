import type { OrderIncidentsData } from "../features/orders/model/useOrderIncidents";
import { contentColors } from "./ui";
import { useEffect, useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { Badge, Body, Button, Card, Icon, Title } from "./ui";
import { money } from "../domain/models";
import {
  fetchIncidentPhotoBlobUrl,
  type OrderIncident,
} from "../services/incidents/incidentsService";

const STATUS_LABEL: Record<OrderIncident["status"], string> = {
  OPEN: "Abierta",
  IN_REVIEW: "En revisión",
  RESOLVED: "Resuelta",
  CLOSED: "Cerrada",
};

function IncidentPhotoGallery({ incident }: { incident: OrderIncident }) {
  const [uris, setUris] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [retry, setRetry] = useState(0);
  const photos = incident.photos ?? [];
  const photoIds = photos.map(photo => photo.id).join(":");

  useEffect(() => {
    let alive = true;
    setLoaded(false);
    const blobUrls: string[] = [];
    if (photos.length === 0) return;

    void Promise.all(
      photos.map(async (photo) => {
        try {
          const uri = await fetchIncidentPhotoBlobUrl(incident.id, photo.id);
          if (uri.startsWith("blob:")) blobUrls.push(uri);
          return [photo.id, uri] as const;
        } catch {
          return null;
        }
      }),
    ).then((entries) => {
      if (!alive) {
        for (const u of blobUrls) URL.revokeObjectURL(u);
        return;
      }
      const next: Record<string, string> = {};
      for (const entry of entries) {
        if (entry) next[entry[0]] = entry[1];
      }
      setUris(next);
      setLoaded(true);
    });

    return () => {
      alive = false;
      for (const u of blobUrls) URL.revokeObjectURL(u);
    };
  }, [incident.id, photoIds, retry]);

  if (photos.length === 0) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {photos.map((photo) =>
          uris[photo.id] ? (
            <Image
              key={photo.id}
              source={{ uri: uris[photo.id] }}
              style={{ width: 112, height: 84, borderRadius: 10, backgroundColor: contentColors.border }}
              resizeMode="cover"
            />
          ) : (
            <View
              key={photo.id}
              style={{
                width: 112,
                height: 84,
                borderRadius: 10,
                backgroundColor: contentColors.soft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Body muted>{loaded ? "Imagen no disponible" : "Cargando..."}</Body>
            </View>
          ),
        )}
      </View>
      {loaded && photos.some(photo => !uris[photo.id]) ? <Button label="Reintentar fotos" secondary onPress={() => setRetry(v => v + 1)} /> : null}
    </ScrollView>
  );
}

export function ServerOrderIncidents({ data, onOpenChat }: { data: OrderIncidentsData; onOpenChat(): void }) {
  const incidents = data.items;
  if (!incidents.length) return <View style={{ gap: 12 }}>
    <Body>{data.error || (data.loading ? "Consultando incidencias..." : "No hay incidencias registradas.")}</Body>
    {data.error ? <Button label="Actualizar incidencias" secondary onPress={() => void data.refresh()} /> : null}
  </View>;
  return (
    <Card style={{ gap: 12, borderColor: "#FCD34D", backgroundColor: "#FFFBEB" }}>
      {data.error ? <><Body>{data.error}</Body><Button label="Actualizar incidencias" secondary onPress={() => void data.refresh()} /></> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="alert-circle-outline" size={18} color={contentColors.warning} />
        <Title>Incidencias registradas ({incidents.length})</Title>
      </View>

      {incidents.map((inc) => (
        <View
          key={inc.id}
          style={{
            gap: 6,
            padding: 10,
            borderRadius: 10,
            backgroundColor: contentColors.surface,
            borderWidth: 1,
            borderColor: contentColors.warningSoft,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Badge>{STATUS_LABEL[inc.status] ?? inc.status}</Badge>
          </View>
          <Body>{inc.description}</Body>

          <IncidentPhotoGallery incident={inc} />

          {(inc.adjustments?.length ?? 0) > 0 && (
            <View style={{ gap: 4, marginTop: 4 }}>
              {inc.adjustments!.map((adj) => (
                <Body key={adj.id} style={{ color: adj.status === "APPROVED" ? contentColors.success : adj.status === "REJECTED" ? contentColors.danger : contentColors.warning }}>
                  {adj.status === "APPROVED" ? "Ajuste aplicado" : adj.status === "REJECTED" ? "Ajuste rechazado" : "Ajuste pendiente"}: {adj.customerMessage} ({Number(adj.amountDifference) > 0 ? "+" : ""}{money(Number(adj.amountDifference))})
                </Body>
              ))}
            </View>
          )}

          {inc.resolution ? (
            <Body muted>Resolución: {inc.resolution}</Body>
          ) : null}
        </View>
      ))}

      <Button
        label="Chatear con la sede sobre esta incidencia"
        secondary
        icon="chatbubble-ellipses-outline"
        onPress={onOpenChat}
      />
    </Card>
  );
}
