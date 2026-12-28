import { apiClient } from "../api/apiClient";
import { getStoredAuthSession } from "../auth/authService";

export type ChatSenderRole = "CLIENT" | "DRIVER" | "SUPERVISOR" | "ADMIN";

export interface ServerChatMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string;
  senderRole: ChatSenderRole;
  text: string;
  createdAt: string;
}

export function chatRoleLabel(role: ChatSenderRole | string): string {
  switch (role) {
    case "DRIVER":
      return "Chofer";
    case "SUPERVISOR":
      return "Soporte sede";
    case "ADMIN":
      return "Administración";
    case "CLIENT":
      return "Cliente";
    default:
      return String(role);
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function chatThreadClosed(status?: string | null): boolean {
  return status === "COMPLETED" || status === "CANCELLED";
}

// El cliente guarda el código visible (ORD-0006) y el UUID real en backendId.
export function resolveClientChatOrderId(
  routeOrderId: string,
  order?: { id?: string; backendId?: string } | null,
): string | null {
  const route = routeOrderId.trim();
  if (UUID_RE.test(route)) return route;
  const backendId = order?.backendId?.trim();
  if (backendId && UUID_RE.test(backendId)) return backendId;
  const localId = order?.id?.trim();
  if (localId && UUID_RE.test(localId)) return localId;
  return null;
}

export function parseChatMessage(raw: unknown): ServerChatMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== "string" || !row.id) return null;
  if (typeof row.orderId !== "string" || !row.orderId) return null;
  if (typeof row.senderId !== "string" || !row.senderId) return null;
  if (typeof row.text !== "string") return null;
  const createdAt =
    typeof row.createdAt === "string"
      ? row.createdAt
      : row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : null;
  if (!createdAt) return null;
  const senderRole =
    typeof row.senderRole === "string" ? row.senderRole : "CLIENT";
  const senderName =
    typeof row.senderName === "string" && row.senderName
      ? row.senderName
      : senderRole;
  return {
    id: row.id,
    orderId: row.orderId,
    senderId: row.senderId,
    senderName,
    senderRole: senderRole as ChatSenderRole,
    text: row.text,
    createdAt,
  };
}

export function mergeChatMessages(
  existing: ServerChatMessage[],
  incoming: ServerChatMessage[],
): ServerChatMessage[] {
  const map = new Map<string, ServerChatMessage>();
  for (const m of existing) {
    if (m?.id) map.set(m.id, m);
  }
  for (const m of incoming) {
    if (m?.id) map.set(m.id, m);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

async function resolveAccessToken(
  explicit?: string | null,
): Promise<string | null> {
  if (explicit) return explicit;
  const session = await getStoredAuthSession();
  return session.accessToken;
}

export async function listOrderMessages(
  orderId: string,
  opts?: { after?: string; limit?: number; accessToken?: string | null },
): Promise<ServerChatMessage[]> {
  const accessToken = await resolveAccessToken(opts?.accessToken);
  const params = new URLSearchParams();
  if (opts?.after) params.set("after", opts.after);
  if (opts?.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  const rows = await apiClient.get<ServerChatMessage[]>(
    `/orders/${encodeURIComponent(orderId)}/messages${qs ? `?${qs}` : ""}`,
    { accessToken },
  );
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => parseChatMessage(row))
    .filter((row): row is ServerChatMessage => row !== null);
}

export async function sendOrderMessage(
  orderId: string,
  text: string,
  explicitToken?: string | null,
): Promise<ServerChatMessage> {
  const accessToken = await resolveAccessToken(explicitToken);
  const created = parseChatMessage(
    await apiClient.post<unknown>(
      `/orders/${encodeURIComponent(orderId)}/messages`,
      { text: text.trim() },
      { accessToken },
    ),
  );
  if (!created) throw new Error("El servidor no confirmó el mensaje.");
  return created;
}

export const chatService = {
  listOrderMessages,
  sendOrderMessage,
  mergeChatMessages,
  chatRoleLabel,
  parseChatMessage,
  resolveClientChatOrderId,
  chatThreadClosed,
};
