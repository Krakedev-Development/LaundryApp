const { test, expect } = require('./support/fixtures.cjs');
const ID = '5b7c1f0e-3a2d-4c8b-9e61-0f2a4d6c8e10';
const SLOT = '8a1d3c5e-7f90-4b12-a345-6789abcdef01';
const NEW_SLOT = '8a1d3c5e-7f90-4b12-a345-6789abcdef02';
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const day = offset => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const proof = status => ({ id: 'proof-1', orderId: ID, status, amount: '16.68', referenceNumber: 'REF-ORIGINAL', rejectionReason: status === 'REJECTED' ? 'Referencia ilegible' : null, mimeType: 'image/png', createdAt: new Date().toISOString() });

test('un límite temporal se recupera automáticamente sin repetir pagos ni comprobantes', async ({ page }) => {
  const state = await open(page, {}, 'orders', { failDetailReads: 1, detailFailureStatus: 429 });
  await expect(page.getByText('Estamos actualizando tu solicitud.', { exact: false })).toBeVisible();
  await expect(page.getByText('Estamos actualizando tu solicitud.', { exact: false })).toHaveCount(0, { timeout: 12000 });
  expect(state.detailReads).toBe(2);
  expect(state.payments).toEqual([]);
  expect(state.uploads).toEqual([]);
  await page.getByText('Pago', { exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Importe pagado: $18.00')).toBeVisible();
});

async function open(page, changes = {}, via = 'orders', extras = {}) {
  await page.addInitScript(() => localStorage.setItem('laundry.auth.accessToken', 'request-detail-test'));
  const state = { detailReads: 0, failDetailReads: 0, detailFailureStatus: 503, abortDetail: false, uploads: [], payments: [], decisions: [], handoffs: 0, failUpload: false, failBilling: false, failIncidents: false, incidents: [], reschedules: [], order: {
    id: ID, number: 18, status: 'IN_PROCESS', mode: 'HOME_HOME', facilityId: 'facility-test-1', version: 6,
    paymentStatus: 'PAID', paymentMethodKind: 'WALLET', pricingStatus: 'FINAL', pricingModel: 'FIXED',
    total: '18.00', itemsSubtotal: '15', logisticsFee: '3', extrasTotal: '0', discount: '0', membershipDiscount: '0', tax: '0', amountPaid: '18', amountDue: '0',
    createdAt: new Date().toISOString(), scheduling: { timezone: 'America/Guayaquil', cutoffMinutes: 60, requiresReschedule: false, expiredLegs: [] },
    facility: { id: 'facility-test-1', name: 'Sede Samborondón', address: 'Dirección oficial de la sede' },
    items: [{ id: 'item1', garmentId: 'garment1', serviceId: 'service1', quantity: 3, unitPrice: '5', garment: { id: 'garment1', name: 'Camisa' }, service: { id: 'service1', name: 'Lavado + Secado' }, notes: 'Cuidado delicado' }],
    extras: [], transferProofs: [], events: [{ id: 'event1', status: 'IN_PROCESS', title: 'Lavado iniciado', description: 'Tu ropa está en lavandería.', createdAt: new Date().toISOString() }],
    legs: [
      { id: 'in', kind: 'INBOUND', status: 'COMPLETED', method: 'DRIVER', addressText: 'Avenida Samborondón', latitude: -2.1, longitude: -79.8, slot: { id: SLOT, date: day(1), startTime: '08:00', endTime: '10:00' } },
      { id: 'out', kind: 'OUTBOUND', status: 'SCHEDULED', method: 'DRIVER', addressText: 'Avenida Samborondón, edificio con nombre y dirección de entrega extensa', latitude: -2.1, longitude: -79.8, slot: { id: SLOT, date: day(2), startTime: '14:00', endTime: '16:00' } },
    ], ...changes,
  } };
  Object.assign(state, extras);
  const send = (route, body, status = 200) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', ...(status === 429 ? { 'Retry-After': '2', 'access-control-expose-headers': 'Retry-After' } : {}) }, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route(/\/api\/v1\/orders(\/[^?]*)?(\?.*)?$/, async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const url = new URL(route.request().url()); const path = url.pathname;
    if (path.endsWith('/transfer-proof') && route.request().method() === 'PUT') {
      state.uploads.push(route.request().postDataBuffer().toString());
      if (state.failUpload) { state.failUpload = false; return send(route, { message: 'No pudimos recibir el comprobante.' }, 503); }
      const item = proof('PENDING_REVIEW'); state.order.transferProofs = [item]; state.order.version++;
      return send(route, item, 201);
    }
    if (path.endsWith('/pay')) {
      state.payments.push(route.request().postDataJSON());
      state.order = { ...state.order, paymentStatus: 'PAID', amountPaid: state.order.total, amountDue: '0', status: state.order.status === 'PAYMENT_PENDING' ? 'CONFIRMED' : state.order.status, version: state.order.version + 1 };
      return send(route, state.order, 201);
    }
    if (path.endsWith('/decision')) {
      state.decisions.push(route.request().postDataJSON()); state.adjustments = []; state.order.status = 'IN_PROCESS'; state.order.version++;
      return send(route, { pending: 0, requiresStaffReview: false });
    }
    if (path.endsWith('/adjustments')) return state.failBilling ? send(route, { message: 'Sin conexión' }, 503) : send(route, state.adjustments || []);
    if (path.endsWith('/handoffs/issue')) { state.handoffs++; return send(route, { handoffId: 'handoff1', code: state.handoffs === 1 ? '123456' : '654321', qrToken: 'fixture-token', expiresAt: new Date(Date.now() + 120000).toISOString() }, 201); }
    if (path.endsWith('/handoffs')) return send(route, [{ id: 'receipt1', type: 'CUSTOMER_TO_DRIVER', status: 'USED', usedAt: new Date().toISOString(), receivedCount: 3 }]);
    if (path.endsWith('/image')) return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'image/png', body: PIXEL });
    if (path.endsWith('/transfer-proofs')) return send(route, state.order.transferProofs);
    if (path.endsWith('/tracking')) return send(route, { orderId: ID, status: state.order.status, activeLeg: 'INBOUND', isLiveTrackingActive: ['HEADING_TO_PICKUP', 'OUT_FOR_DELIVERY'].includes(state.order.status), assignedDriver: { driverId: 'driver1', name: 'Chofer asignado', vehicle: 'Vehículo registrado', plate: 'TEST-001', status: 'ON_SERVICE' } });
    if (path.endsWith('/reschedule')) {
      state.reschedules.push(route.request().postDataJSON());
      if (state.failReschedule) return send(route, { message: 'La franja ya no tiene cupos disponibles.' }, 409);
      state.order.legs[1].slot = { id: NEW_SLOT, date: day(3), startTime: '16:00', endTime: '18:00' }; state.order.version++;
      return send(route, state.order);
    }
    if (path.endsWith('/cancel')) { state.order.status = 'CANCELLED'; state.order.version++; return send(route, state.order); }
    if (path.endsWith(`/orders/${ID}`)) {
      state.detailReads++;
      if (state.failDetailReads > 0) {
        state.failDetailReads--;
        return state.abortDetail ? route.abort('failed') : send(route, { message: 'Consulta no disponible' }, state.detailFailureStatus);
      }
      return send(route, state.order);
    }
    if (path.endsWith('/orders')) return send(route, via === 'notification' ? [] : [state.order]);
    return send(route, []);
  });
  await page.route(/\/api\/v1\/incidents(\?.*)?$/, route => route.request().method() === 'OPTIONS' ? route.fallback() : state.failIncidents ? send(route, { message: 'Sin conexión' }, 503) : send(route, state.incidents));
  await page.route(/\/api\/v1\/slots(\?.*)?$/, route => route.request().method() === 'OPTIONS' ? route.fallback() : send(route, [{ id: NEW_SLOT, facilityId: 'facility-test-1', context: state.order.mode === 'HOME_STORE' ? 'FACILITY_PICKUP' : 'DRIVER_DELIVERY', date: day(3), startTime: '16:00', endTime: '18:00', available: 2 }]));
  await page.route(/\/api\/v1\/notifications(\?.*)?$/, route => route.request().method() === 'OPTIONS' ? route.fallback() : send(route, { page: 1, pageSize: 10, total: 1, totalAll: 1, unread: 1, hasMore: false, data: [{ id: 'notification1', orderId: ID, category: 'ORDER_STATUS', title: 'Pedido actualizado', body: 'Consulta tu pedido', createdAt: new Date().toISOString() }] }));
  await page.goto('/');
  if (via === 'notification') {
    await page.getByRole('button', { name: 'Ver notificaciones', exact: true }).click();
    await page.getByRole('button', { name: 'Ver solicitud', exact: true }).click();
  } else {
    if (via !== 'home') {
      await page.getByRole('tab', { name: 'Pedidos', exact: true }).click();
      if (['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(state.order.status)) await page.getByRole('radio', { name: 'Historial', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Ver detalle de ORD-0018', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Detalle de solicitud', exact: true })).toBeVisible();
  return state;
}

test('desde Inicio conserva identidad y muestra estado, cita y cuatro secciones cerradas', async ({ page }) => {
  await open(page, {}, 'home');
  await expect(page.getByText(/Pedido ORD-0018 · Domicilio completo/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'En lavandería', exact: true })).toBeVisible();
  await expect(page.getByText('Próxima entrega', { exact: true })).toBeVisible();
  await expect(page.getByText(/14:00 - 16:00/)).toBeVisible();
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
  for (const title of ['Pago', 'Prendas y servicios', 'Agenda y direcciones', 'Historial']) {
    await page.getByRole('button', { name: title, exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    if (title === 'Pago') {
      await expect(page.getByRole('dialog').getByText('Prendas y servicio', { exact: true })).toBeVisible();
      await expect(page.getByRole('dialog').getByText('Desglose', { exact: true })).toHaveCount(0);
    }
    await page.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
  }
  await expect(page.getByText('Desglose', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/detail-summary.png', fullPage: true });
});

test('un pedido recién creado supera una consulta temporal fallida sin repetir creación ni pago', async ({ page }) => {
  const state = await open(page, { status: 'PAYMENT_PENDING', version: 1, paymentMethodKind: 'TRANSFER', paymentStatus: 'PENDING', amountDue: '18', amountPaid: '0' }, 'orders', { failDetailReads: 1 });
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', 'Subir comprobante');
  expect(state.detailReads).toBe(2);
  expect(state.payments).toHaveLength(0);
  expect(state.uploads).toHaveLength(0);
  await expect(page.getByRole('button', { name: 'Actualizar solicitud', exact: true })).toHaveCount(0);
});

test('un fallo persistente de conexión se explica y el reintento manual recupera el detalle', async ({ page }) => {
  const state = await open(page, { status: 'PAYMENT_PENDING', paymentMethodKind: 'TRANSFER', paymentStatus: 'PENDING', amountDue: '18' }, 'orders', { failDetailReads: 100, abortDetail: true });
  await expect(page.getByText(/No pudimos conectar con el servidor para actualizar/)).toBeVisible();
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
  state.failDetailReads = 0;
  await page.getByRole('button', { name: 'Actualizar solicitud', exact: true }).click();
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', 'Subir comprobante');
  await expect(page.getByText(/No pudimos conectar con el servidor para actualizar/)).toHaveCount(0);
});

test('un pedido eliminado muestra su ausencia y no se reintenta automáticamente', async ({ page }) => {
  const state = await open(page, {}, 'orders', { failDetailReads: 100, detailFailureStatus: 404 });
  await expect(page.getByText(/Esta solicitud ya no está disponible/)).toBeVisible();
  expect(state.detailReads).toBe(1);
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
});

test('abrir Pago recupera la aprobación de la sede aunque la consulta inicial haya fallado', async ({ page }) => {
  const state = await open(page, { status: 'PAYMENT_PENDING', paymentStatus: 'PENDING', amountDue: '16.68', amountPaid: '0', paymentMethodKind: 'TRANSFER' }, 'orders', { failDetailReads: 100 });
  await expect(page.getByText(/El servidor no pudo actualizar la solicitud/)).toBeVisible();
  state.failDetailReads = 0;
  Object.assign(state.order, { status: 'CONFIRMED', paymentStatus: 'PAID', amountPaid: '16.68', amountDue: '0', total: '16.68', version: state.order.version + 1, transferProofs: [proof('APPROVED')] });
  await page.getByRole('button', { name: 'Pago', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Transferencia aprobada', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Importe pagado: $16.68', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Actualizar pago', exact: true })).toHaveCount(0);
  await expect(dialog.getByTestId('amount_due')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
  expect(state.payments).toHaveLength(0);
});

test('Pago muestra la causa de conexión si la consulta sigue fallando', async ({ page }) => {
  await open(page, {}, 'orders', { failDetailReads: 100, abortDetail: true });
  await expect(page.getByText(/No pudimos conectar con el servidor para actualizar/)).toBeVisible();
  await page.getByRole('button', { name: 'Pago', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/No pudimos conectar con el servidor para actualizar/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Actualizar pago', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
});

test('comprobante bajo demanda, vista previa, referencia conservada y bloqueo tras enviar', async ({ page }) => {
  const state = await open(page, { status: 'PAYMENT_PENDING', paymentStatus: 'PENDING', paymentMethodKind: 'TRANSFER', total: '16.68', amountDue: '16.68', amountPaid: '0' });
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', 'Subir comprobante');
  await expect(page.getByText('Número de referencia (opcional)', { exact: true })).toHaveCount(0);
  await page.getByTestId('request-primary-action').click();
  await expect(page.getByText(/Encuadra la cédula/)).toHaveCount(0);
  const sendButton = page.getByTestId('submit-transfer-proof');
  await expect(sendButton).toBeDisabled();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Elegir de la galería', exact: true }).click();
  await (await chooser).setFiles({ name: 'comprobante.png', mimeType: 'image/png', buffer: PIXEL });
  await expect(page.getByLabel('Vista previa del comprobante')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cambiar imagen', exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Número de referencia (opcional)', exact: true }).fill('REF-123');
  await expect(sendButton).toBeEnabled();
  state.failUpload = true;
  await sendButton.evaluate(el => { el.click(); el.click(); });
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Número de referencia (opcional)', exact: true })).toHaveValue('REF-123');
  expect(state.uploads.length).toBe(1);
  await sendButton.click();
  await expect(page.getByRole('dialog').getByText('Comprobante en revisión', { exact: true })).toBeVisible();
  expect(state.uploads.length).toBe(2); expect(state.uploads[1]).toContain('REF-123');
  await expect(page.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Enviar comprobante', exact: true })).toHaveCount(0);
  // Break blob URLs only in the viewer, after the gallery has selected the file.
  await page.evaluate(() => { URL.createObjectURL = () => { throw Error('Cannot create URL for blob!'); }; });
  await page.getByRole('dialog').getByRole('button', { name: 'Ver comprobante', exact: true }).click();
  await expect(page.getByLabel('Comprobante de transferencia enviado')).toBeVisible();
  await expect.poll(() => page.getByLabel('Comprobante de transferencia enviado').evaluate(el => el.querySelector('img')?.naturalWidth || 0)).toBeGreaterThan(0);
});

for (const failure of ['download', 'decode']) test(`comprobante: permite reintentar tras fallo de ${failure}`, async ({ page }) => {
  await open(page, { paymentMethodKind: 'TRANSFER', transferProofs: [proof('PENDING_REVIEW')] });
  let fail = true;
  const headers = { 'access-control-allow-origin': '*' };
  await page.route('**/transfer-proofs/*/image', route => {
    expect(route.request().headers().authorization).toBe('Bearer request-detail-test');
    return route.fulfill({ status: fail && failure === 'download' ? 503 : 200, headers, contentType: 'image/png', body: fail ? Buffer.from('invalid image') : PIXEL });
  });
  await page.getByRole('button', { name: 'Ver comprobante', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Reintentar imagen', exact: true })).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Reintentar imagen', exact: true }).click();
  await expect.poll(() => page.getByLabel('Comprobante de transferencia enviado').evaluate(el => el.querySelector('img')?.naturalWidth || 0)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Reintentar imagen', exact: true })).toHaveCount(0);
});

for (const [status, mode, label] of [
  ['ARRIVED_FOR_PICKUP', 'HOME_HOME', 'Mostrar código de recogida'],
  ['ARRIVED_FOR_DELIVERY', 'HOME_HOME', 'Mostrar código de entrega'],
  ['READY_FOR_PICKUP', 'HOME_STORE', 'Mostrar código de retiro'],
]) test(`${label} tiene prioridad frente a transferencia en revisión y se genera al tocar`, async ({ page }) => {
  const state = await open(page, { status, mode, paymentStatus: 'PENDING', amountDue: '16.68', paymentMethodKind: 'TRANSFER', transferProofs: [proof('PENDING_REVIEW')] });
  expect(state.handoffs).toBe(0);
  if (mode === 'HOME_STORE') await expect(page.getByRole('button', { name: 'Ver ubicación de la sede', exact: true })).toBeVisible();
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', label);
  await page.getByTestId('request-primary-action').click();
  await expect(page.getByTestId('handoff_code')).toBeVisible();
  expect(state.handoffs).toBe(1);
  await page.getByRole('button', { name: 'Generar otro código', exact: true }).click();
  await expect(page.getByText('654 321', { exact: true })).toBeVisible();
  expect(state.handoffs).toBe(2);
});

test('un ajuste pendiente precede al cobro y usa la decisión real del API', async ({ page }) => {
  const state = await open(page, { status: 'CUSTOMER_APPROVAL_PENDING', amountDue: '3', paymentStatus: 'PENDING', paymentMethodKind: 'TRANSFER' }, 'orders', {
    adjustments: [{ id: 'adj1', type: 'PRICE_ADJUSTMENT', status: 'PENDING_CUSTOMER', amountDifference: '3', customerMessage: 'Tratamiento adicional', requiresCustomerApproval: true }],
  });
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', 'Revisar ajuste');
  await page.getByTestId('request-primary-action').click();
  await expect(page.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Aprobar ajuste', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Subir comprobante', exact: true })).toBeVisible();
  expect(state.decisions).toEqual([{ approve: true, expectedVersion: 6 }]);
});

test('un comprobante rechazado muestra el motivo y permite enviar otro', async ({ page }) => {
  await open(page, { paymentStatus: 'PENDING', paymentMethodKind: 'TRANSFER', amountDue: '16.68', transferProofs: [proof('REJECTED')] });
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', 'Enviar otro comprobante');
  await page.getByRole('button', { name: 'Pago', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Motivo: Referencia ilegible', { exact: true })).toBeVisible();
});

for (const status of ['COMPLETED', 'CANCELLED']) test(`${status} muestra cierre sin cita futura ni acciones inaplicables`, async ({ page }) => {
  await open(page, { status });
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
  await expect(page.getByText(/^Próxima (recogida|entrega)$/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Ayuda y opciones', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancelar pedido', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reprogramar salida', exact: true })).toHaveCount(0);
});

test('abre desde una notificación aunque el pedido no esté todavía en caché', async ({ page }) => {
  await open(page, {}, 'notification');
  await expect(page.getByText(/Pedido ORD-0018/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'En lavandería', exact: true })).toBeVisible();
});

test('320px, texto ampliado y regreso conservan el desplazamiento', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await open(page);
  await page.addStyleTag({ content: '[dir=auto] { font-size: 20px !important; line-height: 1.45 !important; }' });
  const agenda = page.getByRole('button', { name: 'Agenda y direcciones', exact: true });
  await agenda.scrollIntoViewIfNeeded(); const before = await agenda.boundingBox();
  await agenda.click();
  await expect(page.getByRole('dialog').getByText(/edificio con nombre/)).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
  const after = await agenda.boundingBox();
  expect(Math.abs(before.y - after.y)).toBeLessThan(24);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/detail-narrow.png', fullPage: true });
});

test('incidencia accesible y ajustes pendientes distintos de los aplicados', async ({ page }) => {
  await open(page, {}, 'orders', { incidents: [{ id: 'incident1', orderId: ID, status: 'OPEN', type: 'GARMENT_DAMAGE', severity: 'LOW', description: 'Novedad registrada por la sede', photos: [], adjustments: [
    { id: 'discount1', customerMessage: 'Descuento propuesto', amountDifference: '-2', status: 'PENDING_CUSTOMER' },
    { id: 'discount2', customerMessage: 'Descuento confirmado', amountDifference: '-1', status: 'APPROVED' },
  ] }] });
  await page.getByRole('button', { name: 'Ver incidencia', exact: true }).click();
  await expect(page.getByRole('dialog').getByText(/Ajuste pendiente: Descuento propuesto/)).toBeVisible();
  await expect(page.getByRole('dialog').getByText(/Ajuste aplicado: Descuento confirmado/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chatear con la sede sobre esta incidencia', exact: true })).toBeVisible();
});

test('errores de pagos e incidencias se muestran en su sección y permiten reintentar', async ({ page }) => {
  const state = await open(page, { status: 'PAYMENT_PENDING', paymentMethodKind: 'TRANSFER', paymentStatus: 'PENDING', amountDue: '16.68' }, 'orders', { failBilling: true, failIncidents: true });
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pago', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Actualizar pago', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
  state.failBilling = false;
  await page.getByRole('button', { name: 'Actualizar pago', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Subir comprobante', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
  await page.getByRole('button', { name: 'Ver incidencia', exact: true }).click();
  state.failIncidents = false;
  await page.getByRole('button', { name: 'Actualizar incidencias', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('No hay incidencias registradas.', { exact: true })).toBeVisible();
});

for (const failReschedule of [false, true]) test(`reprogramación de salida ${failReschedule ? 'fallida conserva la franja confirmada' : 'actualiza resumen y agenda'}`, async ({ page }) => {
  const state = await open(page, {}, 'orders', { failReschedule });
  await page.getByRole('button', { name: 'Ayuda y opciones', exact: true }).click();
  await page.getByRole('button', { name: 'Reprogramar salida', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Entrada · recogida a domicilio', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Elegir fecha y horario', exact: true }).click();
  await page.getByRole('radio', { name: day(3), exact: true }).click();
  await page.getByRole('radio', { name: `${day(3)} · 16:00 - 18:00`, exact: true }).click();
  await page.getByRole('button', { name: 'Guardar nueva agenda', exact: true }).click();
  if (failReschedule) {
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar cambios', exact: true }).click();
  }
  await expect(page.getByText(failReschedule ? /14:00 - 16:00/ : /16:00 - 18:00/).filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: 'Agenda y direcciones', exact: true }).click();
  await expect(page.getByRole('dialog').getByText(failReschedule ? /14:00 - 16:00/ : /16:00 - 18:00/)).toBeVisible();
  expect(state.reschedules).toEqual([{ leg: 'OUTBOUND', slotId: NEW_SLOT, expectedVersion: 6 }]);
});

test('la llegada del chofer durante la revisión actualiza la acción sin generar códigos automáticamente', async ({ page }) => {
  await page.clock.install();
  const state = await open(page, { status: 'CONFIRMED', paymentMethodKind: 'TRANSFER', paymentStatus: 'PENDING', amountDue: '16.68', transferProofs: [proof('PENDING_REVIEW')] });
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
  state.order.status = 'ARRIVED_FOR_PICKUP'; state.order.legs[0].status = 'AWAITING_HANDOFF'; state.order.version++;
  await page.clock.fastForward(21000);
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', 'Mostrar código de recogida');
  expect(state.handoffs).toBe(0);
});

test('sin contexto de peso o fecha muestra datos pendientes y no ofrece cobros inventados', async ({ page }) => {
  const state = await open(page, { pricingModel: 'PER_WEIGHT', pricingStatus: 'PENDING_WEIGHT', paymentStatus: 'PENDING', amountDue: undefined, amountPaid: undefined });
  state.order.legs[1].slot = null;
  await page.getByRole('tab', { name: 'Pedidos', exact: true }).click();
  await page.getByRole('button', { name: 'Ver detalle de ORD-0018', exact: true }).click();
  await expect(page.getByText('Fecha por confirmar', { exact: true })).toBeVisible();
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pago', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Pendiente de pesaje en planta', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pagar con billetera', exact: true })).toHaveCount(0);
});

test('un retiro vencido conserva la ropa lista pero requiere coordinación de la sede', async ({ page }) => {
  await open(page, { status: 'READY_FOR_PICKUP', mode: 'HOME_STORE', scheduling: { timezone: 'America/Guayaquil', cutoffMinutes: 60, requiresReschedule: true, expiredLegs: ['OUTBOUND'] } });
  await expect(page.getByText('Horario por reprogramar', { exact: true })).toBeVisible();
  await expect(page.getByTestId('request-primary-action')).toHaveCount(0);
});

test('el seguimiento se destaca solo cuando el API confirma su disponibilidad', async ({ page }) => {
  await open(page, { status: 'HEADING_TO_PICKUP' });
  await expect(page.getByTestId('request-primary-action')).toHaveAttribute('aria-label', 'Ver seguimiento');
  await expect(page.getByText(/Chofer: Chofer asignado/)).toBeVisible();
});
