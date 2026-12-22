const { test, expect } = require('./support/fixtures.cjs');

const ID = '5b7c1f0e-3a2d-4c8b-9e61-0f2a4d6c8e10';
const cors = { 'access-control-allow-origin': '*' };
const proof = (status) => ({
  id: 'proof-1', orderId: ID, amount: '12.59', status,
  mimeType: 'image/png', sizeBytes: 12, createdAt: new Date().toISOString(),
});
async function open(page, proofs = [], failProofs = false) {
  await page.addInitScript(() => {
    localStorage.setItem('laundry.auth.accessToken', 'transfer-ui-access');
    localStorage.setItem('laundry.auth.refreshToken', 'transfer-ui-refresh');
  });
  const state = {
    order: {
      id: ID, number: 9100, status: 'PAYMENT_PENDING', mode: 'HOME_STORE',
      facilityId: 'facility-test-1', paymentStatus: 'PENDING', pricingStatus: 'FINAL',
      paymentMethodKind: 'TRANSFER', pricingModel: 'FIXED', total: '12.59',
      amountPaid: '0', amountDue: '12.59', version: 4,
      createdAt: new Date().toISOString(), events: [], items: [], extras: [],
      transferProofs: failProofs ? undefined : proofs,
      legs: [
        { id: 'in', kind: 'INBOUND', method: 'DRIVER', addressText: 'Dirección de prueba', slot: null, driver: null },
        { id: 'out', kind: 'OUTBOUND', method: 'STORE', slot: null, driver: null },
      ],
    },
    payments: [],
  };
  if (proofs[0]?.status === 'APPROVED') Object.assign(state.order, {
    paymentStatus: 'PAID', status: 'CONFIRMED', amountPaid: '12.59', amountDue: '0',
  });
  await page.route(/\/api\/v1\/orders(\/[^?]*)?(\?.*)?$/, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const path = new URL(route.request().url()).pathname;
    const json = (body, status = 200) => route.fulfill({
      status, headers: cors, contentType: 'application/json', body: JSON.stringify(body),
    });
    if (path.endsWith('/pay')) {
      state.payments.push(route.request().postDataJSON());
      Object.assign(state.order, { paymentStatus: 'PAID', status: 'CONFIRMED', amountDue: '0', amountPaid: '12.59', version: 5 });
      return json(state.order, 201);
    }
    if (path.endsWith('/transfer-proofs')) return json(failProofs ? { message: 'Sin conexión' } : proofs, failProofs ? 503 : 200);
    if (path.endsWith(`/orders/${ID}`)) return json(state.order);
    if (path.endsWith('/orders')) return json([state.order]);
    return json([]);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver detalle de ORD-9100', exact: true }).click();
  await page.getByRole('button', { name: 'Pago', exact: true }).click();
  return state;
}

test('comprobante en revisión oculta billetera y la aprobación refresca el pago sin otro cobro', async ({ page }) => {
  await page.clock.install();
  const state = await open(page, [proof('PENDING_REVIEW')]);
  await expect(page.getByRole('dialog').getByText('Comprobante en revisión', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Enviar comprobante', exact: true })).toHaveCount(0);
  Object.assign(state.order, {
    paymentStatus: 'PAID', status: 'CONFIRMED', amountDue: '0', amountPaid: '12.59',
    version: 5, transferProofs: [proof('APPROVED')],
  });
  await page.clock.fastForward(21_000);
  await expect(page.getByText('Transferencia aprobada', { exact: true })).toBeVisible();
  await expect(page.getByTestId('amount_due')).toHaveCount(0);
  expect(state.payments).toEqual([]);
});

for (const status of [null, 'REJECTED']) {
  test(`billetera disponible ${status ? 'tras rechazo' : 'antes de enviar comprobante'}`, async ({ page }) => {
    const state = await open(page, status ? [proof(status)] : []);
    const pay = page.getByRole('button', { name: 'Pagar con billetera', exact: true });
    await expect(pay).toBeVisible();
    await pay.click();
    await expect(pay).toHaveCount(0);
    expect(state.payments).toEqual([{ expectedVersion: 4 }]);
  });
}

test('consulta de comprobantes fallida no ofrece billetera y permite actualizar', async ({ page }) => {
  const state = await open(page, [], true);
  await expect(page.getByRole('button', { name: 'Actualizar pago', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
  expect(state.payments).toEqual([]);
});
