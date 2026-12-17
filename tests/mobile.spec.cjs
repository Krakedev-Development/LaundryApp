const { test, expect } = require("./support/fixtures.cjs");
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Tu solicitud activa", { exact: true })).toBeVisible();
});
async function slot(page) {
  await page
    .getByRole("button", { name: "Elegir fecha y horario", exact: true })
    .click();
  await page
    .getByRole("radio", { name: /^\d{4}-\d{2}-\d{2} ·/ })
    .last()
    .click();
}
test("client sections preserve filters and the bottom bar while switching tabs", async ({
  page,
}) => {
  await page.getByRole("tab", { name: "Pedidos", exact: true }).click();
  await page.getByRole("radio", { name: "Historial", exact: true }).click();
  await page
    .getByRole("button", { name: "Filtrar modalidad", exact: true })
    .click();
  await page
    .getByRole("radio", {
      name: "Pick up · recogida a domicilio y retiro en sede",
      exact: true,
    })
    .click();
  const bar = page.getByRole("tablist");
  const initialBounds = await bar.boundingBox();
  for (const name of ["Beneficios", "Perfil", "Inicio", "Pedidos"]) {
    await page.getByRole("tab", { name, exact: true }).click();
    await expect(page.getByRole("tab", { name, exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(bar).toHaveCount(1);
    expect(await bar.boundingBox()).toEqual(initialBounds);
    await expect(
      page.getByRole("button", { name: "Abrir menú lateral", exact: true }),
    ).toHaveCount(0);
  }
  await expect(
    page.getByRole("radio", { name: "Historial", exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", {
      name: "Pick up · recogida a domicilio y retiro en sede",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Pick up · recogida a domicilio y retiro en sede",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("radio", {
      name: "Pick up · recogida a domicilio y retiro en sede",
      exact: true,
    }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("tab", { name: "Inicio", exact: true }).click();
    await expect(page.getByText("Tu solicitud activa", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Cerrar panel", exact: true }),
    ).not.toBeVisible();
    await page.getByRole("tab", { name: "Pedidos", exact: true }).click();
    await expect(
      page.getByRole("radio", { name: "Historial", exact: true }),
    ).toBeChecked();
  }
});
test("returning from tracking reuses the order detail and back returns to its origin", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Ver detalle de SOL-4587", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ver seguimiento", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Seguimiento", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Volver al detalle", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Detalle del pedido", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Volver a Pedidos", exact: true }).click();
  await expect(page.getByText("Tu solicitud activa", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Atrás", exact: true }),
  ).not.toBeVisible();
});
test("opening addresses from a request preserves its draft and returns to the same step", async ({
  page,
}) => {
  await page.getByRole("tab", { name: "Solicitar", exact: true }).click();
  const address = page.getByRole("radio", { name: /^Casa ·/ });
  await page
    .getByRole("button", { name: "Elegir dirección", exact: true })
    .click();
  await address.click();
  await slot(page);
  await page
    .getByRole("button", { name: "Elegir dirección", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Administrar direcciones", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Direcciones guardadas", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Atrás", exact: true }).click();
  await page
    .getByRole("button", { name: "Elegir dirección", exact: true })
    .click();
  await expect(address).toBeChecked();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page
    .getByRole("button", { name: "Elegir fecha y horario", exact: true })
    .click();
  await expect(
    page.getByRole("radio", { name: /^\d{4}-\d{2}-\d{2} ·/ }).last(),
  ).toBeChecked();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(
    page.getByRole("radio", {
      name: "Chofer entrega en domicilio",
      exact: true,
    }),
  ).toBeVisible();
});
test("profile lives in account without a role; billing and addresses persist across reload", async ({
  page,
}) => {
  await expect(
    page.getByText("maria.torres@gmail.com", { exact: true }),
  ).not.toBeVisible();
  await page.getByRole("tab", { name: "Perfil", exact: true }).click();
  await expect(
    page.getByText("María Elena Torres", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("maria.torres@gmail.com", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Cliente", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Tu cuenta Laundry", { exact: true })).toHaveCount(0);
  await expect(
    page.getByText("Los datos de tu perfil están en el menú lateral.", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Abrir menú lateral", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Direcciones guardadas", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Añadir dirección", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Nombre de dirección", exact: true })
    .fill("Oficina nueva");
  await page
    .getByRole("textbox", { name: "Dirección completa", exact: true })
    .fill("Calle Prueba 123");
  await page
    .getByRole("button", { name: "Guardar dirección", exact: true })
    .click();
  await expect(page.getByText("Oficina nueva", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Perfil", exact: true }).click();
  await page
    .getByRole("button", { name: "Datos de facturación", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Abrir menú lateral", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Nombre o razón social", exact: true })
    .fill("Laundry Cliente Test");
  await page
    .getByRole("button", { name: "Guardar datos de facturación", exact: true })
    .click();
  await expect(page.getByText("Datos de facturación guardados.")).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Perfil", exact: true }).click();
  await page
    .getByRole("button", { name: "Datos de facturación", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Nombre o razón social", exact: true }),
  ).toHaveValue("Laundry Cliente Test");
});
for (const inbound of ["domicilio"])
  for (const outbound of ["domicilio", "sede"]) {
    test(`five-step request ${inbound} to ${outbound}`, async ({ page }) => {
      await page
        .getByRole("button", { name: "Nueva solicitud", exact: true })
        .click();
      await expect(
        page.getByRole("radio", { name: "Entrego en sede", exact: true }),
      ).toHaveCount(0);
      await page
        .getByRole("button", {
          name: inbound === "domicilio" ? "Elegir dirección" : "Elegir sede",
          exact: true,
        })
        .click();
      await page
        .getByRole("radio", {
          name:
            inbound === "domicilio"
              ? /^Casa ·/
              : /^Sede Central Norte - Planta 1 ·/,
        })
        .click();
      await slot(page);
      await page
        .getByRole("button", { name: "Continuar", exact: true })
        .click();
      await page
        .getByRole("radio", {
          name:
            outbound === "domicilio"
              ? "Chofer entrega en domicilio"
              : "Pick up · retiro en sede",
          exact: true,
        })
        .click();
      await page
        .getByRole("button", {
          name: outbound === "domicilio" ? "Elegir dirección" : "Elegir sede",
          exact: true,
        })
        .click();
      await page
        .getByRole("radio", {
          name:
            outbound === "domicilio"
              ? /^Casa ·/
              : /^Sede Central Norte - Planta 1 ·/,
        })
        .click();
      await slot(page);
      await page
        .getByRole("button", { name: "Continuar", exact: true })
        .click();
      await expect(
        page.getByText("Catálogo completo", { exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Continuar", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Continuar", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Aplicar promoción", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Elegir método de pago", exact: true })
        .click();
      await page
        .getByRole("radio", { name: "Transferencia", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Confirmar solicitud", exact: true })
        .click();
      await expect(
        page.getByText("Solicitud agendada", { exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Ver mi solicitud", exact: true })
        .click();
      await expect(
        page
          .getByText(
            inbound === "domicilio"
              ? "Chofer asignado"
              : "Esperando entrega en sede",
            { exact: true },
          )
          .filter({ visible: true })
          .first(),
      ).toBeVisible();
      await page
        .getByRole("button", { name: /^Mostrar código ·/ })
        .first()
        .click();
      await expect(
        page.getByRole("heading", { name: /^Código manual:/ }),
      ).toBeVisible();
    });
  }
