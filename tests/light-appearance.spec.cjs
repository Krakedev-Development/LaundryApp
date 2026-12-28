const { test, expect } = require('./support/fixtures.cjs');
test('cliente usa modo claro y el mapa ignora preferencias antiguas sin perder la selección', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('laundry.map-theme-mode.v1', 'tactical'));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Perfil', exact: true }).click();
  await page.getByRole('button', { name: 'Direcciones guardadas', exact: true }).click();
  await page.getByRole('button', { name: 'Añadir dirección', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Buscar dirección o sector en Guayaquil' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Cambiar a modo/ })).toHaveCount(0);
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('laundry.map-theme-mode.v1'))).toBeNull();
  const sector = page.getByRole('button', { name: 'Fijar sector en Urdesa', exact: true });
  await sector.click();
  await expect(sector.getByText('Urdesa', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/light-client-map.png' });
});
