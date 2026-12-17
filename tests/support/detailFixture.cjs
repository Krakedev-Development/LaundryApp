const ID = "5b7c1f0e-3a2d-4c8b-9e61-0f2a4d6c8e10";
const cors = { "access-control-allow-origin": "*" };
const proof = (status) => ({
  id: "proof-1",
  orderId: ID,
  amount: "12.59",
  status,
  mimeType: "image/png",
  sizeBytes: 12,
  createdAt: new Date().toISOString(),
});
async function open(page, proofs = [], failProofs = false, patch = {}) {
  await page.addInitScript(() => {
    localStorage.setItem("laundry.auth.accessToken", "transfer-ui-access");
    localStorage.setItem("laundry.auth.refreshToken", "transfer-ui-refresh");
  });
  const state = {
    order: {
      id: ID,
      number: 9100,
      status: "PAYMENT_PENDING",
      mode: "HOME_STORE",
      facilityId: "facility-test-1",
      paymentStatus: "PENDING",
      pricingStatus: "FINAL",
      paymentMethodKind: "TRANSFER",
      pricingModel: "FIXED",
      total: "12.59",
      amountPaid: "0",
      amountDue: "12.59",
      version: 4,
      createdAt: new Date().toISOString(),
      events: [],
      items: [],
      extras: [],
      transferProofs: failProofs ? undefined : proofs,
      legs: [
        {
          id: "in",
          kind: "INBOUND",
          method: "DRIVER",
          addressText: "Dirección de prueba",
          slot: null,
          driver: null,
        },
        {
          id: "out",
          kind: "OUTBOUND",
          method: "CUSTOMER",
          slot: null,
          driver: null,
        },
      ],
    },
    payments: [],
    reads: 0,
    writes: [],
    adjustments: [],
    failDetail: false,
    delayDetail: 0,
  };
  if (proofs[0]?.status === "APPROVED")
    Object.assign(state.order, {
      paymentStatus: "PAID",
      status: "CONFIRMED",
      amountPaid: "12.59",
      amountDue: "0",
    });
  const { _adjustments = [], _incidents = [], ...orderPatch } = patch;
  state.adjustments = _adjustments;
  Object.assign(state.order, structuredClone(orderPatch));
  const intendedStatus = state.order.status;
  if (
    ["CANCELLED", "COMPLETED", "DELIVERED", "CLOSED"].includes(intendedStatus)
  )
    state.order.status = "CONFIRMED";
  await page.route(/\/api\/v1\/orders(\/[^?]*)?(\?.*)?$/, async (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    const path = new URL(route.request().url()).pathname;
    const json = (body, status = 200) =>
      route.fulfill({
        status,
        headers: cors,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    if (route.request().method() !== "GET")
      state.writes.push([
        route.request().method(),
        path,
        route.request().postDataJSON(),
      ]);
    if (path.endsWith("/handoffs/issue"))
      return json(
        {
          handoffId: "handoff-test",
          type: route.request().postDataJSON().type,
          code: "012345",
          qrToken: "opaque-test-token",
          expiresAt: new Date(Date.now() + 600000).toISOString(),
        },
        201,
      );
    if (path.endsWith("/cancel")) {
      Object.assign(state.order, {
        status: "CANCELLED",
        version: state.order.version + 1,
      });
      return json(state.order);
    }
    if (path.endsWith("/image"))
      return route.fulfill({
        headers: cors,
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
          "base64",
        ),
      });
    if (path.endsWith("/adjustments")) return json(state.adjustments);
    if (path.includes("/adjustments/") && path.endsWith("/decision")) {
      const body = route.request().postDataJSON();
      state.adjustments[0].status = body.approve ? "APPROVED" : "REJECTED";
      state.order.version++;
      return json(state.order);
    }
    if (path.endsWith("/pay")) {
      state.payments.push(route.request().postDataJSON());
      Object.assign(state.order, {
        paymentStatus: "PAID",
        status:
          state.order.status === "PAYMENT_PENDING"
            ? "CONFIRMED"
            : state.order.status,
        amountDue: "0",
        amountPaid: "12.59",
        version: 5,
      });
      return json(state.order, 201);
    }
    if (path.endsWith("/transfer-proofs"))
      return json(
        failProofs ? { message: "Sin conexión" } : proofs,
        failProofs ? 503 : 200,
      );
    if (path.endsWith(`/orders/${ID}`)) {
      state.reads++;
      const snapshot = JSON.parse(JSON.stringify(state.order));
      if (state.delayDetail)
        await new Promise((resolve) => setTimeout(resolve, state.delayDetail));
      return state.failDetail
        ? json({ message: "Sin conexión" }, 503)
        : json(snapshot);
    }
    if (path.endsWith("/orders"))
      return json([
        !state.reads &&
        ["CANCELLED", "COMPLETED", "DELIVERED", "CLOSED"].includes(
          state.order.status,
        )
          ? { ...state.order, status: "CONFIRMED" }
          : state.order,
      ]);
    return json([]);
  });
  await page.route(/\/api\/v1\/incidents(\?.*)?$/, (route) =>
    route.fulfill({
      headers: cors,
      contentType: "application/json",
      body: JSON.stringify(_incidents),
    }),
  );
  await page.goto("/");
  const target = page.getByRole("button", {
    name: "Ver detalle de ORD-9100",
    exact: true,
  });
  await target.waitFor({ state: "visible" });
  state.order.status = intendedStatus;
  await target.click();
  return state;
}

module.exports = { open, proof, ID };
