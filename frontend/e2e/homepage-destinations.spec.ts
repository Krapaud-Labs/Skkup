import { expect, test } from '@playwright/test';

test('vitrine expose les destinations principales sans dépendre du backend', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const hrefs = await page.locator('a').evaluateAll((links) =>
    links.map((link) => link.getAttribute('href')).filter((href): href is string => Boolean(href)),
  );

  expect(hrefs).toEqual(expect.arrayContaining([
    '/',
    '/connexion',
    '/faq',
    '/partenaires',
    '/dashboard/boutique',
    '/confidentialite',
    'mailto:contact@skkup.fr',
    '#fonctionnement',
  ]));

  await expect(page.locator('#lots')).toBeVisible();
  await expect(page.locator('#fonctionnement')).toBeVisible();

  const publicNavigation = page.locator('.skuup-public-nav');
  await expect(publicNavigation.locator('a[href="/dashboard"]')).toHaveCount(1);
  await expect(publicNavigation.locator('a[href="/faq"]')).toHaveCount(1);
  await expect(publicNavigation.locator('a[href="/partenaires"]')).toHaveCount(1);
  await expect(publicNavigation.locator('a[href="/dashboard/boutique"]')).toHaveCount(1);
  await expect(publicNavigation.locator(':scope > span[aria-hidden="true"]')).toHaveCount(3);
  await expect(page.locator('a[href="/#lots"]')).toHaveCount(0);
  await expect(page.locator('a[href="/tirages"]')).toHaveCount(0);
  await expect(page.locator('a[href="/reglement"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', 'mailto:contact@skkup.fr');
  const rulesButton = page.getByRole('button', { name: 'Règlement' });
  await rulesButton.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Fermer le règlement' }).click();
  await publicNavigation.getByRole('link', { name: 'FAQ' }).click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(page.getByRole('heading', { name: 'Questions fréquentes' })).toBeVisible();
});
