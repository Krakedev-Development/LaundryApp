const fs = require("node:fs");
const path = require("node:path");
const { getConfig } = require("expo/config");
const env = require(require.resolve("@expo/env", { paths: [require.resolve("expo/package.json")] }));
env.load(process.cwd(), { silent: true });
const { exp } = getConfig(process.cwd());
const plugin = exp.plugins?.find(item => Array.isArray(item) && item[0] === "expo-notifications");
const options = plugin?.[1] ?? {};
const projectId = exp.extra?.eas?.projectId;
const firebase = exp.android?.googleServicesFile;
const report = {
  app: exp.name,
  nativePlugin: Boolean(plugin),
  remoteEnabled: options.enableRemoteNotifications === true,
  iosBackgroundEnabled: options.enableBackgroundRemoteNotifications === true,
  easProjectConfigured: Boolean(projectId),
  androidFirebaseFileConfigured: Boolean(firebase),
  androidFirebaseFileExists: Boolean(firebase && fs.existsSync(path.resolve(process.cwd(), firebase))),
  defaultAndroidChannel: options.defaultChannel ?? null,
  credentialsInEas: "Requiere verificar FCM v1 y APNs en EAS; no se inspeccionan credenciales privadas.",
};
console.log(JSON.stringify(report, null, 2));
if (process.argv.includes("--require-remote") && (!report.remoteEnabled || !report.easProjectConfigured ||
  (!process.argv.includes("--ios") && !report.androidFirebaseFileExists))) process.exitCode = 1;
