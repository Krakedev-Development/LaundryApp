import { ApiError } from "../../../services/api/apiClient";

export class OrderDetailSyncError extends Error {}
export class OrderDetailDataError extends Error {}

const transientRead = (error: unknown) =>
  error instanceof ApiError
    ? [408, 429, 500, 502, 503, 504].includes(error.statusCode)
    : error instanceof TypeError ||
      (error instanceof Error && /network|fetch|timeout|timed out/i.test(error.message));

/** Retry only the read, once. Creating or charging the order is never repeated. */
export async function readOrderWithRetry<T>(
  read: () => Promise<T>,
  active: () => boolean,
  wait: () => Promise<void> = () => new Promise(resolve => setTimeout(resolve, 500)),
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!active() || !transientRead(error)) throw error;
    await wait();
    if (!active()) throw error;
    return read();
  }
}

export function orderDetailErrorMessage(error: unknown): string {
  if (error instanceof OrderDetailSyncError)
    return "El servidor respondió, pero no pudimos actualizar la información en este dispositivo. Intenta actualizar la solicitud.";
  if (error instanceof OrderDetailDataError)
    return "El servidor devolvió un detalle incompleto. Intenta actualizar la solicitud.";
  if (error instanceof ApiError) {
    if (error.statusCode === 401) return "Tu sesión venció. Vuelve a ingresar para consultar la solicitud.";
    if (error.statusCode === 403) return "Tu cuenta no tiene acceso a esta solicitud.";
    if (error.statusCode === 404) return "Esta solicitud ya no está disponible. Actualiza la lista de pedidos.";
    if (error.statusCode === 429) return "Hay demasiadas consultas en este momento. Espera unos segundos y actualiza la solicitud.";
    if (error.statusCode >= 500) return "El servidor no pudo actualizar la solicitud. Inténtalo de nuevo en unos momentos.";
  }
  if (transientRead(error)) return "No pudimos conectar con el servidor para actualizar la solicitud. Revisa tu conexión e inténtalo de nuevo.";
  return "No pudimos actualizar la solicitud. Inténtalo de nuevo.";
}
