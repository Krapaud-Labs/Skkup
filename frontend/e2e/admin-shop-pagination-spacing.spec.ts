import { expect, test } from '@playwright/test';

const adminProfile = {
  id: 'shop-pagination-qa', email: 'shop-pagination-qa@example.test',
  pseudo: 'Admin pagination QA', role: 'ADMIN', soldePoints: 0,
  streakActuel: 0, streakMax: 0, derniereVisiteAt: null,
};

for (const viewport of [
  { name: '1920x953', width: 1920, height: 953 },
  { name: '1920x963', width: 1920, height: 963 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '390x844', width: 390, height: 844 },
]) {
  test(`pagination boutique ${viewport.name}: spacing, states and keyboard`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript(() => localStorage.setItem('skkup-language', 'fr'));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.startsWith('/api/') ? url.pathname.slice(4) : url.pathname;
      if (url.pathname === '/auth/session' || path === '/auth/session') {
        await route.fulfill({ json: { authentifie: true, profil: adminProfile } });
      } else if (path === '/me') {
        await route.fulfill({ json: adminProfile });
      } else if (path.startsWith('/viewer/announcements')) {
        await route.fulfill({ json: path.endsWith('unread-count') ? { publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: '0'.repeat(64) } : { items: [], nextCursor: null } });
      } else if (path === '/admin/shop/items') {
        const requestedPage = Number(url.searchParams.get('page') ?? 1);
        const items = Array.from({ length: 50 }, (_, index) => ({
          id: `shop-item-${requestedPage}-${index}`, type: 'PROMO_CODE', nom: `Code QA ${requestedPage}-${index}`,
          description: 'Entrée synthétique', imageUrl: null, costPoints: 100, maxPerUser: 1,
          raffleId: null, active: true, availableCodeCount: 2,
        }));
        await route.fulfill({ json: { items, total: 120, page: requestedPage, limit: 50 } });
      } else if (path === '/admin/shop/purchases') {
        await route.fulfill({ json: { items: [], total: 0, page: 1, limit: 25 } });
      } else if (url.port === '3001' || url.pathname.startsWith('/api/')) {
        await route.fulfill({ json: [] });
      } else {
        await route.continue();
      }
    });

    await page.goto('/admin/shop', { waitUntil: 'domcontentloaded' });
    const pagination = page.locator('.skuup-admin-shop-page .skuup-shop-pagination:visible').first();
    await expect(pagination).toBeVisible();
    const previous = pagination.getByRole('button', { name: 'Précédente' });
    const next = pagination.getByRole('button', { name: 'Suivante' });
    const label = pagination.locator('span');
    await expect(previous).toBeDisabled();
    await expect(label).toHaveText('Page 1 sur 3');

    const measure = async () => page.evaluate(() => {
      const row = [...document.querySelectorAll<HTMLElement>('.skuup-admin-shop-page .skuup-shop-pagination')].find((candidate) => candidate.getClientRects().length > 0)!;
      const text = row.querySelector('span')!.getBoundingClientRect();
      const prev = row.querySelector('button')!.getBoundingClientRect();
      const next = row.querySelectorAll('button')[1]!.getBoundingClientRect();
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        row: { left: row.getBoundingClientRect().left, right: row.getBoundingClientRect().right, top: row.getBoundingClientRect().top },
        computedGap: getComputedStyle(row).gap,
        ancestry: (() => { const result = []; let node: HTMLElement | null = row; while (node) { result.push(`${node.tagName}.${node.className}`); node = node.parentElement; } return result.slice(0, 7); })(),
        cssRuleTexts: [...document.styleSheets].flatMap((sheet) => { try { return [...sheet.cssRules].map((rule) => rule.cssText).filter((text) => text.includes('skuup-admin-shop-page') && text.includes('skuup-shop-pagination')); } catch { return []; } }),
        label: { left: text.left, right: text.right, top: text.top, height: text.height },
        previous: { left: prev.left, right: prev.right, top: prev.top, height: prev.height },
        next: { left: next.left, right: next.right, top: next.top, height: next.height },
        rowStyle: { display: getComputedStyle(row).display, justifyContent: getComputedStyle(row).justifyContent, alignItems: getComputedStyle(row).alignItems, columnGap: getComputedStyle(row).columnGap },
        previousStyle: { flex: getComputedStyle(row.querySelector('button')!).flex, marginRight: getComputedStyle(row.querySelector('button')!).marginRight },
        previousLabelGap: text.left - prev.right,
        labelNextGap: next.left - text.right,
      };
    });
    const first = await measure();
    console.log(`Pagination mesure ${viewport.name}: ${JSON.stringify(first)}`);
    expect(first.documentWidth).toBeLessThanOrEqual(viewport.width);
    expect(first.previousLabelGap).toBeGreaterThanOrEqual(8);
    expect(first.labelNextGap).toBeGreaterThanOrEqual(8);
    expect(first.computedGap).toBe('12px');
    expect(Math.abs((first.label.top + first.label.height / 2) - (first.previous.top + first.previous.height / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs((first.label.top + first.label.height / 2) - (first.next.top + first.next.height / 2))).toBeLessThanOrEqual(1);

    await page.screenshot({ path: `test-results/admin-shop-pagination/${viewport.name}-first.png`, fullPage: true, animations: 'disabled' });
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(label).toHaveText('Page 2 sur 3');
    await expect(page.getByRole('row', { name: /Code QA 2-0/u })).toBeVisible();
    await expect(previous).toBeEnabled();
    await expect(next).toBeEnabled();
    await page.screenshot({ path: `test-results/admin-shop-pagination/${viewport.name}-middle.png`, fullPage: true, animations: 'disabled' });
    await previous.focus();
    await page.keyboard.press('Tab');
    await expect(next).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(label).toHaveText('Page 3 sur 3');
    await expect(page.getByRole('row', { name: /Code QA 3-0/u })).toBeVisible();
    await expect(next).toBeDisabled();
    await page.screenshot({ path: `test-results/admin-shop-pagination/${viewport.name}-last.png`, fullPage: true, animations: 'disabled' });
  });
}
