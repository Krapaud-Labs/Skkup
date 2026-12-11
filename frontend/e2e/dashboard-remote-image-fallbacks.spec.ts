import { expect, test } from '@playwright/test';

const brokenImage = 'https://media.example.test/perf-002-image-404.jpg';
const profile = {
  id: 'qa-media-viewer',
  email: 'qa-media@example.test',
  pseudo: 'qa-media',
  soldePoints: 250,
  streakActuel: 2,
  streakMax: 3,
  derniereVisiteAt: null,
  createdAt: '2026-10-01T10:00:00.000Z',
  role: 'VIEWER',
};

async function mockProfile(page: import('@playwright/test').Page) {
  const imageFixture = { status: 0, requests: 0 };
  const blockUnmockedBackend = (route: import('@playwright/test').Route) => route.abort();
  await page.route('http://localhost:3001/**', blockUnmockedBackend);
  await page.route('http://127.0.0.1:3001/**', blockUnmockedBackend);
  await page.route('**/auth/session', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ authentifie: true, profil: profile }),
  }));
  await page.route('**/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(profile),
  }));
  await page.route('**/viewer/announcements/unread-count', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: 'a'.repeat(64) }),
  }));
  await page.route('**/viewer/announcements', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ items: [], nextCursor: null }),
  }));
  await page.route(brokenImage, (route) => {
    imageFixture.status = 404;
    imageFixture.requests += 1;
    return route.fulfill({ status: 404, contentType: 'image/jpeg', body: '' });
  });
  return imageFixture;
}

test('boutique remplace une image distante en erreur sur la carte et le détail', async ({ page }) => {
  const imageFixture = await mockProfile(page);
  await page.route('**/shop/items?*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      items: [{
        id: 'qa-broken-shop-image', type: 'GIFT_CARD', nom: 'Carte cadeau QA',
        description: 'Produit synthétique pour le fallback.', imageUrl: brokenImage,
        costPoints: 100, maxPerUser: null, raffleId: null,
        availableQuantity: 2, remainingForUser: 2,
      }],
      total: 1, page: 1, limit: 24,
    }),
  }));
  await page.route('**/me/shop/purchases?*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ purchases: [], total: 0, page: 1, limit: 10 }),
  }));
  await page.addInitScript(() => localStorage.setItem('skkup-language', 'fr'));
  await page.goto('/dashboard/boutique', { waitUntil: 'domcontentloaded' });

  const card = page.getByRole('button', { name: /Carte cadeau QA/ });
  await expect(card).toBeVisible();
  await expect(card.locator(`img[src="${brokenImage}"]`)).toHaveCount(0);
  await expect(card.locator('.skuup-shop-image-placeholder img.skuup-generated-icon')).toBeVisible();
  await card.click();
  const detail = page.locator('.skuup-shop-detail-content');
  await expect(detail.locator('h3', { hasText: 'Carte cadeau QA' })).toBeVisible();
  await expect(detail.locator(`img[src="${brokenImage}"]`)).toHaveCount(0);
  await expect(detail.locator('.skuup-shop-image-placeholder img.skuup-generated-icon')).toBeVisible();
  await expect.poll(() => imageFixture.requests).toBeGreaterThan(0);
  expect(imageFixture.status).toBe(404);
});

test('tirages remplace une image distante en erreur sur la carte, le détail et le lot', async ({ page }) => {
  const imageFixture = await mockProfile(page);
  await page.route('**:3001/raffles', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([{
      id: 'qa-broken-raffle-image', titre: 'Tirage image QA',
      description: 'Tirage synthétique pour le fallback.',
      dateOuverture: '2026-10-01T10:00:00.000Z',
      dateTirage: '2030-10-20T18:00:00.000Z', statut: 'OUVERT',
      resultatPublieAt: null, ticketsDistribues: 12,
      lots: [{
        id: 'qa-broken-prize-image', nom: 'Lot image QA', valeurEstimee: 50,
        quantite: 1, fournisseur: 'QA', imageUrl: brokenImage,
      }],
    }]),
  }));
  await page.addInitScript(() => localStorage.setItem('skkup-language', 'fr'));
  await page.goto('/tirages', { waitUntil: 'domcontentloaded' });

  const card = page.locator('.skuup-raffle-list-item', { hasText: 'Tirage image QA' });
  await expect(card).toBeVisible();
  await expect(card.locator(`.skuup-raffle-card-media img[src="${brokenImage}"]`)).toHaveCount(0);
  await expect(card.locator('.skuup-raffle-card-media img.skuup-generated-icon[src*="raffle-ticket.png"]')).toBeVisible();

  const detail = page.locator('.skuup-raffle-detail');
  await expect(detail.getByRole('heading', { name: 'Tirage image QA' })).toBeVisible();
  await expect(detail.locator(`.skuup-raffle-detail-hero img[src="${brokenImage}"]`)).toHaveCount(0);
  await expect(detail.locator('.skuup-raffle-detail-hero .skuup-raffle-art img.skuup-generated-icon')).toBeVisible();
  const prize = detail.locator('.skuup-raffle-prizes li', { hasText: 'Lot image QA' });
  await expect(prize.locator(`img[src="${brokenImage}"]`)).toHaveCount(0);
  await expect(prize.locator('img.skuup-generated-icon')).toBeVisible();
  await expect.poll(() => imageFixture.requests).toBeGreaterThan(0);
  expect(imageFixture.status).toBe(404);
});
