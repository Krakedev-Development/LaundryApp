import { useState } from "react";
import { Body, Button, Choice, useAction } from "../../../components/ui";
import { ConfirmDialog } from "../../../components/overlay/OverlayPortal";
import { useApp } from "../../../store/AppProvider";
import { isLateCancellation } from "../../../domain/repository";
import { terminalStatuses, type Order } from "../../../domain/models";
import { orderService } from "../../../services/orders/orderService";
const CANCEL_REASONS = [
  "Ya no necesito el servicio",
  "No estaré disponible en el horario",
  "Me equivoqué al crear la solicitud",
  "Otro motivo",
];
export function RequestCancellationDialog({
  order,
  serverId,
  visible,
  onClose,
  action: a,
}: {
  order: Order;
  serverId?: string;
  visible: boolean;
  onClose(): void;
  action: ReturnType<typeof useAction>;
}) {
  const { execute } = useApp();
  const [cancelReason, setCancelReason] = useState("");
  const closed = terminalStatuses.includes(order.status);
  return (
    <ConfirmDialog
      title={"Cancelar " + order.id}
      visible={visible && !closed}
      onClose={() => onClose()}
      footer={
        <>
          <Button
            label="Confirmar cancelación"
            variant="danger"
            busy={a.busy}
            disabled={!!serverId && !cancelReason}
            onPress={() => {
              onClose();
              if (serverId) {
                void a.asyncRun(async () => {
                  // Versión al día: la sede o el chofer pudieron cambiar el pedido.
                  const fresh = await orderService.getOrder(serverId);
                  const updated = await orderService.cancelOrder(
                    serverId,
                    cancelReason,
                    fresh.version,
                  );
                  execute((repo) => repo.syncOrdersFromApi([updated]));
                }, "Solicitud cancelada.");
                return;
              }
              a.run(
                () => execute((r) => r.cancelOrder(order.id)),
                "Solicitud cancelada.",
              );
            }}
          />
          <Button
            label="Conservar solicitud"
            secondary
            onPress={() => onClose()}
          />
        </>
      }
    >
      {serverId ? (
        <>
          <Body>
            Lo que pagaste vuelve a tu billetera. Si ya pasó el tiempo de corte
            de la recogida, se generará un cargo por cancelación tardía.
          </Body>
          <Body muted>Cuéntanos el motivo:</Body>
          {CANCEL_REASONS.map((reason) => (
            <Choice
              key={reason}
              label={reason}
              selected={cancelReason === reason}
              onPress={() => setCancelReason(reason)}
            />
          ))}
        </>
      ) : (
        <Body>
          {isLateCancellation(order)
            ? "La recogida inició o faltan menos de 60 minutos. Se generará un cargo de $5.00, que bloqueará nuevas solicitudes hasta regularizarlo."
            : "Cancelación sin cargo. Se liberarán tus franjas y códigos. Los reembolsos se revisan con operaciones."}
        </Body>
      )}
    </ConfirmDialog>
  );
}
