import { expect, test } from '@playwright/test';

const routes = ['/', '/connexion', '/inscription'] as const;
const viewports = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];
const profile = {
  id: 'qa-auth-header',
  email: 'qa-auth-header@example.test',
  pseudo: 'qa-header-viewer',
  soldePoints: 0,
  streakActuel: 0,
  streakMax: 0,
  derniereVisiteAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'VIEWER',
};

for (const viewport of viewports) {
  test(`le logo et la zone d’action de la variante vitrine sont partagés à ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/auth/session', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authentifie: true, profil: profile }),
    }));
    let reference: { header: number[]; logo: number[]; action: number[]; pseudo: number[]; pseudoFontSize: number } | null = null;

    for (const route of routes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const header = page.locator('header.skuup-public-header--home');
      await expect(header).toHaveCount(1);
      await expect(header.locator('.skuup-logo')).toBeVisible();
      await expect(header.getByRole('button', { name: /qa-header-viewer/ })).toBeVisible();
      const trigger = header.locator('.skuup-account-trigger');
      if (route === '/') await expect(trigger).not.toHaveClass(/skuup-account-trigger--auth/);
      else await expect(trigger).toHaveClass(/skuup-account-trigger--auth/);

      const geometry = await header.evaluate((element) => {
        const bounds = (target: Element) => {
          const { x, y, width, height } = target.getBoundingClientRect();
          return [x, y, width, height].map((value) => Number(value.toFixed(2)));
        };
        const logo = element.querySelector('.skuup-logo');
        const action = element.lastElementChild;
        const pseudo = element.querySelector('.skuup-account-trigger');
        const label = element.querySelector('.skuup-account-label');
        if (!logo || !action || !pseudo || !label) throw new Error('Logo, pseudo ou zone d’action absent de l’en-tête.');
        return {
          header: bounds(element).slice(0, 3),
          logo: bounds(logo),
          action: bounds(action).slice(0, 3),
          pseudo: [pseudo.getBoundingClientRect().y].map((value) => Number(value.toFixed(2))),
          pseudoFontSize: Number.parseFloat(getComputedStyle(label).fontSize),
        };
      });

      const baseline = reference;
      if (baseline) {
        for (const element of ['header', 'logo', 'action', 'pseudo'] as const) {
          expect(geometry[element].length).toBe(baseline[element].length);
          geometry[element].forEach((value, index) => expect(value).toBeCloseTo(baseline[element][index], 1));
        }
        expect(geometry.pseudoFontSize).toBeGreaterThan(baseline.pseudoFontSize);
      } else reference = geometry;
    }
  });
}
