import { expect, test } from '@playwright/test';

async function mockSession(page: import('@playwright/test').Page) {
  await page.route('**/auth/session', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ authentifie: false, profil: null }) });
  });
  await page.route('**/me', async (route) => {
    await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Non authentifié' }) });
  });
}

for (const viewport of [
  { name: 'desktop-1280', width: 1280, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
]) {
  test(`accès direct au règlement ouvre la modale responsive ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockSession(page);
    let appelsCms = 0;
    await page.route('**/content/LEGAL/reglement*', async (route) => {
      appelsCms += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ title: 'Ancien CMS', sections: [{ heading: 'Ancien règlement', body: 'Contenu périmé' }] }) });
    });
    await page.goto('/reglement', { waitUntil: 'domcontentloaded' });

    await expect(page).toHaveURL(/\/?modal=reglement$/);
    const dialog = page.getByRole('dialog', { name: 'Règlement des récompenses' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: '1. Qui peut participer ?' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: '16. Acceptation et preuve' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: /version conservée|preserved version/i })).toHaveCount(0);
    await expect(dialog.locator('iframe')).toHaveCount(0);
    await expect(dialog.getByText('Ancien règlement')).toHaveCount(0);
    expect(appelsCms).toBe(0);

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }));
    expect(layout.viewport).toBe(viewport.width);
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport);

    await page.goto('/reglement/2026-12-26', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/?modal=reglement$/);
    await expect(page.getByRole('dialog', { name: 'Règlement des récompenses' }).getByRole('heading', { name: '16. Acceptation et preuve' })).toBeVisible();
  });

  test(`accès direct aux CGU ouvre la modale et préserve la version ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockSession(page);
    await page.goto('/conditions-generales', { waitUntil: 'domcontentloaded' });

    await expect(page).toHaveURL(/\/?modal=conditions-generales$/);
    const dialog = page.getByRole('dialog', { name: 'Conditions générales d’utilisation' });
    await expect(dialog.locator('header').getByRole('heading', { level: 2, name: 'Conditions générales d’utilisation' })).toBeVisible();
    await expect(dialog.locator('article h1')).toHaveCount(0);
    await expect(dialog.getByRole('heading', { name: '1. Objet, gratuité et financement du service' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: '13. Réclamations et recours' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: /version conservée|preserved version/i })).toHaveCount(0);
    await expect(dialog.locator('iframe')).toHaveCount(0);

    const widths = await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth, document.body.scrollWidth]);
    expect(widths[1]).toBeLessThanOrEqual(widths[0]);
    expect(widths[2]).toBeLessThanOrEqual(widths[0]);

    await page.goto('/conditions-generales/2026-12-26', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/?modal=conditions-generales$/);
    await expect(page.getByRole('dialog', { name: 'Conditions générales d’utilisation' }).getByRole('heading', { name: '13. Réclamations et recours' })).toBeVisible();
  });
}
