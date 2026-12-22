const { test, expect } = require('./support/fixtures.cjs');
test.use({ viewport: { width: 412, height: 640 }, hasTouch: true });
test('un gesto que desplaza carrusel y página no enfrenta dos scroll responders', async ({ page }) => {
  const warnings = [];
  page.on('console', message => {
    if (message.text().includes("ScrollView doesn't take rejection well")) warnings.push(message.text());
  });
  await page.route('**/api/v1/catalog/promotions', route => route.request().method() === 'OPTIONS' ? route.fallback() : route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify([1, 2, 3].map(n => ({ id: `p${n}`, code: `PUBLIC${n}`, name: `Promocion ${n}`, discountType: 'PERCENTAGE', discountValue: 10, active: true }))),
  }));
  await page.goto('/');
  const card = page.getByRole('button', { name: /Promocion 1/ });
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  const client = await page.context().newCDPSession(page);
  const touch = { x: box.x + 120, y: box.y + 60 };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
  // Keep one touch active while the browser scrolls both axes, as on a diagonal gesture.
  const offsets = await card.evaluate(async el => {
    let track = el.parentElement;
    while (track && !(track.scrollWidth > track.clientWidth && getComputedStyle(track).overflowX === 'auto')) track = track.parentElement;
    let page = track?.parentElement;
    while (page && !(page.scrollHeight > page.clientHeight && getComputedStyle(page).overflowY === 'auto')) page = page.parentElement;
    if (!track || !page) throw Error('Missing scroll containers');
    track.scrollLeft += el.getBoundingClientRect().width + 12;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    page.scrollTop += 80;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return { x: track.scrollLeft, y: page.scrollTop };
  });
  // Native browser panning cancels the pending card press; it must not become a tap.
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  expect(offsets.x).toBeGreaterThan(0);
  expect(offsets.y).toBeGreaterThan(0);
  expect(warnings).toEqual([]);
  await expect(page.getByLabel('Promociones, 2 de 3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Promocion 2/ }).click();
  await expect(page.getByText('Detalle de promoción', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar panel', exact: true }).click();
  await expect(page.getByText('Detalle de promoción', { exact: true })).toHaveCount(0);
  expect(warnings).toEqual([]);
});
