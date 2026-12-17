# Reprogramación del cliente — regla vigente

Actualización: 17 de diciembre de 2026.

El cliente sólo puede reprogramar la **salida** (entrega a domicilio o retiro en sede) mientras las prendas permanezcan en planta y la franja actual no haya vencido. La recogida y los horarios vencidos los gestionan administración o supervisión desde Web.

Estados de planta admitidos por la API: `AT_FACILITY`, `WEIGHING`, `INSPECTION`, `PRICING_PENDING`, `CUSTOMER_APPROVAL_PENDING`, `IN_PROCESS`, `QUALITY_CONTROL`, `READY_FOR_DELIVERY`, `READY_FOR_PICKUP` y `DELIVERY_ASSIGNED`. El tramo debe seguir pendiente o programado. Se conservan cupos, versión, tiempo de corte, propiedad, dirección y orden cronológico de recogida/salida. El estado local heredado `DELIVERY_SCHEDULED` se trata como salida todavía pendiente en el MVP.

## Aplicación

- Se retiró el footer «Seleccionar nuevo horario» por vencimiento y el mensaje del seguimiento que pedía al cliente actualizarlo.
- En Opciones sólo aparece «Reprogramar entrega o retiro» cuando corresponde. No hay selector de recogida en el editor.
- La pantalla también bloquea entradas directas fuera de planta. Consulta las condiciones actuales al abrir, cada 20 segundos y antes de guardar; si vence la franja durante la edición, retira el guardado.
- El vencimiento se comprueba con fecha civil y hora final en la zona operativa, además de los datos del servidor. No depende de que esté activa la política que bloquea el despacho por horarios vencidos.
- El repositorio local aplica la misma restricción a `changeLeg`, sin habilitar reprogramaciones de recogidas heredadas pendientes.

## API y Web

`LaundryBackend/src/orders/orders.service.ts`, método `reschedule`, rechaza al rol `CLIENT` si intenta cambiar la recogida, si está fuera de planta o si venció la franja de salida. El control está en servidor y no se limita a ocultar botones.

Administración y supervisión conservan su flujo existente para sustituir franjas vencidas, con alcance por sede, reservas, versión y notificación al cliente. No se modificaron las pantallas Web ni los pagos.

La programación inicial de una solicitud nueva permanece en su flujo de creación. No habilita la sustitución de una franja ya reservada mediante `/outbound`.

## Archivos principales

- `src/domain/clientRescheduling.ts`: estados permitidos y comparación de vencimiento en la zona operativa.
- `src/domain/repository.ts`: protección de los cambios locales.
- `src/features/orders/model/detailPresentation.ts`: disponibilidad contextual y retiro de la invitación a reprogramar vencidos.
- `src/features/orders/ui/RequestDetailScreen.tsx`: opciones y footer.
- `src/screens/ClientOrderScreens.tsx`: editor exclusivo de salida, consulta periódica y validación antes de guardar.
- `src/navigation/routes.ts`: elimina el parámetro que permitía elegir recogida.
- `LaundryBackend/src/orders/orders.service.ts`: restricción por rol en la API.

## Validación

- TypeScript de LaundryApp y LaundryBackend: correcto.
- `pnpm exec tsx --test tests/detail-presentation.test.ts tests/flows.test.ts`: 22/22 aprobadas.
- Exportación Web: correcta.
- `pnpm exec playwright test tests/request-detail-mobile.spec.cjs tests/server-order-changes.spec.cjs tests/transfer-wallet.spec.cjs --reporter=line --output=test-results/client-reschedule-policy`: 25/25 aprobadas.
- `pnpm exec playwright test tests/ux.spec.cjs --grep "cliente con recogida en curso"`: 1/1 aprobada.
- `pnpm test:build` en LaundryBackend: correcto.
- `node --test --test-concurrency=1 dist-test/test/e2e/client-reschedule-cancel.test.js`: 8/8 aprobadas en la última ejecución.
- `dist-test/test/e2e/expired-scheduling.test.js`: 8/8 casos de franjas vencidas y permisos de sede aprobados en la ejecución conjunta. En total, 16 escenarios de API verificados. Las correcciones finales de preparación de datos del cliente se verificaron después en su suite específica.
- Se utiliza exclusivamente `laundry_test`, sin cambiar datos de desarrollo.
- `git diff --check` en ambos repositorios: sin errores.

Las pruebas cubren el ocultamiento fuera de planta, vencimiento durante la edición, guardado de salida con versión y conservación de recogida, permisos de cliente/sede, cupos y pagos. Los datos de interfaz son fixtures de pruebas; el producto utiliza los servicios existentes.
