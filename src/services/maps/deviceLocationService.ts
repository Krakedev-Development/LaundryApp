import { Platform } from "react-native";

export interface DeviceCoordinates {
  latitude: number;
  longitude: number;
}

function isUsableCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    (lat !== 0 || lng !== 0)
  );
}

/**
 * Obtiene la ubicación GPS actual del dispositivo (Expo Location en nativo o
 * navigator.geolocation en web). Devuelve `null` si no hay permisos o señal;
 * nunca inventa ni sustituye coordenadas fijas.
 */
export async function getCurrentDeviceLocation(): Promise<DeviceCoordinates | null> {
  if (Platform.OS === "web") {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      return null;
    }
    return await new Promise<DeviceCoordinates | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          resolve(
            isUsableCoord(latitude, longitude)
              ? {
                  latitude: Number(latitude.toFixed(6)),
                  longitude: Number(longitude.toFixed(6)),
                }
              : null,
          );
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
      );
    });
  }

  try {
    const Location = await import("expo-location");
    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) return null;

    let perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== "granted") {
      perm = await Location.requestForegroundPermissionsAsync();
    }
    if (perm.status !== "granted") return null;

    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    }).catch(() => null);
    const fix = current ?? (await Location.getLastKnownPositionAsync().catch(() => null));
    if (!fix?.coords) return null;

    const { latitude, longitude } = fix.coords;
    return isUsableCoord(latitude, longitude)
      ? {
          latitude: Number(latitude.toFixed(6)),
          longitude: Number(longitude.toFixed(6)),
        }
      : null;
  } catch {
    return null;
  }
}
