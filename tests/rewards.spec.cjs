const { test, expect } = require("./support/fixtures.cjs");
const cors = { "access-control-allow-origin": "*" };
const reward = { id: "reward-coupon", title: "Cupón de recompensa", description: "Descuento por tus puntos", pointsCost: 50, fulfillmentType: "PROMO_COUPON", couponDiscountType: "PERCENTAGE", couponDiscountValue: 10, active: true };
const redemption = (id, code, couponStatus = "AVAILABLE") => ({
  id, customerId: "server-customer-uuid-different-from-user", rewardId: reward.id,
  pointsCost: 50, status: code ? "APPROVED" : "PENDING", generatedPromoCode: code,
  couponStatus: code ? couponStatus : null, createdAt: "2026-12-08T15:00:00Z", reward: { title: reward.title },
});
async function api(page, initial = []) {
  const state = { rows: initial, balance: 200, fail: false, posts: 0, gets: 0 };
  const send = (route, body, status = 200) => route.fulfill({ status, headers: cors, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/v1/points", (route) => route.request().method() === "OPTIONS" ? route.fallback() : send(route, { balance: state.balance, entries: [] }));
  await page.route("**/api/v1/catalog/rewards", (route) => route.request().method() === "OPTIONS" ? route.fallback() : send(route, [reward]));
  await page.route("**/api/v1/redemptions", (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    state.gets++;
    return state.fail ? send(route, { message: "Sin conexión" }, 503) : send(route, state.rows);
  });
  await page.route("**/api/v1/points/redeem", (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    state.posts++;
    state.balance -= reward.pointsCost;
    const row = redemption(`new-${state.posts}`, null);
    state.rows.unshift(row);
    return send(route, row, 201);
  });
  return state;
}
async function openRewards(page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Tu solicitud activa", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Beneficios", exact: true }).click();
  await page.getByRole("radio", { name: "Recompensas", exact: true }).click();
  await expect(page.getByText("Mis canjes", { exact: true })).toBeVisible();
}

test("Mis canjes muestra ambos códigos con identidad distinta y oculta el uso del cupón consumido", async ({ page }) => {
  await api(page, [redemption("second", "CANJE-SECOND"), redemption("first", "CANJE-FIRST", "USED")]);
  await openRewards(page);
  await expect(page.getByText("Cupón personal: CANJE-SECOND", { exact: true })).toBeVisible();
  await expect(page.getByText("Cupón personal: CANJE-FIRST", { exact: true })).toBeVisible();
  await expect(page.getByText("Cupón utilizado en una solicitud", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Usar CANJE-FIRST", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Usar CANJE-SECOND", exact: true })).toBeVisible();
});

test("volver a Beneficios actualiza aprobación, código y consumo sin reiniciar la app", async ({ page }) => {
  const state = await api(page, [redemption("pending", null)]);
  await openRewards(page);
  await expect(page.getByText("Pendiente de aprobación", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  state.rows = [redemption("pending", "CANJE-APPROVED")];
  await page.getByRole("tab", { name: "Beneficios", exact: true }).click();
  await expect(page.getByRole("button", { name: "Usar CANJE-APPROVED", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Inicio", exact: true }).click();
  state.rows[0].couponStatus = "USED";
  await page.getByRole("tab", { name: "Beneficios", exact: true }).click();
  await expect(page.getByText("Cupón utilizado en una solicitud", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Usar CANJE-APPROVED", exact: true })).toHaveCount(0);
});

test("un canje confirmado aparece aunque falle la actualización, sin volver a gastar puntos", async ({ page }) => {
  const state = await api(page);
  await openRewards(page);
  const redeem = page.getByRole("button", { name: "Canjear Cupón de recompensa", exact: true });
  await expect(redeem).toBeEnabled();
  state.fail = true;
  await redeem.click();
  await expect(page.getByText("Pendiente de aprobación", { exact: true })).toBeVisible();
  await expect(page.getByText("Canje solicitado. Pendiente de aprobación.", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "No se pudieron actualizar tus puntos o canjes" })).toBeVisible();
  expect(state.posts).toBe(1);
  state.fail = false;
  await page.getByRole("button", { name: "Actualizar mis canjes", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "No se pudieron actualizar tus puntos o canjes" })).toHaveCount(0);
  await expect(page.getByText("Pendiente de aprobación", { exact: true })).toHaveCount(1);
  expect(state.posts).toBe(1);
});
