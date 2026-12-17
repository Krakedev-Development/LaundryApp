import { withSession } from "../auth/withSession";

/** Misma lectura autenticada y sin caché utilizada por las evidencias de incidencias. */
export function fetchProtectedImage(url: string): Promise<string> {
  return withSession(async (token) => {
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: "no-store",
    });
    if (!response.ok) throw Error("No se pudo cargar la imagen.");
    const blob = await response.blob();
    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function")
      return URL.createObjectURL(blob);
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        typeof reader.result === "string"
          ? resolve(reader.result)
          : reject(Error("No se pudo leer la imagen."));
      reader.onerror = () => reject(Error("No se pudo leer la imagen."));
      reader.readAsDataURL(blob);
    });
  });
}
export function releaseProtectedImage(uri?: string | null) {
  if (
    uri?.startsWith("blob:") &&
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  )
    URL.revokeObjectURL(uri);
}
