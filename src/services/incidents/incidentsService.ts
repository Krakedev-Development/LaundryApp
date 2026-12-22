import { API_BASE_URL, apiClient } from "../api/apiClient";
import { withSession } from "../auth/withSession";

export interface OrderIncidentPhoto {
  id: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface OrderIncidentAdjustment {
  id: string;
  type: string;
  customerMessage: string;
  amountDifference: string | number;
  status: string;
  createdAt: string;
}

export interface OrderIncident {
  id: string;
  orderId: string;
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
  description: string;
  resolution?: string | null;
  photos?: OrderIncidentPhoto[];
  adjustments?: OrderIncidentAdjustment[];
  createdAt: string;
  resolvedAt?: string | null;
}

export function incidentPhotoEndpoint(incidentId: string, photoId: string): string {
  return `${API_BASE_URL.replace(/\/+$/, "")}/incidents/${incidentId}/photos/${photoId}`;
}

export async function listOrderIncidents(orderId: string): Promise<OrderIncident[]> {
  return withSession((accessToken) =>
    apiClient.get<OrderIncident[]>(
      `/incidents?orderId=${encodeURIComponent(orderId)}`,
      { accessToken },
    ),
  );
}

export async function fetchIncidentPhotoBlobUrl(
  incidentId: string,
  photoId: string,
): Promise<string> {
  return withSession(async (token) => {
    const response = await fetch(incidentPhotoEndpoint(incidentId, photoId), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("No se pudo cargar la foto.");
    }
    const blob = await response.blob();
    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      return URL.createObjectURL(blob);
    }
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        typeof reader.result === "string"
          ? resolve(reader.result)
          : reject(new Error("No se pudo leer la foto."));
      reader.onerror = () => reject(new Error("No se pudo leer la foto."));
      reader.readAsDataURL(blob);
    });
  });
}
