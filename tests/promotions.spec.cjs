const { test, expect } = require("./support/fixtures.cjs");

const cors = { "access-control-allow-origin": "*" };
// PNG de 1x1 de un color plano: solo prueba que la imagen se ajusta al contenedor.
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

const christmas = {
  id: "p-1",
  code: "NAVIDAD2026",
  name: "Especial de Navidad",
  discountType: "PERCENTAGE",
  discountValue: "20",
  minOrderAmount: "20",
  description: "Disfruta las fiestas con tus prendas impecables. No acumulable con otras promociones.",
  validUntil: "2026-12-25T00:00:00.000Z",
  firstOrderOnly: false,
  maxUsesPerCustomer: 1,
  imageUrl: "/api/v1/catalog/promotions/p-1/image",
};
const fixed = {
  id: "p-2",
  code: "AHORRA5",
  name: "Ahorro en edredones",
  discountType: "FIXED",
  discountValue: "5",
  minOrderAmount: "0",
  description: "Cinco dólares menos en tu próxima solicitud.",
  validUntil: "2026-12-31T00:00:00.000Z",
  imageUrl: null,
};
const broken = { ...fixed, id: "p-3", code: "FRESH15", name: "Fresh 15", discountType: "PERCENTAGE", discountValue: "15", imageUrl: "/api/v1/catalog/promotions/p-3/image" };

async function servePromotions(page, list) {
  await page.route("**/api/v1/catalog/promotions", (route) =>
    route.request().method() === "OPTIONS"
      ? route.fallback()
      : route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify(list) }),
  );
  await page.route("**/api/v1/catalog/promotions/p-1/image", (route) =>
    route.fulfill({ status: 200, headers: cors, contentType: "image/png", body: PIXEL }),
  );
  await page.route("**/api/v1/catalog/promotions/p-3/image", (route) =>
    route.fulfill({ status: 404, headers: cors, body: "" }),
  );
}

async function openHome(page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Tu solicitud activa", { exact: true })).toBeVisible();
}

test("Inicio muestra promociones generales y excluye cupones canjeados por puntos", async ({ page }) => {
  await servePromotions(page, [christmas,
    { ...fixed, code: "CANJE-A7EA0F3B", name: "Recompensa personal de puntos", isPersonal: true },
    { ...fixed, code: "CANJE-7FAA3BDE", name: "Cupon antiguo en cache" },
  ]);
  await openHome(page);
  await expect(page.getByText("Especial de Navidad", { exact: true })).toBeVisible();
  await expect(page.getByText("Recompensa personal de puntos", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Cupon antiguo en cache", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Ver todas las promociones" }).click();
  await expect(page.getByText("Recompensa personal de puntos", { exact: true })).toHaveCount(0);
});


test("sin promociones: banner corporativo compacto con una sola acción de nueva solicitud", async ({ page }) => {
  await servePromotions(page, []);
  await openHome(page);
  await expect(page.getByText("Ropa fresca, tiempo para ti.")).toBeVisible();
  await expect(page.getByText("Promociones para ti")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Solicitar", exact: true })).toHaveCount(1);
  await page.screenshot({ path: "test-results/promotions-home-empty.png" });
});

test("una promoción: banner fijo a todo el ancho, sin indicadores, y detalle con condiciones", async ({ page }) => {
  await servePromotions(page, [christmas]);
  await openHome(page);
  await expect(page.getByText("Ropa fresca, tiempo para ti.")).toHaveCount(0);
  const banner = page.getByRole("button", { name: /Especial de Navidad\. 20% de descuento/ });
  await expect(banner).toBeVisible();
  await expect(page.getByText("En pedidos desde $20.00")).toBeVisible();
  await expect(page.getByText("Ver promoción")).toBeVisible();
  // El código no se repite en el banner.
  await expect(page.getByText("NAVIDAD2026")).toHaveCount(0);
  // La acción principal sigue visible y separada.
  await expect(page.getByRole("tab", { name: "Solicitar", exact: true })).toBeVisible();
  const box = await banner.boundingBox();
  const viewport = page.viewportSize();
  expect(box.width).toBeGreaterThan(viewport.width - 48);
  await page.screenshot({ path: "test-results/promotions-home-single.png" });

  await banner.click();
  await expect(page.getByText("Detalle de promoción")).toBeVisible();
  await expect(page.getByText("Condiciones")).toBeVisible();
  await expect(page.getByText("Pedido mínimo de $20.00")).toBeVisible();
  await expect(page.getByText("Válido hasta el 25 dic. 2026")).toBeVisible();
  await expect(page.getByText("Un uso por cliente")).toBeVisible();
  await expect(page.getByText(/No acumulable con otras promociones/)).toBeVisible();
  await expect(page.getByText("NAVIDAD2026", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/promotions-detail.png" });

  await page.getByRole("button", { name: "Usar promoción", exact: true }).click();
  await expect(page.getByText("Detalle de promoción")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Elegir fecha y horario", exact: true })).toBeVisible();
});

test("varias promociones: carrusel con indicadores y Ver todas abre Beneficios en Promociones", async ({ page }) => {
  await servePromotions(page, [christmas, fixed, broken]);
  await openHome(page);
  await expect(page.getByRole("button", { name: /Especial de Navidad/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Ahorro en edredones\. \$5\.00 de descuento/ })).toHaveCount(1);
  await expect(page.getByLabel("Promociones, 1 de 3")).toBeVisible();
  await page.screenshot({ path: "test-results/promotions-home-carousel.png" });

  // Beneficios queda en otra pestaña: "Ver todas" debe volver a Promociones.
  await page.getByRole("tab", { name: "Beneficios", exact: true }).click();
  await page.getByRole("radio", { name: "Recompensas" }).click();
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  await page.getByRole("button", { name: "Ver todas las promociones" }).click();
  await expect(page.getByText("Disponibles para ti")).toBeVisible();
  await expect(page.getByText("3 promociones")).toBeVisible();
  await expect(page.getByRole("button", { name: "Usar promoción", exact: true })).toHaveCount(3);
  // La imagen rota no bloquea la tarjeta y el código ya no es el título.
  await expect(page.getByText("FRESH15", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Usar NAVIDAD2026/ })).toHaveCount(0);
  await page.screenshot({ path: "test-results/promotions-benefits.png", fullPage: true });

  // Acceso directo desde la tarjeta, sin pasar por el detalle.
  await page.getByRole("button", { name: "Usar promoción", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Elegir fecha y horario", exact: true })).toBeVisible();
});

test("en una pantalla angosta el banner y las tarjetas no desbordan", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await servePromotions(page, [christmas, fixed]);
  await openHome(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: "test-results/promotions-home-narrow.png" });
  await page.getByRole("button", { name: "Ver todas las promociones" }).click();
  await expect(page.getByText("Disponibles para ti")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: "test-results/promotions-benefits-narrow.png", fullPage: true });
});

test("arrastrar promociones con mouse alinea la última tarjeta sin abrirla y permite volver", async ({ page }) => {
  await servePromotions(page, [christmas, fixed]);
  await openHome(page);
  const track = page.getByRole("region", { name: "Promociones disponibles" });
  const box = await track.boundingBox();
  const drag = async (from, to) => {
    await page.mouse.move(box.x + from, box.y + 65);
    await page.mouse.down();
    await page.mouse.move(box.x + to, box.y + 70, { steps: 15 });
    await page.mouse.up();
  };
  await drag(box.width - 40, 30);
  await expect(page.getByLabel("Promociones, 2 de 2")).toBeVisible();
  await expect.poll(() => track.evaluate(el => Math.abs(el.children[1].getBoundingClientRect().left - el.getBoundingClientRect().left))).toBeLessThan(2);
  await expect(page.getByText("Detalle de promoción", { exact: true })).toHaveCount(0);
  await drag(30, box.width - 40);
  await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBeLessThan(2);
  await page.getByRole("button", { name: /Especial de Navidad\. 20% de descuento/ }).click();
  await expect(page.getByText("Detalle de promoción", { exact: true })).toBeVisible();
});

test.describe("gestos táctiles del carrusel", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("desliza sobre las tarjetas en ambos sentidos y conserva el scroll vertical de Inicio", async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 720 });
    const warnings = [];
    page.on("console", message => { if (message.text().includes("ScrollView doesn't take rejection")) warnings.push(message.text()); });
    await servePromotions(page, [christmas, fixed, broken]);
    await openHome(page);
    const track = page.getByRole("region", { name: "Promociones disponibles" });
    const box = await track.boundingBox();
    const session = await page.context().newCDPSession(page);
    const swipe = async (x, y, dx, dy) => {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let i = 1; i <= 12; i++) {
        await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * i / 12, y: y + dy * i / 12 }] });
        await page.waitForTimeout(20);
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await swipe(box.x + box.width - 30, box.y + 90, -box.width * 0.75, 8);
    await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBeGreaterThan(100);
    await expect(page.getByText("Detalle de promoción", { exact: true })).toHaveCount(0);
    await page.waitForTimeout(400);
    await swipe(box.x + 30, box.y + 90, box.width * 0.75, -8);
    await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBeLessThan(2);
    await swipe(box.x + 120, box.y + 100, 5, -180);
    await expect.poll(async () => (await track.boundingBox()).y).toBeLessThan(box.y - 30);
    expect(warnings).toEqual([]);
  });
});
