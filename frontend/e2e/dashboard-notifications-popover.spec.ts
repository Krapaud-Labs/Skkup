import { expect, test, type Page } from '@playwright/test';

const profile = (role: 'VIEWER' | 'ADMIN') => ({
  id: `notification-popover-${role.toLowerCase()}`,
  email: 'notifications@example.test',
  pseudo: 'Notifications QA',
  role,
  soldePoints: 120,
  streakActuel: 3,
  streakMax: 7,
  derniereVisiteAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const firstPage = Array.from({ length: 8 }, (_, index) => ({
  id: `announcement-${index + 1}`,
  titre: `Annonce ${index + 1}`,
  texte: `Texte de test local ${index + 1}. ${'Une information de test sans donnée réelle. '.repeat(5)}`,
}));
const secondPage = [{
  id: 'announcement-9',
  titre: 'Annonce 9',
  texte: 'Dernière annonce de la fixture locale.',
}];

async function mockAuthenticatedDashboard(
  page: Page,
  role: 'VIEWER' | 'ADMIN',
  options: { failFirstRefresh?: boolean; failNextPage?: boolean } = {},
) {
  let firstPageRequests = 0;
  let nextPageFailureUsed = false;
  let resolveInitialList!: () => void;
  const initialListLoaded = new Promise<void>((resolve) => { resolveInitialList = resolve; });
  const viewedIds = new Set<string>();
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
      await route.abort();
      return;
    }

    const isApi = url.port === '3001' || url.pathname.startsWith('/api/');
    if (!isApi) {
      if (url.pathname === '/socket.io/' || url.pathname.startsWith('/socket.io/')) {
        await route.abort();
        return;
      }
      await route.continue();
      return;
    }

    const path = url.pathname.replace(/^\/api/, '');
    if (path === '/auth/session') {
      await route.fulfill({ json: { authentifie: true, profil: profile(role) } });
      return;
    }
    if (path === '/me') {
      await route.fulfill({ json: profile(role) });
      return;
    }
    if (path === '/viewer/announcements/unread-count') {
      const body = request.postDataJSON() as { readIds?: string[] };
      for (const id of body.readIds ?? []) viewedIds.add(id);
      await route.fulfill({
        json: {
          publishedCount: 9,
          readPublishedCount: [...viewedIds].filter((id) => [...firstPage, ...secondPage].some((item) => item.id === id)).length,
          publishedSetFingerprint: 'a'.repeat(64),
        },
      });
      return;
    }
    if (path === '/viewer/announcements') {
      const cursor = url.searchParams.get('cursor');
      if (cursor) {
        if (options.failNextPage && !nextPageFailureUsed) {
          nextPageFailureUsed = true;
          await route.fulfill({ status: 503, json: { message: 'Fixture pagination unavailable' } });
          return;
        }
        await route.fulfill({ json: { items: secondPage, nextCursor: null } });
        return;
      }
      firstPageRequests += 1;
      if (options.failFirstRefresh && firstPageRequests === 2) {
        await route.fulfill({ status: 503, json: { message: 'Fixture refresh unavailable' } });
        return;
      }
      await route.fulfill({ json: { items: firstPage, nextCursor: 'cursor-2' } });
      if (firstPageRequests === 1) resolveInitialList();
      return;
    }
    if (path === '/admin/announcements') {
      await route.fulfill({ json: [] });
      return;
    }
    if (path.startsWith('/content/')) {
      await route.fulfill({ json: { title: 'Règlement', intro: '', sections: [] } });
      return;
    }
    await route.fulfill({ json: request.method() === 'GET' ? [] : {} });
  });

  await page.addInitScript(() => localStorage.setItem('skkup-language', 'fr'));
  await page.goto(role === 'ADMIN' ? '/admin/announcements' : '/dashboard/reglement', {
    waitUntil: 'domcontentloaded',
  });
  return { initialListLoaded };
}

for (const scenario of [
  { role: 'VIEWER' as const, width: 1440, height: 900, name: 'Viewer desktop' },
  { role: 'VIEWER' as const, width: 360, height: 540, name: 'Viewer mobile court' },
  { role: 'ADMIN' as const, width: 1440, height: 900, name: 'Admin desktop' },
  { role: 'ADMIN' as const, width: 360, height: 540, name: 'Admin mobile court' },
]) {
  test(`${scenario.name}: le popover reste fixed et dans le viewport`, async ({ page }) => {
    await page.setViewportSize({ width: scenario.width, height: scenario.height });
    const fixtures = await mockAuthenticatedDashboard(page, scenario.role);
    await fixtures.initialListLoaded;
    const bell = page.getByRole('button', { name: /^Notifications/ });
    await expect(bell).toBeVisible();
    await bell.click();
    const popover = page.getByRole('region', { name: 'Notifications' });
    await expect(popover).toBeVisible();
    await expect(popover).toHaveCSS('position', 'fixed');
    expect(await popover.evaluate((node) => node.parentElement === document.body)).toBe(true);

    const bounds = await popover.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(scenario.width);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(scenario.height);
    const list = popover.locator('.skuup-viewer-notification-list');
    await expect(list).toBeVisible();
    if (scenario.height < 600) {
      expect(await list.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
    }
  });
}

test('la lecture d’une annonce met à jour son état puis Échap rend le focus à la cloche', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const fixtures = await mockAuthenticatedDashboard(page, 'VIEWER');
  await fixtures.initialListLoaded;
  const bell = page.getByRole('button', { name: /^Notifications/ });
  await bell.click();
  const unread = page.getByRole('button', { name: 'Annonce 1, annonce non lue' });
  await expect(unread).toBeVisible();
  await unread.click();
  await expect(page.getByRole('dialog', { name: 'Annonce 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Fermer l’annonce' }).click();

  await bell.click();
  await expect(page.getByRole('button', { name: 'Annonce 1, annonce lue' })).toHaveClass(/is-read/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Notifications' })).toBeHidden();
  await expect(bell).toBeFocused();
});

test('le retry relance le premier chargement et la pagination après leurs erreurs', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const fixtures = await mockAuthenticatedDashboard(page, 'VIEWER', { failFirstRefresh: true, failNextPage: true });
  await fixtures.initialListLoaded;
  const bell = page.getByRole('button', { name: /^Notifications/ });
  await bell.click();
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Annonce 1, annonce non lue' })).toBeVisible();
  await page.getByRole('button', { name: 'Réessayer' }).click();

  await page.getByRole('button', { name: 'Charger plus' }).click();
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByRole('button', { name: 'Annonce 9, annonce non lue' })).toBeVisible();
});
