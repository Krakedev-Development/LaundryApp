const { test, expect } = require('./support/fixtures.cjs');
const cors = { 'access-control-allow-origin': '*' };

async function open(page) {
  const now = Date.now();
  const state = { failNext: false, requests: [], rows: Array.from({ length: 23 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    category: 'SYSTEM', title: `Aviso ${String(i + 1).padStart(2, '0')}`, body: 'Información de tu cuenta.',
    createdAt: new Date(now - i * 60000).toISOString(), readAt: i % 2 ? new Date(now).toISOString() : null,
  })) };
  state.rows.push({ id: '00000000-0000-4000-8000-000000000024', category: 'SYSTEM', title: 'Pendiente antiguo', body: 'Este aviso no debe borrarse sin leerlo.', createdAt: new Date(now - 90 * 86400000).toISOString(), readAt: null });
  state.rows.push({ id: '00000000-0000-4000-8000-000000000025', category: 'SYSTEM', title: 'Leída antigua', body: 'Se limpia automáticamente.', createdAt: new Date(now - 40 * 86400000).toISOString(), readAt: new Date(now).toISOString() });
  await page.route(/\/api\/v1\/notifications(\/[^?]*)?(\?.*)?$/, async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    const url = new URL(route.request().url());
    const send = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.pathname.endsWith('/read-all')) { state.rows.forEach(row => row.readAt = new Date().toISOString()); return send({ updated: state.rows.length }); }
    if (url.pathname.endsWith('/read')) { const id = url.pathname.split('/').at(-2); state.rows.find(row => row.id === id).readAt = new Date().toISOString(); return send({ id, read: true }); }
    if (!url.pathname.endsWith('/notifications')) return send({});
    const q = Object.fromEntries(url.searchParams);
    state.requests.push(q);
    if (state.failNext) { state.failNext = false; return send({ message: 'Sin conexión' }, 503); }
    state.rows = state.rows.filter(row => !row.readAt || Date.parse(row.createdAt) >= now - 30 * 86400000);
    const matching = state.rows.filter(row => q.unread !== 'true' || !row.readAt);
    const candidates = matching.filter(row => !q.before || row.createdAt < q.before || (row.createdAt === q.before && row.id < q.beforeId));
    const size = Number(q.pageSize || 10);
    const data = candidates.slice(0, size);
    const hasMore = candidates.length > size;
    const last = data.at(-1);
    return send({ page: Number(q.page || 1), pageSize: size, total: matching.length, totalAll: state.rows.length,
      unread: state.rows.filter(row => !row.readAt).length, data, hasMore,
      nextCursor: hasMore ? { before: last.createdAt, beforeId: last.id } : null });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver notificaciones', exact: true }).click();
  await expect(page.getByText('Mostrando 10 de 24 notificaciones', { exact: true })).toBeVisible();
  return state;
}

async function pullToRefresh(page, touch = false) {
  const list = page.getByTestId('notification-list');
  await list.evaluate(element => { element.scrollTop = 0; });
  if (touch) {
    await list.evaluate(element => {
      const box = element.getBoundingClientRect();
      const point = y => new Touch({ identifier: 1, target: element, clientX: box.x + box.width / 2, clientY: box.y + y });
      const send = (type, y, ended = false) => element.dispatchEvent(new TouchEvent(type, {
        bubbles: true, cancelable: true, touches: ended ? [] : [point(y)], changedTouches: [point(y)],
      }));
      send('touchstart', 16); send('touchmove', 126); send('touchend', 126, true);
    });
  } else {
    const box = await list.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 16);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + 126, { steps: 10 });
    await page.mouse.up();
  }
}

test('carga diez al entrar y pide las siguientes solo al pulsar Cargar más', async ({ page }) => {
  const state = await open(page);
  await expect(page.getByText('Aviso 11', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
  await expect(page.getByText('Mostrando 20 de 24 notificaciones', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
  await expect(page.getByText('Mostrando 24 de 24 notificaciones', { exact: true })).toBeVisible();
  await expect(page.getByText('Pendiente antiguo', { exact: true })).toBeVisible();
  await expect(page.getByText('Leída antigua', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cargar más', exact: true })).toHaveCount(0);
  expect(state.requests.every(q => q.pageSize === '10')).toBe(true);
  expect(state.requests.filter(q => q.beforeId).length).toBe(2);
});

test('Sin leer conserva la paginación y permite leer un aviso antiguo sin marcar todos', async ({ page }) => {
  await open(page);
  await page.getByRole('radio', { name: 'Sin leer (13)', exact: true }).click();
  await expect(page.getByText('Mostrando 10 de 13 notificaciones', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
  await expect(page.getByText('Pendiente antiguo', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Marcar todas leídas', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Actualizar', exact: true })).toHaveCount(0);
  await page.getByRole('heading', { name: 'Pendiente antiguo', exact: true }).locator('../..').getByRole('button', { name: 'Marcar como leída', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Sin leer (12)', exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Todas (23)', exact: true })).toBeVisible();
  await expect(page.getByText('Pendiente antiguo', { exact: true })).toHaveCount(0);
});

test('fallar al cargar otra página conserva los diez avisos y reintenta la misma posición', async ({ page }) => {
  const state = await open(page);
  state.failNext = true;
  await page.getByRole('button', { name: 'Cargar más', exact: true }).evaluate(el => { el.click(); el.click(); });
  await expect(page.getByRole('alert')).toContainText('No pudimos cargar más notificaciones');
  await expect(page.getByText('Mostrando 10 de 24 notificaciones', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
  await expect(page.getByText('Mostrando 20 de 24 notificaciones', { exact: true })).toBeVisible();
  const cursors = state.requests.filter(q => q.beforeId);
  expect(cursors.length).toBe(2);
  expect(cursors[0].beforeId).toBe(cursors[1].beforeId);
});

test('deslizar desde el inicio actualiza las notificaciones sin botones ni consultas repetidas', async ({ page }) => {
  const state = await open(page);
  state.rows.unshift({ id: '00000000-0000-4000-8000-000000000099', category: 'SYSTEM', title: 'Aviso nuevo', body: 'Llegó mientras consultabas.', createdAt: new Date(Date.now() + 1000).toISOString(), readAt: null });
  await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
  await expect(page.getByText('Mostrando 20 de 25 notificaciones', { exact: true })).toBeVisible();
  await expect(page.getByText('Hay nuevas notificaciones. Desliza hacia abajo desde el inicio de la lista para verlas.', { exact: true })).toBeVisible();
  await expect(page.getByText('Aviso nuevo', { exact: true })).toHaveCount(0);
  const requests = state.requests.length;
  await pullToRefresh(page);
  await expect(page.getByText('Aviso nuevo', { exact: true })).toBeVisible();
  await expect(page.getByText('Mostrando 10 de 25 notificaciones', { exact: true })).toBeVisible();
  expect(state.requests.length).toBe(requests + 1);
  await expect(page.getByRole('button', { name: 'Actualizar', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Marcar todas leídas', exact: true })).toHaveCount(0);
});

test('el gesto táctil conserva los avisos si falla y permite volver a intentar', async ({ page }) => {
  const state = await open(page);
  state.failNext = true;
  await pullToRefresh(page, true);
  await expect(page.getByRole('alert')).toContainText('No pudimos actualizar las notificaciones');
  await expect(page.getByText('Mostrando 10 de 24 notificaciones', { exact: true })).toBeVisible();
  await pullToRefresh(page, true);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('Mostrando 10 de 24 notificaciones', { exact: true })).toBeVisible();
});

test('marcar un aviso reciente como leído conserva las páginas cargadas', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Cargar más', exact: true }).click();
  await expect(page.getByText('Mostrando 20 de 24 notificaciones', { exact: true })).toBeVisible();
  await page.getByRole('heading', { name: 'Aviso 01', exact: true }).locator('../..').getByRole('button', { name: 'Marcar como leída', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Sin leer (12)', exact: true })).toBeVisible();
  await expect(page.getByText('Mostrando 20 de 24 notificaciones', { exact: true })).toHaveCount(1);
});
