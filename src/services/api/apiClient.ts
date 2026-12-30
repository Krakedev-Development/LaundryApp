export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown,
    public readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  accessToken?: string | null;
}

// ---------------------------------------------------------------- Sesión
// La sesión de acceso dura poco (15 min). Cuando el servidor la rechaza, se renueva una vez con
// el token de renovación y se repite el pedido (igual que en la app del chofer). Sin esto, pasados
// 15 minutos todas las lecturas en segundo plano fallaban en silencio y la app parecía congelada
// hasta reiniciarla. El renovador devuelve el token nuevo, null si el servidor rechazó la
// renovación, o lanza un error si no hubo conexión.
type Refresher = () => Promise<string | null>;
let refresher: Refresher | null = null;
let refreshing: Promise<string | null> | null = null;
const expiredListeners = new Set<() => void>();

export function setSessionRefresher(fn: Refresher | null) {
  refresher = fn;
}

/** Se llama cuando la sesión ya no se puede renovar; devuelve la función para dejar de escuchar. */
export function onSessionExpired(listener: () => void) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

// Varios pedidos que fallan a la vez (y el socket) comparten una sola renovación: el servidor
// rota el token de renovación y detecta su reuso, así que dos renovaciones paralelas cerrarían
// la sesión.
export function renewSession(): Promise<string | null> {
  if (!refresher) return Promise.resolve(null);
  refreshing ??= refresher().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

const isAuthEndpoint = (endpoint: string) => /^\/auth\//.test(endpoint);

// Share only simultaneous reads, never completed responses or mutations.
const pendingReads = new Map<string, Promise<unknown>>();
const readCooldowns = new Map<string, number>();

export function apiRequest<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  const read = (options.method ?? "GET").toUpperCase() === "GET" &&
    Object.keys(options).every(key => key === "method" || key === "accessToken");
  if (!read) return requestWithSession<T>(endpoint, options).then(result => {
    if (!["GET", "HEAD"].includes((options.method ?? "GET").toUpperCase())) {
      const account = `${options.accessToken ?? "anonymous"}:`;
      for (const key of pendingReads.keys()) if (key.startsWith(account)) pendingReads.delete(key);
    }
    return result;
  });
  const key = `${options.accessToken ?? "anonymous"}:${endpoint}`;
  // The backend budget applies to the handler, including all order IDs.
  const budget = `${options.accessToken ?? "anonymous"}:${endpoint.split("?")[0].replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")}`;
  const remaining = (readCooldowns.get(budget) ?? 0) - Date.now();
  if (remaining > 0) return Promise.reject(new ApiError("Actualización en espera", 429, undefined, remaining));
  readCooldowns.delete(budget);
  const pending = pendingReads.get(key);
  if (pending) return pending as Promise<T>;
  const request = requestWithSession<T>(endpoint, options).catch(error => {
    if (error instanceof ApiError && error.statusCode === 429) {
      const until = Date.now() + (error.retryAfterMs ?? 60_000);
      readCooldowns.set(budget, until);
      setTimeout(() => { if (readCooldowns.get(budget) === until) readCooldowns.delete(budget); }, until - Date.now());
    }
    throw error;
  }).finally(() => { if (pendingReads.get(key) === request) pendingReads.delete(key); });
  pendingReads.set(key, request);
  return request;
}

async function requestWithSession<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  try {
    return await sendRequest<T>(endpoint, options);
  } catch (error) {
    const normalized = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    if (
      !(error instanceof ApiError) ||
      error.statusCode !== 401 ||
      !options.accessToken ||
      isAuthEndpoint(normalized)
    )
      throw error;
    // Si no hay conexión durante la renovación, se propaga ese error sin cerrar la sesión.
    const renewed = await renewSession();
    if (!renewed) {
      expiredListeners.forEach((listener) => listener());
      throw error;
    }
    return await sendRequest<T>(endpoint, { ...options, accessToken: renewed });
  }
}

async function sendRequest<T>(
  endpoint: string,
  options: ApiRequestOptions,
): Promise<T> {
  const { body, accessToken, headers, ...rest } = options;
  const normalizedEndpoint = endpoint.startsWith("/")
    ? endpoint
    : `/${endpoint}`;
  const url = `${API_BASE_URL.replace(/\/+$/, "")}${normalizedEndpoint}`;

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  const response = await fetch(url, {
    ...rest,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  return parseResponse<T>(response);
}

// Interpreta la respuesta de la API y convierte los errores en ApiError.
export async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const payload = parsed as
      | { message?: string | string[]; error?: string }
      | null;
    const rawMessage = payload?.message;
    const message = Array.isArray(rawMessage)
      ? rawMessage[0]
      : typeof rawMessage === "string"
        ? rawMessage
        : `Error de comunicación con el servidor (${response.status}).`;
    const retry = response.headers.get("Retry-After");
    const retryAfterMs = response.status === 429
      ? retry && Number.isFinite(Number(retry)) ? Math.max(1000, Number(retry) * 1000)
        : retry && Number.isFinite(Date.parse(retry)) ? Math.max(1000, Date.parse(retry) - Date.now()) : 60_000
      : undefined;
    throw new ApiError(message, response.status, parsed, retryAfterMs);
  }

  return parsed as T;
}

export const apiClient = {
  baseUrl: API_BASE_URL,
  get: <T>(endpoint: string, options?: ApiRequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "GET" }),
  post: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "POST", body }),
  put: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "PUT", body }),
  patch: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "PATCH", body }),
  delete: <T>(endpoint: string, options?: ApiRequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "DELETE" }),
};
