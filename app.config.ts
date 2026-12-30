import type { ConfigContext, ExpoConfig } from "expo/config";

export default function configure({ config }: ConfigContext): ExpoConfig {
  const base: ExpoConfig = {
    ...config,
    userInterfaceStyle: "light",
    name: config.name ?? "Laundry Clean & Fresh",
    slug: config.slug ?? "LaundryApp",
  };
  const apiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim();
  const googleServicesFile = process.env.GOOGLE_SERVICES_FILE?.trim();
  const notificationMode = ["preview", "production"].includes(process.env.EAS_BUILD_PROFILE ?? "") ? "production" : "development";
  return {
    ...base,
    plugins: base.plugins?.map(plugin => {
      const name = typeof plugin === "string" ? plugin : plugin[0];
      return name === "expo-notifications"
        ? [name, { ...(Array.isArray(plugin) ? plugin[1] : {}), mode: notificationMode }] as [string, Record<string, unknown>]
        : plugin;
    }),
    ...(projectId ? { extra: { ...base.extra, eas: { ...base.extra?.eas, projectId } } } : {}),
    android: {
      ...base.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
      ...(apiKey ? { config: { ...base.android?.config, googleMaps: { apiKey } } } : {}),
    },
  };
}
