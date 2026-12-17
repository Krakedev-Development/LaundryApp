# Detalle de solicitud móvil — informe de refactorización

Fecha: 17 de diciembre de 2026. Alcance: LaundryApp, detalle del cliente y sus paneles. Sin cambios en LaundryBackend, LaundryWeb, paquetes, migraciones, estados de negocio ni endpoints del servidor. Los cambios quedan en el árbol de trabajo de LaundryApp para revisión; no se realizó commit, merge ni publicación.

> La regla vigente de reprogramación fue corregida después de este rediseño: sólo salida en planta, sin franjas vencidas para el cliente. Ver [actualización de permisos](client-rescheduling-policy.md).

## Diagnóstico inicial

La pantalla estaba concentrada en `src/screens/ClientOrderScreens.tsx`, con una tarjeta de identificación grande, navegación inferior, agenda y prendas dentro de acordeones, historial largo y dos bloques financieros («Pagos y ajustes» y «Pago y valor»). La lectura periódica del detalle se repetía desde la pantalla y el componente de cobro. El resumen local no conservaba `tax`, aunque la respuesta completa del servidor sí lo proporciona. Los eventos técnicos, fechas civiles de agenda y marcas de tiempo necesitaban tratamientos distintos.

Se revisaron la navegación raíz, `Page`, los overlays existentes, el mapeo API–dominio, las modalidades soportadas, servicios de pagos/ajustes/custodia/incidencias y los datos seleccionados por el backend. El plan técnico se presentó antes de implementar: extraer presentación y lectura compartida, mantener contratos y operaciones, sustituir acordeones por consultas en paneles y verificar los casos financieros y logísticos.

## Cambios y responsabilidades

| Archivo | Responsabilidad |
| --- | --- |
| `src/features/orders/ui/RequestDetailScreen.tsx` | Composición del detalle, cabecera compacta, agenda visible, consultas, opciones y footer contextual. |
| `src/features/orders/ui/RequestDetailSections.tsx` | Cabecera, enlaces accesibles, seguimiento, movimientos, prendas, actividad y desglose económico. |
| `src/features/orders/model/detailPresentation.ts` | Proyección visual explícita de estados, formato de fechas, orden de eventos y filtro de constancias del cliente. |
| `src/features/orders/model/useOrderBilling.ts` | Una lectura compartida para pago/detalle/paneles; operaciones originales, errores, carga y protección frente a respuestas obsoletas. |
| `src/components/ServerOrderBilling.tsx` | Resumen financiero compacto y controles existentes reutilizados dentro del panel de pago. Conserva un wrapper compatible. |
| `src/features/orders/ui/LegacyOrderPayment.tsx` | Controles locales preexistentes, aislados de solicitudes con UUID del servidor. |
| `src/features/orders/ui/RequestCancellationDialog.tsx` | Confirmación y motivos originales; consulta de versión vigente y cancelación mediante el servicio existente. |
| `src/features/orders/ui/RequestHistoryScreen.tsx` | Historial extenso con `SectionList`, fechas agrupadas y virtualización. |
| `src/features/orders/model/useServerOrderRefresh.ts` | Refresco del historial con error/reintento; permite usar lo ya cargado sin repetir GET al abrirlo. |
| `src/features/orders/ui/RequestProofPreview.tsx` | Imagen real del comprobante en visor compartido, con carga, error y liberación del recurso. |
| `src/components/ServerOrderIncidents.tsx` | Acceso compacto; detalle e imágenes autorizadas bajo demanda, resolución y ajustes registrados. |
| `src/services/api/protectedImage.ts` | Lectura autenticada sin caché, compartida con las fotografías de incidencias. |
| `src/services/incidents/incidentsService.ts` | Reutiliza la lectura de imagen protegida conservando su endpoint. |
| `src/services/orders/orderService.ts` | Tipado de `scheduling` ya existente y consumo de la ruta autorizada de imagen de comprobante ya disponible. |
| `src/components/Page.tsx` | Cabecera opcional; oculta la barra inferior sólo en detalle e historial completo. |
| `src/navigation/routes.ts`, `src/navigation/ClientScreens.tsx` | Ruta del historial y tramo opcional para abrir la reprogramación pertinente. |
| `src/screens/ClientOrderScreens.tsx` | Conserva Inicio/Reprogramación; exporta el detalle extraído y recibe el tramo inicial del editor. |
| `tests/detail-presentation.test.ts` | Casos de estados, zonas horarias, historial repetido y constancias históricas autorizadas. |
| `tests/request-detail-mobile.spec.cjs`, `tests/support/detailFixture.cjs` | Escenarios de interfaz con respuestas de prueba aisladas; no introducen datos ficticios en producción. |
| `tests/transfer-wallet.spec.cjs` | Conserva la regresión de transferencias/billetera y adapta el acceso al panel de pago. |
| `tests/mobile.spec.cjs`, `tests/server-order-changes.spec.cjs`, `tests/ux.spec.cjs` | Adaptan nombres, acceso al panel de ajustes y regreso a la navegación principal; conservan las comprobaciones anteriores. |

### Arquitectura visual

- Cabecera fija compacta con volver, identificador y opciones. La navegación principal se conserva en las demás pantallas.
- Estado contextual y progreso semántico; no se utiliza el índice de un enum ni porcentajes ficticios.
- Recogida y entrega/retiro visibles. El próximo movimiento se destaca y las direcciones completas se consultan en un panel. El mapa permanece en la ruta de seguimiento existente.
- Un bloque «Pago del pedido», con total y situación real; el desglose, prendas completas, historial, constancias e incidencias se consultan bajo demanda.
- Dos prendas en la vista inicial y tres eventos recientes. Se mantienen todas las prendas y todos los eventos, incluidas las repeticiones. Más de 80 eventos abre una pantalla virtualizada, sin lista extensa anidada en un panel.
- Footer con una acción principal: reprogramar cuando la señal oficial lo exige, consultar ajuste o abrir pago según corresponda. No duplica los botones financieros en la vista inicial.
- Paneles mediante `BottomSheet`; cancelación mediante `ConfirmDialog`; imágenes mediante `FullScreenOverlay`. Se evita apilar paneles: el visor regresa a los documentos o a la incidencia.

Se reutilizan `Page`, `Body`, `Title`, `Button`, `Icon`, `IconButton`, `Card`, `Skeleton`, `useAction`, `PhotoAttachment`, `HandoffCard`, `ServerHandoffCode`, los tokens existentes y los servicios de negocio. Se retiró del detalle la composición anterior de acordeones; los componentes compartidos no se eliminaron porque otras pantallas pueden utilizarlos. No se añadieron dependencias, emojis ni imágenes ilustrativas.

### Estados y modalidades

| Situación real | Presentación |
| --- | --- |
| Creación/pago pendiente | Confirmación actual; un comprobante en revisión no completa la etapa. |
| Confirmado/recogida pendiente/asignado/en camino/llegada | Recogida actual; asignación no implica recorrido iniciado. |
| Recogido/en tránsito a sede | Recogida completada; «En planta» aún pendiente. |
| Recepción/pesaje/inspección/cotización/aprobación/proceso/calidad | Etapa de planta, con mensaje correspondiente. |
| Listo/entrega programada/asignación de entrega | «Listo» actual; chofer asignado no significa reparto iniciado. |
| Reparto/llegada al domicilio | Entrega actual. |
| Entregado/completado/cerrado | Progreso completado y consultas disponibles. |
| Cancelado | Sin progreso ficticio ni opciones de modificación/cobro. |
| Incidencia | Última etapa conocida marcada para atención; sin historial no se inventa avance. |
| Reprogramación requerida | Se usa `scheduling.requiresReschedule`; se abre el tramo vencido indicado por `expiredLegs`. |

`HOME_HOME` termina en entrega y `HOME_STORE` en retiro. No se habilita una modalidad de ingreso en sede. Una recepción antigua completada se muestra sólo como registro histórico; su constancia utilizada se conserva y no habilita códigos nuevos. Las transferencias internas de custodia quedan excluidas de las constancias del cliente.

### Finanzas y protección de reglas

El total, saldo, pago, impuestos, promociones, membresía y logística se leen de la respuesta oficial. No se calcula un IVA supuesto ni se recompone el total para forzar una coincidencia. Un concepto ausente se indica como no disponible; un pedido por pesar no aparece como gratuito. Los importes se alinean y el resumen distingue estimación/pesaje del valor registrado.

Se mantuvieron `payOrder`, `decideAdjustment`, `uploadTransferProof`, `cancelOrder`, `rescheduleOrder` e `issueHandoff`, sus payloads y control de versión. Los ajustes requieren las mismas decisiones del cliente y los rechazados no se presentan como aplicados. `useAction` conserva el bloqueo de envíos repetidos.

Cualquier comprobante `PENDING_REVIEW` bloquea billetera; antes de enviarlo o tras rechazo se conserva la alternativa original. La aprobación refleja los importes oficiales actualizados, sin otro cobro. Si falla la consulta del pago/comprobantes, se conserva lo conocido y se bloquea billetera hasta actualizar. La protección transaccional del backend implementada anteriormente permanece intacta.

El cierre logístico se conserva separado de la condición financiera existente: `OrdersService.pay` bloquea `CANCELLED` y `COMPLETED`, y todavía permite pagar un saldo adicional de un pedido `DELIVERED`. El detalle conserva esa posibilidad si hay saldo oficial y no existe comprobante en revisión; no amplía el bloqueo a otros estados por motivos visuales.

Los controles locales anteriores sólo se aplican a solicitudes sin UUID; una solicitud real utiliza siempre el servicio de pago del servidor. No se modificaron saldos, cálculo de puntos, planes, reglas de cancelación, corte, cupos, aprobaciones ni permisos.

Los códigos de custodia siguen disponibles únicamente en los estados originales de llegada a recogida, llegada a entrega y listo para retiro. Se generan sólo al pulsar el botón, mantienen expiración/QR opaco y no confirman una entrega automáticamente. La imagen de transferencia usa el endpoint existente protegido por propietario; no se añadieron enlaces públicos ni descargas.

### Actualizaciones y accesibilidad

Se conserva la sincronización global por socket/reanudación y el refresco periódico de 20 segundos. Los paneles leen el mismo estado del detalle, sin consultas adicionales al abrir el resumen, prendas o historial breve. Las respuestas de consultas reemplazadas o de pantallas desenfocadas no se aplican. Los errores no eliminan la información conocida ni simulan éxito. El historial virtualizado también se comprobó desplazando hasta el último registro, además del primer evento visible.

Se reutilizan áreas seguras, teclado, retroceso, cierre, foco modal y movimiento reducido del sistema existente. Los enlaces tienen nombre accesible y área mínima de 48 px; el progreso expresa su estado mediante texto accesible además del color. A menos de 360 px o con escala de fuente nativa ampliada, el progreso pasa a vertical. Las filas permiten ajuste de línea. Las capturas y comprobaciones de navegador cubren 320, 360, 390 y 768 px y ampliación de texto web al 125%; esto no sustituye pruebas físicas de Dynamic Type/TalkBack/VoiceOver.

## Validación

Validación final del cambio: 22 pruebas de detalle/billetera aprobadas, 8 pruebas del modelo aprobadas, TypeScript correcto y exportaciones Web/Android/iOS completadas. La suite general y una prueba anterior de Beneficios conservan los fallos de datos descritos abajo.

- `pnpm typecheck`: correcto tras los cambios finales de estructura, navegación y presentación financiera.
- `pnpm exec playwright test tests/request-detail-mobile.spec.cjs tests/transfer-wallet.spec.cjs --reporter=line --output=test-results/detail-complete`: **22/22 aprobadas** en la última ejecución (2,1 minutos). Incluye saldo adicional después de entrega y bloqueo de pedido completado.
- Regresiones anteriores: se ejecutaron `tests/mobile.spec.cjs`, `tests/server-order-changes.spec.cjs`, `tests/client-scope.spec.cjs` y `tests/ux.spec.cjs` con selección de seguimiento, cancelación, reprogramación, custodia, ajustes y acceso a chat. Los resultados por escenario se detallan después de esta lista.
- `pnpm exec playwright test tests/request-detail-mobile.spec.cjs tests/ux.spec.cjs --grep "historial extenso|320–390|request cancellation|schedule is a focused" --reporter=line --output=test-results/detail-final-focused`: **4/4 aprobadas**; verifica también el desplazamiento completo del historial y las correcciones de selectores anteriores.
- `pnpm exec tsx --test tests/detail-presentation.test.ts`: 8 pruebas aprobadas.
- `pnpm export:web`: exportación correcta.
- `pnpm exec expo export --platform android --platform ios --max-workers 2 --output-dir .expo/request-detail-native`: exportaciones Hermes para las dos plataformas realizadas; no equivale a instalación ni ejecución física.
- `pnpm test`: en la ejecución general inicial, 91 pruebas: 88 aprobadas, 1 fallida y 2 omitidas. El fallo es `tests/catalog-api.test.ts:43`, que exige «Chaqueta de Cuero» en el catálogo vivo. Ese archivo y el servicio de catálogo no se modificaron. Las omisiones dependen de credenciales administrativas. Los casos séptimo y octavo de presentación se ejecutaron después mediante la suite específica indicada arriba.
- `git diff --check`: sin errores de espacios.

La selección de regresiones anteriores terminó inicialmente con 9 casos aprobados y 3 fallidos. Dos fallos eran selectores ambiguos tras el rediseño (estado repetido en actividad y agenda visible detrás del panel): se corrigieron y ambos aprobaron en la ejecución específica de 4 casos. El tercero es el fixture de Beneficios descrito en los hallazgos. Resultado por escenarios de esta selección: 11 aprobados y 1 fallo ajeno al detalle.

Durante la validación se corrigieron selectores que también encontraban elementos de pantallas conservadas en navegación y la reutilización accidental de un objeto de prueba entre escenarios. La ruta de reprogramación ahora selecciona el tramo informado por el servidor. Se verifican payloads de ajustes/cancelación/pago/códigos, consultas sin mutaciones, bloqueo de billetera durante revisión, actualización de un panel abierto, error/reintento, dos modalidades, pedidos terminales, historial extenso e imagen autenticada.

## Hallazgos y límites pendientes

1. El mapper de dominio compartido no conserva `tax` y tiene valores de respaldo para otros consumidores. El nuevo detalle evita ese problema leyendo los campos financieros y logísticos de la respuesta completa. No se cambió el mapper global ni el cálculo del backend.
2. El detalle del servidor selecciona a veces sólo `driver.userId`, sin nombre/teléfono/vehículo. Se muestra «Chofer asignado» y se mantiene el seguimiento existente; no se fabrica una identidad ni una ubicación.
3. La aprobación de transferencia y los importes del pedido pueden llegar en actualizaciones distintas. Se muestra el estado real de la evidencia y el saldo oficial, sin dar por pagado un saldo adicional sólo porque existe un comprobante aprobado. El refresco mantiene el comportamiento existente.
4. Algunos registros carecen de desglose, fecha, dirección o evidencia consultable. Se informa la ausencia; no se generan documentos ni datos de sustitución.
5. Los controles de solicitudes locales y ciertas políticas heredadas siguen siendo parte del MVP. No se migraron reglas locales a producción ni se alteró su cálculo en este trabajo.
6. El fallo de catálogo vivo requiere revisar sus datos o el contrato de esa prueba por separado; no se alteró la base para hacerla pasar.
7. La prueba previa de Beneficios en `tests/ux.spec.cjs` espera «1540 puntos disponibles» del estado local; su fixture actual devuelve una lista vacía a la consulta del servidor. Falla antes de entrar al detalle o al chat, y la aserción no se cambió para ocultar el fallo. Revisar esa preparación de datos por separado.
8. Pendientes en Android/iOS físicos: gesto de cierre y navegación, teclado y carga desde cámara/galería, permisos, pantalla con recortes, escala del sistema, lectores de pantalla, conectividad real y recepción real del socket. Los escenarios de interfaz usan respuestas controladas y no ejecutan pagos o cancelaciones en la base real.

## Evidencia visual

Datos exclusivamente de prueba, sin información personal real. La captura previa corresponde a la pantalla anterior; las posteriores muestran el resultado en navegador con tamaño móvil. No se presentan como capturas de un dispositivo físico.

| Antes | Después |
| --- | --- |
| ![Detalle anterior](../artifacts/request-detail/before.png) | ![Seguimiento y agenda](../artifacts/request-detail/after-pickup.png) |

Otras vistas:

- [Pago pendiente](../artifacts/request-detail/after-payment-pending.png).
- [Comprobante en verificación](../artifacts/request-detail/after-transfer-review.png).
- [Transferencia aprobada con panel actualizado](../artifacts/request-detail/after-transfer-approved.png).
- [Listo para retiro y código](../artifacts/request-detail/after-ready-pickup.png).
- [Resumen económico](../artifacts/request-detail/after-value.png).
- [Prendas y servicios](../artifacts/request-detail/after-items.png).
- [Historial agrupado](../artifacts/request-detail/after-history.png).
- [Opciones](../artifacts/request-detail/after-options.png).
- [Procesamiento en planta a 320 px](../artifacts/request-detail/after-small.png).
- [Texto ampliado](../artifacts/request-detail/after-large-text.png).

## Corrección posterior: quién puede reprogramar

La regla de reprogramación descrita en la versión inicial de este informe fue sustituida por la instrucción posterior del usuario. El cliente no sustituye horarios vencidos ni modifica la recogida; sólo puede cambiar la salida mientras el pedido permanece en planta y la franja sigue vigente. Administración y supervisión gestionan los vencidos desde Web. Esta corrección sí incluye una validación en LaundryBackend. Ver [regla vigente y validación](client-rescheduling-policy.md).
