import { expect, test } from '@playwright/test';

const questions = [
  'Qu’est-ce que Skkup ?',
  'Comment sont validés les points ?',
  'Dois-je acheter quelque chose ?',
  'Où voir les lots et les tirages ?',
];

async function mockFaqContent(page: import('@playwright/test').Page) {
  await page.route('**/content/FAQ/faq*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) });
  });
}

for (const viewport of [
  { name: 'desktop-1280', width: 1280, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
]) {
  test(`accès direct FAQ ouvre la modale responsive ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockFaqContent(page);
    await page.goto('/faq', { waitUntil: 'domcontentloaded' });

    await expect(page).toHaveURL(/\/?modal=faq$/);
    const dialog = page.getByRole('dialog', { name: 'FAQ' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Questions fréquentes' })).toBeVisible();
    await expect(dialog.getByText('Tout ce qu’il faut savoir sur ton compte, tes points et les tirages Skkup.')).toBeVisible();
    for (const question of questions) {
      await expect(dialog.getByRole('heading', { name: question })).toBeVisible();
    }
    await expect(dialog.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }));
    expect(layout.viewport).toBe(viewport.width);
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport);
    await page.screenshot({
      path: `test-results/dash-v3-design/faq/faq-${viewport.name}.png`,
      fullPage: true,
    });
  });
}

test('l’accès direct FAQ expose le contenu dans la modale et son retour', async ({ page }) => {
  await mockFaqContent(page);
  await page.goto('/faq', { waitUntil: 'domcontentloaded' });

  const dialog = page.getByRole('dialog', { name: 'FAQ' });
  await expect(page).toHaveURL(/\/?modal=faq$/);
  await expect(dialog.getByRole('heading', { name: 'Questions fréquentes' })).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Retour à l’accueil' })).toBeVisible();
  await expect(page.locator('script[type="application/ld+json"]')).not.toContainText('FAQPage');
});

test('FAQ publique conserve son fallback quand l’API de contenu échoue', async ({ page }) => {
  await page.route('**/content/FAQ/faq*', async (route) => {
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Service indisponible' }) });
  });
  await page.goto('/faq', { waitUntil: 'domcontentloaded' });

  const dialog = page.getByRole('dialog', { name: 'FAQ' });
  await expect(dialog.getByRole('heading', { name: 'Questions fréquentes' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Qu’est-ce que Skkup ?' })).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');
});

test('FAQ publique affiche le contenu administrable valide', async ({ page }) => {
  await page.route('**/content/FAQ/faq*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        title: 'FAQ administrable QA',
        intro: 'Introduction publiée pour la vérification QA.',
        faq: [{ question: 'Question publiée QA', answer: 'Réponse publiée QA.' }],
      }),
    });
  });
  await page.goto('/faq', { waitUntil: 'domcontentloaded' });

  const dialog = page.getByRole('dialog', { name: 'FAQ' });
  await expect(dialog.getByRole('heading', { name: 'FAQ administrable QA' })).toBeVisible();
  await expect(dialog.getByText('Introduction publiée pour la vérification QA.')).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Question publiée QA' })).toBeVisible();
  await expect(dialog.getByText('Réponse publiée QA.')).toBeVisible();
});
