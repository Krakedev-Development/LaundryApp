const { test, expect } = require("./support/fixtures.cjs");
const { open, proof } = require("./support/detailFixture.cjs");
const rich = {
  status: "PICKUP_ASSIGNED",
  itemsSubtotal: "10.50",
  extrasTotal: "0",
  discount: "1.05",
  membershipDiscount: "0",
  logisticsFee: "1.50",
  tax: "1.64",
  scheduling: {
    requiresReschedule: false,
    expiredLegs: [],
    timezone: "America/Guayaquil",
  },
  legs: [
    {
      id: "in",
      kind: "INBOUND",
      method: "DRIVER",
      addressText: "Dirección de prueba",
      driver: { userId: "driver-test" },
      slot: {
        id: "slot-in",
        date: "2026-12-18T00:00:00Z",
        startTime: "10:00",
        endTime: "12:00",
      },
    },
    {
      id: "out",
      kind: "OUTBOUND",
      method: "CUSTOMER",
      slot: {
        id: "slot-out",
        date: "2026-12-20T00:00:00Z",
        startTime: "14:00",
        endTime: "16:00",
      },
    },
  ],
  items: [1, 2, 3, 4].map((n) => ({
    id: `line-${n}`,
    garmentId: `garment-${n}`,
    serviceId: "service",
    quantity: n,
    unitPrice: "1.05",
    garment: { name: `Prenda de prueba ${n}` },
    service: { name: "Lavado" },
  })),
  events: [0, 1, 2, 3, 4].map((n) => ({
    id: `event-${n}`,
    status: "PICKUP_ASSIGNED",
    title: n < 2 ? "Programación actualizada" : `Actividad de prueba ${n}`,
    description: "Registro autorizado de prueba",
    createdAt: `2026-12-17T${10 + n}:00:00Z`,
  })),
};
const capture = async (page, name) => {
  const panel = page.getByRole("dialog").locator('[aria-modal="true"]').first();
  if (await panel.count()) await expect(panel).toHaveCSS("opacity", "1");
  await page.screenshot({ path: `artifacts/request-detail/${name}.png` });
};
const close = async (page) => {
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Cerrar panel", exact: true }),
  ).toHaveCount(0);
};
test("estructura compacta, conceptos oficiales y consultas sin lecturas duplicadas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const state = await open(page, [proof("APPROVED")], false, rich);
  if (process.env.LAUNDRY_CAPTURE_BEFORE) {
    await capture(page, "before");
    return;
  }
  await expect(
    page.getByRole("heading", { name: "Detalle del pedido", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(
    page.getByText("Preparando tu recogida", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Chofer asignado", { exact: true }).last(),
  ).toBeVisible();
  await capture(page, "after-pickup");
  await expect(
    page.getByText("Transferencia aprobada", { exact: true }),
  ).toBeVisible();
  const reads = state.reads;
  await page
    .getByRole("button", { name: "Ver resumen de valor", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Resumen de valor", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("$1.64", { exact: true })).toBeVisible();
  await expect(page.getByText("−$1.05", { exact: true })).toBeVisible();
  await capture(page, "after-value");
  await close(page);
  await page
    .getByRole("button", { name: "Ver detalle de prendas", exact: true })
    .click();
  await expect(
    page.getByText("Prenda de prueba 4", { exact: true }),
  ).toBeVisible();
  await capture(page, "after-items");
  await close(page);
  await page
    .getByRole("button", { name: "Ver historial completo", exact: true })
    .click();
  await expect(
    page.getByText("Programación actualizada", { exact: true }),
  ).toHaveCount(2);
  await capture(page, "after-history");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Historial completo", exact: true }),
  ).toHaveCount(0);
  expect(state.reads).toBe(reads);
  expect(state.writes).toEqual([]);
  await page
    .getByRole("button", { name: "Opciones de solicitud", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Cancelar solicitud", exact: true }),
  ).toBeVisible();
  await capture(page, "after-options");
});
test("comprobante pendiente actualiza dentro del panel y bloquea otro cobro", async ({
  page,
}) => {
  await page.clock.install();
  const state = await open(page, [proof("PENDING_REVIEW")], false, rich);
  await expect(
    page.getByText("Comprobante en verificación", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Pagar pedido", exact: true }),
  ).toHaveCount(0);
  await capture(page, "after-transfer-review");
  await page
    .getByRole("button", { name: "Consultar pago y ajustes", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pagar con billetera", exact: true }),
  ).toHaveCount(0);
  Object.assign(state.order, {
    amountDue: "0",
    amountPaid: "12.59",
    paymentStatus: "PAID",
    transferProofs: [proof("APPROVED")],
    version: 5,
  });
  await page.clock.fastForward(21_000);
  await expect(
    page
      .getByRole("dialog")
      .getByRole("heading", { name: "Pago del pedido", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Transferencia aprobada", { exact: true }).last(),
  ).toBeVisible();
  await capture(page, "after-transfer-approved");
  expect(state.writes).toEqual([]);
});
test("ajuste conserva decisión y versión oficiales y evita envío doble", async ({
  page,
}) => {
  const state = await open(page, [], false, {
    ...rich,
    status: "CUSTOMER_APPROVAL_PENDING",
    _adjustments: [
      {
        id: "adjust-1",
        type: "EXTRA_ITEM",
        customerMessage: "Prenda adicional registrada",
        amountDifference: "2",
        requiresCustomerApproval: true,
        status: "PENDING_CUSTOMER",
        createdAt: "2026-12-17T14:00:00Z",
      },
    ],
  });
  await page
    .getByRole("button", { name: "Consultar ajuste", exact: true })
    .click();
  const approve = page.getByRole("button", { name: "Aprobar", exact: true });
  await approve.dblclick();
  await expect(approve).toHaveCount(0);
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0][2]).toEqual({ approve: true, expectedVersion: 4 });
  await close(page);
  await page
    .getByRole("button", { name: "Ver resumen de valor", exact: true })
    .click();
  await expect(
    page.getByText("Prenda adicional registrada", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Aplicado", { exact: true })).toBeVisible();
});
for (const [status, mode, type] of [
  ["READY_FOR_PICKUP", "HOME_STORE", "FACILITY_TO_CUSTOMER"],
  ["ARRIVED_FOR_DELIVERY", "HOME_HOME", "DRIVER_TO_CUSTOMER"],
  ["ARRIVED_FOR_PICKUP", "HOME_HOME", "CUSTOMER_TO_DRIVER"],
])
  test(`código autorizado sólo por acción: ${type}`, async ({ page }) => {
    const state = await open(page, [proof("APPROVED")], false, {
      ...rich,
      status,
      mode,
      legs: rich.legs.map((leg) =>
        leg.kind === "OUTBOUND" && mode === "HOME_HOME"
          ? {
              ...leg,
              method: "DRIVER",
              addressText: "Dirección de entrega de prueba",
            }
          : leg,
      ),
    });
    expect(state.writes).toEqual([]);
    await page
      .getByRole("button", { name: "Mostrar código", exact: true })
      .click();
    await expect(page.getByTestId("handoff_code")).toBeVisible();
    expect(state.writes).toHaveLength(1);
    expect(state.writes[0][2]).toEqual({ type });
    if (status === "READY_FOR_PICKUP")
      await capture(page, "after-ready-pickup");
  });
test("horario vencido no ofrece reprogramación al cliente", async ({
  page,
}) => {
  await page.clock.install();
  const state = await open(page, [proof("APPROVED")], false, {
    ...rich,
    status: "CONFIRMED",
  });
  state.order.scheduling.requiresReschedule = true;
  state.order.scheduling.expiredLegs = ["INBOUND"];
  state.order.version++;
  await page.clock.fastForward(21_000);
  await expect(
    page.getByRole("button", {
      name: "Seleccionar nuevo horario",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Necesitamos actualizar tu horario", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Opciones de solicitud", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Reprogramar|Cambiar modalidad/ }),
  ).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("en planta sólo permite modificar salida y se bloquea si la franja vence durante la edición", async ({
  page,
}) => {
  await page.clock.install();
  const state = await open(page, [proof("APPROVED")], false, {
    ...rich,
    status: "IN_PROCESS",
  });
  await page
    .getByRole("button", { name: "Opciones de solicitud", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reprogramar entrega o retiro", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Guardar nueva agenda", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", {
      name: "Entrada · recogida a domicilio",
      exact: true,
    }),
  ).toHaveCount(0);
  state.order.scheduling.requiresReschedule = false;
  state.order.scheduling.expiredLegs = ["OUTBOUND"];
  state.order.legs[1].slot.date = "2000-01-01";
  await page.clock.fastForward(21_000);
  await expect(
    page.getByRole("button", { name: "Guardar nueva agenda", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      "La reprogramación ya no está disponible para el cliente. La sede debe coordinar los horarios vencidos.",
      { exact: true },
    ),
  ).toBeVisible();
  expect(state.writes).toEqual([]);
});

test("fallo de actualización conserva datos y bloquea billetera hasta reintentar", async ({
  page,
}) => {
  await page.clock.install();
  const state = await open(page, [], false, rich);
  await expect(
    page.getByRole("button", { name: "Pagar pedido", exact: true }),
  ).toBeVisible();
  await capture(page, "after-payment-pending");
  state.failDetail = true;
  await page.clock.fastForward(21_000);
  await expect(
    page.getByRole("button", { name: "Actualizar pago", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Preparando tu recogida", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Pagar pedido", exact: true }),
  ).toHaveCount(0);
  state.failDetail = false;
  await page
    .getByRole("button", { name: "Actualizar pago", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pagar pedido", exact: true }),
  ).toBeVisible();
  expect(state.writes).toEqual([]);
});
test("constancias muestran imagen protegida y regresan al panel de documentos", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/image")) requests.push(request);
  });
  await open(page, [proof("APPROVED")], false, rich);
  await page
    .getByRole("button", { name: "Comprobantes y constancias", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ver imagen del comprobante", exact: true })
    .click();
  await expect(
    page.getByRole("img", {
      name: "Comprobante enviado para este pedido",
      exact: true,
    }),
  ).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0].headers().authorization).toBe("Bearer transfer-ui-access");
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Comprobantes y constancias",
      exact: true,
    }),
  ).toBeVisible();
});
for (const status of ["CANCELLED", "COMPLETED"])
  test(`pedido ${status} permite consulta sin acciones improcedentes`, async ({
    page,
  }) => {
    const state = await open(page, [proof("APPROVED")], false, {
      ...rich,
      status,
    });
    await expect(
      page.getByRole("button", { name: "Opciones de solicitud", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Mostrar código", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Pagar pedido", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Ver historial completo", exact: true })
      .click();
    await expect(
      page.getByText("Programación actualizada", { exact: true }),
    ).toHaveCount(2);
    expect(state.writes).toEqual([]);
  });
test("historial extenso virtualizado permite regresar al detalle", async ({
  page,
}) => {
  await open(page, [proof("APPROVED")], false, {
    ...rich,
    events: Array.from({ length: 120 }, (_, n) => ({
      id: `long-${n}`,
      status: "IN_PROCESS",
      title: `Registro extenso ${n}`,
      createdAt: new Date(Date.UTC(2026, 11, 17, 10, n)).toISOString(),
    })),
  });
  await page
    .getByRole("button", { name: "Ver historial completo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Historial completo", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByLabel("Historial completo del pedido")
      .getByText("Registro extenso 119", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cerrar panel", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Historial completo del pedido").evaluate((node) => {
    node.scrollTop = node.scrollHeight;
    node.dispatchEvent(new Event("scroll", { bubbles: true }));
  });
  await expect(
    page
      .getByLabel("Historial completo del pedido")
      .getByText("Registro extenso 0", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Volver al detalle", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Detalle del pedido", exact: true }),
  ).toBeVisible();
});
test("320–390 px y fuente ampliada mantienen controles accesibles sin desbordar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, [proof("APPROVED")], false, {
    ...rich,
    status: "IN_PROCESS",
  });
  await expect(
    page.getByText("Estamos cuidando tus prendas", { exact: true }),
  ).toBeVisible();
  await capture(page, "after-small");
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({
    content:
      '[dir="auto"] { font-size: 125% !important; line-height: 1.45 !important; }',
  });
  await page
    .getByRole("button", { name: "Ver resumen de valor", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Cerrar panel", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await capture(page, "after-large-text");
});
test("cancelación conserva confirmación, motivo y versión del servidor", async ({
  page,
}) => {
  const state = await open(page, [proof("APPROVED")], false, rich);
  await page
    .getByRole("button", { name: "Opciones de solicitud", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Cancelar solicitud", exact: true })
    .click();
  const confirm = page.getByRole("button", {
    name: "Confirmar cancelación",
    exact: true,
  });
  await expect(confirm).toBeDisabled();
  await page
    .getByRole("radio", { name: "Ya no necesito el servicio", exact: true })
    .click();
  await confirm.click();
  await expect(
    page.getByText("Tu pedido fue cancelado", { exact: true }),
  ).toBeVisible();
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0][2]).toEqual({
    reason: "Ya no necesito el servicio",
    expectedVersion: 4,
  });
});
test("peso pendiente e importes ausentes no simulan un pago ni impuestos calculados", async ({
  page,
}) => {
  const state = await open(page, [], false, {
    status: "WEIGHING",
    pricingModel: "PER_WEIGHT",
    pricingStatus: "PENDING_WEIGHT",
    total: undefined,
    amountDue: undefined,
    amountPaid: undefined,
    tax: undefined,
  });
  await expect(page.getByText("Por calcular", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Pagar pedido", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Ver resumen de valor", exact: true })
    .click();
  await expect(
    page.getByText(
      "El servidor no ha proporcionado todos los conceptos. Se conserva el total registrado.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByText("No disponible", { exact: true }).first(),
  ).toBeVisible();
  expect(state.writes).toEqual([]);
});
test("incidencia conserva información autorizada y se consulta sin mapa permanente", async ({
  page,
}) => {
  const state = await open(page, [proof("APPROVED")], false, {
    ...rich,
    status: "INCIDENT",
    _incidents: [
      {
        id: "inc-test",
        orderId: "5b7c1f0e-3a2d-4c8b-9e61-0f2a4d6c8e10",
        type: "GARMENT_DAMAGE",
        severity: "LOW",
        status: "RESOLVED",
        description: "Incidencia de prueba autorizada",
        resolution: "Solución acordada de prueba",
        createdAt: "2026-12-17T14:00:00Z",
        photos: [],
        adjustments: [],
      },
    ],
  });
  await expect(
    page.getByText("Tu pedido requiere revisión", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Consultar incidencias y evidencias",
      exact: true,
    })
    .click();
  await expect(
    page.getByText("Incidencia de prueba autorizada", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Resolución: Solución acordada de prueba", { exact: true }),
  ).toBeVisible();
  expect(state.writes).toEqual([]);
});
for (const status of ["DELIVERED", "COMPLETED"])
  test(`saldo adicional conserva el bloqueo financiero original: ${status}`, async ({
    page,
  }) => {
    const state = await open(page, [], false, { ...rich, status });
    if (status === "COMPLETED") {
      await expect(
        page.getByRole("button", {
          name: "Opciones de solicitud",
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Pagar pedido", exact: true }),
      ).toHaveCount(0);
      expect(state.writes).toEqual([]);
      return;
    }
    await page
      .getByRole("button", { name: "Pagar pedido", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Pagar con billetera", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Pagar con billetera", exact: true }),
    ).toHaveCount(0);
    expect(state.payments).toEqual([{ expectedVersion: 4 }]);
    expect(state.order.status).toBe("DELIVERED");
  });
