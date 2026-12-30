# Avisos nativos en Android e iOS

La presentación utiliza `expo-notifications`: banner, barra de notificaciones, pantalla de bloqueo y sonido del sistema. El envío remoto de Expo se conserva para que Android/iOS reciban avisos aunque la aplicación no esté abierta. Las preferencias del usuario, el permiso de notificaciones y el modo de concentración del dispositivo siguen aplicándose.

## Configuración por aplicación

1. Vincular cada aplicación a su propio proyecto EAS. Definir `EXPO_PUBLIC_EAS_PROJECT_ID` con el identificador real del proyecto o conservar `extra.eas.projectId` del proyecto vinculado.
2. Android: registrar en Firebase el paquete exacto indicado en `app.json`. Definir `GOOGLE_SERVICES_FILE` con la ruta al archivo cliente `google-services.json` de esa aplicación. Configurar las credenciales FCM v1 correspondientes en EAS mediante `eas credentials`. No incluir la clave privada de la cuenta de servicio dentro del APK, de las variables públicas ni del repositorio.
3. iOS: configurar las credenciales APNs y el perfil de distribución del identificador de paquete mediante EAS. El plugin habilita notificaciones remotas y el modo de notificaciones remotas en segundo plano.
4. Configurar una API y un socket accesibles desde el dispositivo. En el backend, comprobar que `PUSH_ENABLED` no esté en `false`; si está habilitada la seguridad adicional de Expo Push, configurar `EXPO_ACCESS_TOKEN` únicamente en el servidor.
5. Compilar e instalar la app propia con el perfil `preview` o `production` de `eas.json`. Los cambios nativos requieren reinstalar una compilación; no basta con recargar JavaScript. Expo Go no permite comprobar la recepción remota de este proyecto con la app cerrada.

Los perfiles `preview` y `production` seleccionan APNs de producción; un perfil `development` conserva APNs de desarrollo. La configuración de Google Maps y los demás plugins se mantienen.

### Si todavía no existen los proyectos

En cada carpeta (`LaundryApp` y `LaundryDriver`), iniciar sesión con `pnpm dlx eas-cli login` y vincular un proyecto distinto mediante `pnpm dlx eas-cli init`. Copiar el ID real indicado por EAS a `EXPO_PUBLIC_EAS_PROJECT_ID` si la CLI no puede escribirlo automáticamente en la configuración dinámica.

Crear las aplicaciones Android en Firebase con sus paquetes actuales: cliente `com.aistudio.applet.mpsvkf` y conductor `com.laundrycleanfresh.driver`. Descargar el archivo cliente correspondiente a cada una y configurar su ruta en `GOOGLE_SERVICES_FILE`. Completar FCM v1 y APNs mediante `pnpm dlx eas-cli credentials` para cada proyecto.

Ejecutar `pnpm notifications:check` para ver qué falta sin imprimir tokens ni claves. `pnpm notifications:check -- --require-remote` comprueba los requisitos locales para Android; añadir `--ios` omite el archivo de Firebase. El script no puede certificar las credenciales remotas de EAS ni reemplaza una prueba de recepción en dispositivo.

Después, crear las compilaciones de prueba con `pnpm dlx eas-cli build --profile preview --platform android` y el equivalente con `--platform ios`, instalarlas y realizar la prueba de recepción. Estos comandos crean proyectos o builds externos; la implementación no los ejecuta automáticamente.

Cliente y conductor mantienen registros de dispositivo separados (`CLIENT` y `DRIVER`). El registro se comparte entre llamadas concurrentes, se renueva cuando corresponde y se revisa al volver a la aplicación. El cierre de sesión conserva la baja del token existente.

## Comportamiento

- Con registro remoto válido, los avisos se muestran mediante el sistema operativo, en primer plano y con la aplicación en segundo plano o cerrada.
- Sin registro remoto, un evento nuevo del socket puede mostrar un aviso local nativo mientras la aplicación está abierta y tiene permiso. Este respaldo **no** recibe eventos con la aplicación cerrada y no reproduce el historial.
- El identificador de la notificación evita duplicados entre el respaldo local y la recepción remota en primer plano.
- Al tocar un aviso se conserva su destino: pedido, chat o bandeja. El destino espera a que termine de arrancar la navegación y no vuelve a abrirse por una respuesta inicial repetida.
- Android respeta los canales existentes y su configuración de sonido. Los canales nuevos usan visibilidad privada en bloqueo: se permite el aviso del sistema, preservando el contenido sensible según los ajustes del dispositivo.

## Verificación antes de publicar

En Android y en iPhone, permitir notificaciones y probar eventos reales con la app abierta, en segundo plano y cerrada normalmente. Confirmar que aparecen en el centro de notificaciones y bloqueo, que el toque abre el destino correcto, y que no hay duplicados. Probar también permisos denegados, cambio de cuenta, reconexión y cierre de sesión. Forzar la detención de una app desde los ajustes de Android no equivale a cerrarla normalmente y puede impedir nuevos avisos hasta abrirla de nuevo.

`getNativeNotificationStatus()` expone un diagnóstico sin tokens: permiso y estado del registro. En desarrollo se registra un código de diagnóstico una sola vez si falta configuración o falla el registro. No se registran credenciales ni el texto de las notificaciones.

Referencias: [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/), [envíos y límites del entorno de prueba](https://docs.expo.dev/push-notifications/faq/).
