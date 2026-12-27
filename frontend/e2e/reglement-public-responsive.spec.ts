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
  test(`règlement public versionné responsive ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockSession(page);
    let appelsCms = 0;
    await page.route('**/content/LEGAL/reglement*', async (route) => {
      appelsCms += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ title: 'Ancien CMS', sections: [{ heading: 'Ancien règlement', body: 'Contenu périmé' }] }) });
    });
    await page.goto('/reglement', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.getByRole('region', { name: 'Règlement des récompenses' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '1. Qui peut participer ?' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '16. Acceptation et preuve' })).toBeVisible();
    await expect(page.getByRole('link', { name: /ouvrir cette version conservée|open this preserved version/i })).toHaveAttribute('href', '/reglement/2026-12-26');
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Conditions générales' })).toHaveAttribute('href', '/conditions-generales');
    await expect(page.getByText('Ancien règlement')).toHaveCount(0);
    expect(appelsCms).toBe(0);
    await expect(page.locator('header a[href="/"]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }));
    expect(layout.viewport).toBe(viewport.width);
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport);

    await page.screenshot({
      path: `test-results/dash-v3-design/reglement/reglement-versionne-${viewport.name}.png`,
      fullPage: true,
      animations: 'disabled',
      scale: 'css',
    });

    await page.goto('/reglement/2026-12-26', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: '16. Acceptation et preuve' })).toBeVisible();
  });

  test(`CGU publique versionnée responsive ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockSession(page);
    await page.goto('/conditions-generales', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 1, name: 'Conditions générales d’utilisation' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '1. Objet, gratuité et financement du service' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '13. Réclamations et recours' })).toBeVisible();
    await expect(page.getByRole('link', { name: /ouvrir cette version conservée|open this preserved version/i })).toHaveAttribute('href', '/conditions-generales/2026-12-26');
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Règlement des récompenses' })).toHaveAttribute('href', '/reglement');

    const widths = await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth, document.body.scrollWidth]);
    expect(widths[1]).toBeLessThanOrEqual(widths[0]);
    expect(widths[2]).toBeLessThanOrEqual(widths[0]);

    await page.goto('/conditions-generales/2026-12-26', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: '13. Réclamations et recours' })).toBeVisible();
  });
}
