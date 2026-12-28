import { expect, test } from '@playwright/test';

const webStoreUrl = 'https://chromewebstore.google.com/detail/skkup/ajececidgjfpacommefhibbcfoakopil?hl=fr&utm_source=ext_sidebar';

async function mockAuthenticatedDashboard(page: import('@playwright/test').Page) {
  await page.route('**/auth/session', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authentifie: true, profil: { id: 'qa-dashboard-extension', email: 'qa-dashboard@example.test', pseudo: 'qa-dashboard', soldePoints: 120, streakActuel: 2, streakMax: 5, derniereVisiteAt: '2026-10-10T10:00:00.000Z', createdAt: '2026-10-01T10:00:00.000Z', role: 'VIEWER' } }),
    });
  });
  await page.route('**/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: 'qa-dashboard-extension', email: 'qa-dashboard@example.test', pseudo: 'qa-dashboard', soldePoints: 120, streakActuel: 2, streakMax: 5, derniereVisiteAt: '2026-10-10T10:00:00.000Z', createdAt: '2026-10-01T10:00:00.000Z', role: 'VIEWER' }),
    });
  });
  await page.route('**/api/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: 'qa-dashboard-extension', email: 'qa-dashboard@example.test', pseudo: 'qa-dashboard', soldePoints: 120, streakActuel: 2, streakMax: 5, derniereVisiteAt: '2026-10-10T10:00:00.000Z', createdAt: '2026-10-01T10:00:00.000Z', role: 'VIEWER' }),
    });
  });
  await page.route('**/extension/pairings', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ appareils: [] }) });
  });
  await page.route('**/announcements/active', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
  });
  await page.route('**/viewer/announcements/unread-count', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: '0'.repeat(64) }) });
  });
  await page.route('**/viewer/announcements', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], nextCursor: null }) });
  });
  await page.route(/raffle-tickets/, async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tickets: [], total: 0, page: 1, limit: 1, totalPages: 0 }) });
  });
}

for (const langue of [
  { code: 'fr', title: 'Association du navigateur', description: 'Associe ton navigateur à ton compte Skkup Viewer pour utiliser l’extension.', pairing: 'Associer l’extension à ton compte', empty: 'Aucun appareil associé.', install: 'Installer l’extension Skkup depuis le Chrome Web Store' },
  { code: 'en', title: 'Pair your browser', description: 'Pair your browser with your Skkup Viewer account to use the extension.', pairing: 'Pair the extension with your account', empty: 'No paired devices.', install: 'Install the Skkup extension from the Chrome Web Store' },
]) {
  for (const viewport of [
    { name: 'desktop-1920', width: 1920, height: 1080 },
    { name: 'desktop-1920-short-963', width: 1920, height: 963 },
    { name: 'desktop-1920-short-953', width: 1920, height: 953 },
    { name: 'desktop-1280', width: 1280, height: 900 },
    { name: 'mobile-390', width: 390, height: 844 },
  ]) {
    test(`dashboard extension ${langue.code} ${viewport.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.addInitScript((value) => window.localStorage.setItem('skkup-language', value), langue.code);
      await mockAuthenticatedDashboard(page);
      await page.goto('/dashboard/extension', { waitUntil: 'domcontentloaded' });

      await expect(page.getByRole('heading', { name: langue.title })).toBeVisible();
      await expect(page.locator('.skuup-extension-devices-toggle')).toHaveCount(0);
      const manageDevices = page.getByRole('button', { name: langue.code === 'en' ? 'Manage paired browsers' : 'Gérer les navigateurs associés' });
      await expect(manageDevices).toBeVisible();
      await manageDevices.click();
      const devicesPanel = page.getByTestId('extension-devices-panel');
      await expect(devicesPanel).toHaveAttribute('data-open', 'true');
      await expect(devicesPanel).toHaveRole('dialog');
      await expect(devicesPanel.getByText(langue.empty)).toBeVisible();
      const refresh = devicesPanel.getByRole('button', { name: langue.code === 'fr' ? 'Actualiser l’état' : 'Refresh status' });
      await refresh.scrollIntoViewIfNeeded();
      await expect(refresh).toBeInViewport();
      const clipping = await refresh.evaluate((element) => {
        const button = element.getBoundingClientRect();
        const panel = element.closest('[data-testid="extension-devices-panel"]')!.getBoundingClientRect();
        return { top: button.top - panel.top, bottom: panel.bottom - button.bottom };
      });
      expect(clipping.top).toBeGreaterThanOrEqual(0);
      expect(clipping.bottom).toBeGreaterThanOrEqual(0);
      await devicesPanel.getByRole('button', { name: langue.code === 'en' ? 'Close' : 'Fermer' }).click();
      await expect(devicesPanel).toHaveAttribute('data-open', 'false');
      await expect(devicesPanel).toBeHidden();
      await expect(page.getByText(langue.description)).toBeVisible();
      const installImage = page.locator('.skuup-extension-install-art img');
      await expect.poll(() => installImage.evaluate((image) => (image as HTMLImageElement).naturalWidth > 0)).toBe(true);
      const browserArtwork = page.locator('.skuup-extension-browser-art');
      const browserImage = browserArtwork.locator('img');
      if (viewport.width > 900) {
        await expect.poll(() => browserImage.evaluate((image) => (image as HTMLImageElement).naturalWidth > 0)).toBe(true);
      } else {
        await expect(browserArtwork).toBeHidden();
      }
      await expect(page.getByRole('link', { name: langue.install })).toHaveAttribute('href', webStoreUrl);
      const installLink = page.getByTestId('extension-install-link');
      await expect(installLink).toHaveAttribute('target', '_blank');
      await expect(installLink).toHaveAttribute('rel', 'noopener noreferrer');
      const installGeometry = await installLink.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, right: rect.right, viewport: window.innerWidth };
      });
      expect(installGeometry.width).toBeGreaterThan(0);
      expect(installGeometry.right).toBeLessThanOrEqual(installGeometry.viewport);
      await expect(page.getByRole('heading', { name: langue.pairing })).toBeAttached();
      if (viewport.name === 'desktop-1920') {
        const artwork = browserArtwork;
        const supported = page.locator('.skuup-platform-supported');
        const artBounds = await artwork.boundingBox();
        const supportedBounds = await supported.boundingBox();
        const imageStyle = await browserImage.evaluate((image) => ({
          fit: getComputedStyle(image).objectFit,
          transform: getComputedStyle(image).transform,
          width: image.getBoundingClientRect().width,
          naturalWidth: (image as HTMLImageElement).naturalWidth,
        }));
        const codeSlotBorder = await page.getByTestId('extension-pairing-code-slot').evaluate((slot) => getComputedStyle(slot).borderTopWidth);
        expect(artBounds).not.toBeNull();
        expect(supportedBounds).not.toBeNull();
        expect(artBounds!.y + artBounds!.height).toBeLessThanOrEqual(supportedBounds!.y + 1);
        expect(imageStyle.naturalWidth).toBeGreaterThan(0);
        expect(imageStyle.width).toBeGreaterThan(0);
        expect(imageStyle.fit).toBe('contain');
        expect(imageStyle.transform).toBe('matrix(2, 0, 0, 2, 0, 0)');
        expect(codeSlotBorder).toBe('1px');
      }
      if (langue.code === 'fr' && viewport.name === 'desktop-1280') {
        await page.screenshot({ path: testInfo.outputPath('extension-current.png'), animations: 'disabled' });
      }
      await expect(page.getByText(langue.code === 'fr' ? 'Plateformes de streaming compatibles' : 'Supported platforms', { exact: true })).toBeAttached();
      const stepGeometry = await page.evaluate(() => {
        const panel = document.querySelector('.skuup-extension-steps-card')!.getBoundingClientRect();
        const row = document.querySelector('[data-testid="extension-step-row"]')!.getBoundingClientRect();
        const cards = [...document.querySelector('[data-testid="extension-step-row"]')!.querySelectorAll('[data-testid^="extension-step-"]')].map((element) => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width };
        });
        return { panel: { left: panel.left, right: panel.right }, row: { left: row.left, right: row.right }, cards };
      });
      expect(stepGeometry.cards).toHaveLength(3);
      expect(stepGeometry.cards[0].left).toBeGreaterThan(stepGeometry.panel.left);
      expect(stepGeometry.cards[2].right).toBeLessThan(stepGeometry.panel.right);
      const stepWidths = stepGeometry.cards.map((card) => card.width);
      expect(Math.max(...stepWidths) - Math.min(...stepWidths)).toBeLessThanOrEqual(1);

      if (viewport.name.startsWith('desktop-1920-short-')) {
        const heightLayout = await page.evaluate(() => {
          const root = document.querySelector<HTMLElement>('.skuup-extension-page')!;
          const grid = root.querySelector<HTMLElement>('.skuup-extension-reference-grid')!;
          const box = (element: Element) => {
            const rect = element.getBoundingClientRect();
            return { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left };
          };
          const within = (outer: ReturnType<typeof box>, inner: ReturnType<typeof box>) =>
            inner.top >= outer.top - 1 && inner.left >= outer.left - 1 && inner.bottom <= outer.bottom + 1 && inner.right <= outer.right + 1;
          const rootBox = box(root);
          const gridBox = box(grid);
          const cards = Array.from(grid.querySelectorAll<HTMLElement>(':scope > .skuup-extension-reference-card'));
          const cardBounds = cards.map((card) => {
            const cardBox = box(card);
            const title = card.querySelector(':scope > h2');
            const description = card.querySelector(':scope > p');
            const action = card.querySelector('.skuup-extension-install-button, [data-testid="extension-pairing-panel"] .skuup-button');
            const artwork = card.querySelector<HTMLElement>('.skuup-extension-browser-art, .skuup-extension-install-art');
            const artworkImage = artwork?.querySelector('img');
            const stepRow = card.querySelector<HTMLElement>('[data-testid="extension-step-row"]');
            const steps = stepRow ? Array.from(stepRow.children) : [];
            const content = [title, description, action, stepRow, ...steps].filter((element): element is Element => Boolean(element));
            return {
              withinGrid: within(gridBox, cardBox),
              contentWithinCard: content.every((element) => within(cardBox, box(element))),
              artworkWithinCard: !artwork || within(cardBox, box(artwork)),
              imageWithinArt: !artworkImage || within(box(artwork!), box(artworkImage)),
              stepsWithinRow: !stepRow || steps.every((step) => within(box(stepRow), box(step))),
            };
          });
          const rows = getComputedStyle(root).gridTemplateRows.trim().split(/\s+/);
          return {
            viewport: { width: window.innerWidth, height: window.innerHeight },
            scrollY: window.scrollY,
            documentHeight: document.documentElement.scrollHeight,
            root: rootBox,
            grid: gridBox,
            trackCount: rows.length,
            gridFillsHeight: gridBox.bottom >= rootBox.bottom - 48,
            cardBounds,
          };
        });
        expect(heightLayout.viewport).toEqual({ width: 1920, height: viewport.height });
        expect(heightLayout.scrollY).toBe(0);
        expect(heightLayout.documentHeight).toBeLessThanOrEqual(heightLayout.viewport.height + 1);
        expect(heightLayout.trackCount, `Short Extension root must have one content track: ${JSON.stringify(heightLayout)}`).toBe(1);
        expect(heightLayout.gridFillsHeight, `Short Extension grid must use the available height: ${JSON.stringify(heightLayout)}`).toBe(true);
        expect(heightLayout.cardBounds).toHaveLength(4);
        for (const card of heightLayout.cardBounds) {
          expect(card.withinGrid, `Short Extension card must fit its grid: ${JSON.stringify(card)}`).toBe(true);
          expect(card.contentWithinCard, `Short Extension text and actions must fit their card: ${JSON.stringify(card)}`).toBe(true);
          expect(card.artworkWithinCard, `Short Extension artwork must fit its card: ${JSON.stringify(card)}`).toBe(true);
          expect(card.imageWithinArt, `Short Extension illustration must fit its artwork region: ${JSON.stringify(card)}`).toBe(true);
          expect(card.stepsWithinRow, `Short Extension steps must fit their row: ${JSON.stringify(card)}`).toBe(true);
        }
      }

      const pairingPanels = page.getByTestId('extension-pairing-grid').locator(':scope > [data-testid$="-panel"]');
      await expect(pairingPanels).toHaveCount(2);
      const panelBoxes = await pairingPanels.evaluateAll((elements) => elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { left: Math.round(rect.left), width: Math.round(rect.width), height: Math.round(rect.height), top: Math.round(rect.top), bottom: Math.round(rect.bottom) };
      }));
      expect(panelBoxes).toHaveLength(2);
      expect(panelBoxes.filter((panel) => panel.height > 0)).toHaveLength(1);
      expect(panelBoxes.filter((panel) => panel.height === 0)).toHaveLength(1);

      const layout = await page.evaluate(() => ({
        viewport: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
      }));
      expect(layout.viewport).toBe(viewport.width);
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport);
      expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport);
    });
  }
}

test('la modale des appareils associés garde son titre et ses commandes sur les petits viewports', async ({ page }, testInfo) => {
  for (const viewport of [{ width: 320, height: 360 }, { width: 390, height: 844 }]) {
    const failedRelevantReads: string[] = [];
    page.on('response', (response) => {
      if (response.status() >= 400 && /raffle-tickets|announcements/.test(response.url())) {
        failedRelevantReads.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.setViewportSize(viewport);
    await page.addInitScript(() => window.localStorage.setItem('skkup-language', 'fr'));
    await mockAuthenticatedDashboard(page);
    const raffleTicketsResponse = page.waitForResponse((response) => /raffle-tickets/.test(response.url()));
    await page.goto('/dashboard/extension', { waitUntil: 'domcontentloaded' });
    expect((await raffleTicketsResponse).status()).toBe(200);

    const trigger = page.getByRole('button', { name: 'Gérer les navigateurs associés' });
    const bodyOverflow = await page.locator('body').evaluate((body) => (body as HTMLElement).style.overflow);
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Appareils associés' });
    const title = dialog.getByRole('heading', { name: 'Appareils associés' });
    const close = dialog.getByRole('button', { name: 'Fermer les appareils associés' });
    await expect(dialog).toBeVisible();
    expect(await page.locator('.skuup-viewer-notification-toast').count()).toBe(0);
    expect(failedRelevantReads, failedRelevantReads.join('\n')).toEqual([]);
    await expect(title).toBeInViewport();
    await expect(dialog.getByText('Aucun appareil associé.')).toBeVisible();
    await expect(close).toBeFocused();
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');

    const geometry = await dialog.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const titleRect = element.querySelector('h2')!.getBoundingClientRect();
      return {
        left: Math.round(rect.left), top: Math.round(rect.top),
        right: Math.round(rect.right), bottom: Math.round(rect.bottom),
        width: Math.round(rect.width), height: Math.round(rect.height),
        titleTop: Math.round(titleRect.top), titleBottom: Math.round(titleRect.bottom),
        scrollHeight: element.scrollHeight, clientHeight: element.clientHeight,
      };
    });
    expect(geometry.left).toBeGreaterThanOrEqual(0);
    expect(geometry.top).toBeGreaterThanOrEqual(0);
    expect(geometry.right).toBeLessThanOrEqual(viewport.width);
    expect(geometry.bottom).toBeLessThanOrEqual(viewport.height);
    expect(geometry.titleTop).toBeGreaterThanOrEqual(geometry.top);
    console.log(`EXTENSION_MODAL_GEOMETRY ${viewport.width}x${viewport.height} ${JSON.stringify(geometry)}`);
    await page.screenshot({ path: testInfo.outputPath(`extension-devices-${viewport.width}x${viewport.height}.png`) });

    if (viewport.width === 320) {
      const refresh = dialog.getByRole('button', { name: 'Actualiser l’état' });
      await page.keyboard.press('Shift+Tab');
      await expect(refresh).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await page.keyboard.press('Escape');
    } else {
      await close.click();
    }

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('body')).toHaveCSS('overflow', bodyOverflow || 'visible');
  }
});
