import { BottomSheet, FullScreenOverlay } from "./overlay/OverlayPortal";
import { useIsFocused } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { contentColors, Badge, Body, Button, Card, Icon, Title  } from "./ui";
import { money } from "../domain/models";
import {
  fetchIncidentPhotoBlobUrl,
  listOrderIncidents,
  type OrderIncident,
} from "../services/incidents/incidentsService";

const STATUS_LABEL: Record<OrderIncident["status"], string> = {
  OPEN: "Abierta",
  IN_REVIEW: "En revisión",
  RESOLVED: "Resuelta",
  CLOSED: "Cerrada",
};

function IncidentPhotoGallery({
  incident,
  onPreview,
  retainedUri,
}: {
  incident: OrderIncident;
  onPreview(uri: string): void;
  retainedUri: { current: string | null };
}) {
  const [uris, setUris] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const photos = incident.photos ?? [];

  useEffect(() => {
    let alive = true;
    const blobUrls: string[] = [];
    if (photos.length === 0) return;
    setLoaded(false);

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
      for (const u of blobUrls)
        if (u !== retainedUri.current) URL.revokeObjectURL(u);
    };
  }, [incident.id, photos.map((photo) => photo.id).join(":"), retainedUri]);

  if (photos.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginTop: 4 }}
    >
      <View style={{ flexDirection: "row", gap: 8 }}>
        {photos.map((photo) =>
          uris[photo.id] ? (
            <Pressable
              key={photo.id}
              accessibilityRole="button"
              accessibilityLabel="Ampliar evidencia de incidencia"
              onPress={() => onPreview(uris[photo.id])}
            >
              <Image
                source={{ uri: uris[photo.id] }}
                style={{
                  width: 112,
                  height: 84,
                  borderRadius: 10,
                  backgroundColor: contentColors.border,
                }}
                resizeMode="cover"
              />
            </Pressable>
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
              <Body muted>{loaded ? "Foto no disponible" : "Cargando…"}</Body>
            </View>
          ),
        )}
      </View>
    </ScrollView>
  );
}

export function ServerOrderIncidents({
  orderId,
  onOpenChat,
  compact = false,
  refreshKey,
}: {
  orderId: string;
  onOpenChat: () => void;
  compact?: boolean;
  refreshKey?: number;
}) {
  const focused = useIsFocused();
  const generation = useRef(0);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const retainedUri = useRef<string | null>(null);
  const { height } = useWindowDimensions();
  const showPreview = (uri: string) => {
    retainedUri.current = uri;
    setExpanded(false);
    setPreview(uri);
  };
  const closePreview = () => {
    const uri = retainedUri.current;
    retainedUri.current = null;
    setPreview(null);
    if (uri?.startsWith("blob:")) URL.revokeObjectURL(uri);
    if (compact) setExpanded(true);
  };
  useEffect(
    () => () => {
      if (retainedUri.current?.startsWith("blob:"))
        URL.revokeObjectURL(retainedUri.current);
    },
    [],
  );
  const [incidents, setIncidents] = useState<OrderIncident[]>([]);

  const load = useCallback(async () => {
    const request = ++generation.current;
    try {
      const rows = await listOrderIncidents(orderId);
      if (request !== generation.current) return;
      setIncidents(Array.isArray(rows) ? rows : []);
      setError("");
    } catch {
      if (request === generation.current)
        setError("No pudimos consultar las incidencias. Vuelve a intentarlo.");
    }
  }, [orderId]);

  useEffect(() => {
    if (!focused) return;
    void load();
    return () => {
      ++generation.current;
    };
  }, [focused, load, refreshKey]);

  if (incidents.length === 0)
    return error ? (
      <Card>
        <Body>{error}</Body>
        <Button
          label="Actualizar incidencias"
          secondary
          onPress={() => void load()}
        />
      </Card>
    ) : null;

  return (
    <Card
      style={{
        gap: 12,
        shadowOpacity: 0,
        elevation: 0,
        borderColor: contentColors.border,
        backgroundColor: contentColors.surface,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="alert-circle-outline" size={18} color={contentColors.warning} />
        <Title>Incidencias registradas ({incidents.length})</Title>
      </View>

      {compact ? (
        <>
          <Body muted>
            {
              incidents.filter(
                (item) => item.status === "OPEN" || item.status === "IN_REVIEW",
              ).length
            }{" "}
            abiertas o en revisión
          </Body>
          <Button
            label="Consultar incidencias y evidencias"
            secondary
            onPress={() => setExpanded(true)}
          />
          <BottomSheet
            title="Incidencias y evidencias"
            visible={expanded}
            onClose={() => setExpanded(false)}
          >
            {" "}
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
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Badge>
                    {STATUS_LABEL[inc.status] ?? "Estado no disponible"}
                  </Badge>
                </View>
                <Body>{inc.description}</Body>

                <IncidentPhotoGallery
                  incident={inc}
                  onPreview={showPreview}
                  retainedUri={retainedUri}
                />

                {(inc.adjustments?.length ?? 0) > 0 && (
                  <View style={{ gap: 4, marginTop: 4 }}>
                    {inc.adjustments!.map((adj) => (
                      <Body key={adj.id} style={{ color: contentColors.success }}>
                        {adj.status === "APPROVED"
                          ? "Descuento aplicado"
                          : adj.status === "REJECTED"
                            ? "Ajuste rechazado"
                            : "Ajuste registrado"}
                        : {adj.customerMessage} (
                        {Number(adj.amountDifference) > 0 ? "+" : "−"}
                        {money(Math.abs(Number(adj.amountDifference) || 0))})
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
              onPress={() => {
                setExpanded(false);
                onOpenChat();
              }}
            />
          </BottomSheet>
        </>
      ) : (
        <>
          {" "}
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
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Badge>{STATUS_LABEL[inc.status] ?? inc.status}</Badge>
              </View>
              <Body>{inc.description}</Body>

              <IncidentPhotoGallery
                incident={inc}
                onPreview={showPreview}
                retainedUri={retainedUri}
              />

              {(inc.adjustments?.length ?? 0) > 0 && (
                <View style={{ gap: 4, marginTop: 4 }}>
                  {inc.adjustments!.map((adj) => (
                    <Body key={adj.id} style={{ color: contentColors.success }}>
                      {adj.status === "APPROVED"
                        ? "Descuento aplicado"
                        : adj.status === "REJECTED"
                          ? "Ajuste rechazado"
                          : "Ajuste registrado"}
                      : {adj.customerMessage} (
                      {Number(adj.amountDifference) > 0 ? "+" : "−"}
                      {money(Math.abs(Number(adj.amountDifference) || 0))})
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
            onPress={() => {
              setExpanded(false);
              onOpenChat();
            }}
          />
        </>
      )}
      <FullScreenOverlay
        title="Evidencia de incidencia"
        visible={!!preview}
        onClose={closePreview}
      >
        {preview ? (
          <Image
            accessibilityLabel="Evidencia autorizada del pedido"
            source={{ uri: preview }}
            resizeMode="contain"
            style={{ width: "100%", height: height * 0.72 }}
          />
        ) : null}
      </FullScreenOverlay>
    </Card>
  );
}
