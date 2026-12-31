import { expect, test, type Page, type Route } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const fixedNow = new Date('2026-12-30T12:00:00.000Z');
const longPrizeName = 'Coffret premium de découverte et accessoires de streaming édition spéciale Skkup';
const shortPrizeName = 'Carte cadeau';
const viewer = {
  id: 'qa-home-responsive-viewer',
  email: 'home-responsive@example.test',
  pseudo: 'Viewer QA',
  role: 'VIEWER',
  soldePoints: 1280,
  streakActuel: 14,
  streakMax: 30,
  timeZone: 'Europe/Paris',
  dernierCheckinAt: fixedNow.toISOString(),
  derniereVisiteAt: fixedNow.toISOString(),
  createdAt: '2026-01-01T10:00:00.000Z',
};

const cardPool = [
  { id: 'qa-card-classic-one', userId: viewer.id, streakPalier: 7, grattee: false, gainType: null, gainMontant: null, createdAt: fixedNow.toISOString(), gratteeAt: null },
  { id: 'qa-card-premium-two', userId: viewer.id, streakPalier: 14, grattee: false, gainType: null, gainMontant: null, createdAt: fixedNow.toISOString(), gratteeAt: null },
  { id: 'qa-card-classic-three', userId: viewer.id, streakPalier: 3, grattee: false, gainType: null, gainMontant: null, createdAt: fixedNow.toISOString(), gratteeAt: null },
];

const openRaffle = {
  id: 'qa-home-open-draw',
  titre: 'Tirage de janvier',
  description: 'Fixture visuelle locale.',
  dateOuverture: '2026-12-01T10:00:00.000Z',
  dateTirage: '2027-01-15T20:00:00.000Z',
  statut: 'OUVERT',
  lots: [
    { id: 'qa-prize-long', nom: longPrizeName, valeurEstimee: '250 €', quantite: 1, fournisseur: 'Partenaire QA' },
    { id: 'qa-prize-short', nom: shortPrizeName, valeurEstimee: '25 €', quantite: 2, fournisseur: 'Fixture locale' },
  ],
  ticketsDistribues: 24,
};

const viewports = [
  { name: 'desktop-1920x1080', width: 1920, height: 1080 },
  { name: 'chrome-1920x963', width: 1920, height: 963 },
  { name: 'chrome-1920x953', width: 1920, height: 953 },
  { name: 'narrow-390x844', width: 390, height: 844 },
  { name: 'narrow-short-390x640', width: 390, height: 640 },
];

const counts = [1, 2, 3];
const fixtureOriginHosts = new Set(['127.0.0.1', 'localhost']);
const dashboardSummary = {
  profil: {
    id: viewer.id,
    pseudo: viewer.pseudo,
    soldePoints: viewer.soldePoints,
    streakActuel: viewer.streakActuel,
    streakMax: viewer.streakMax,
    dernierCheckinAt: viewer.dernierCheckinAt,
    derniereVisiteAt: viewer.derniereVisiteAt,
  },
  visionnage: { secondesValidees: 7200, sessions: 8 },
  activite: { ticketsTirage: 6, cartesAGratterDisponibles: 2 },
  transactionsRecentes: [],
};

type SafetyLog = {
  externalRequests: string[];
  blockedMutations: string[];
  unexpectedApiRequests: string[];
  readOnlyAnnouncementCountPosts: number;
};

async function installSafeFixtures(page: Page, cardCount: number, safety: SafetyLog) {
  await page.route('**/*', async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!fixtureOriginHosts.has(url.hostname)) {
      safety.externalRequests.push(`${request.method()} ${url.origin}${url.pathname}`);
      await route.abort();
      return;
    }

    const pathName = url.pathname;
    if (pathName === '/socket.io' || pathName.startsWith('/socket.io/')) {
      await route.abort();
      return;
    }

    const isApiRequest = url.port === '3001' || pathName.startsWith('/api/');
    if (!isApiRequest) {
      if (request.method() !== 'GET') {
        safety.blockedMutations.push(`${request.method()} ${url.origin}${pathName}`);
        await route.abort();
        return;
      }
      await route.continue();
      return;
    }

    const apiPath = pathName.startsWith('/api/') ? pathName.slice('/api'.length) : pathName;
    const method = request.method();
    if (method === 'POST' && apiPath === '/viewer/announcements/unread-count') {
      safety.readOnlyAnnouncementCountPosts += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          publishedCount: 0,
          readPublishedCount: 0,
          publishedSetFingerprint: '0'.repeat(64),
        }),
      });
      return;
    }

    if (method !== 'GET') {
      safety.blockedMutations.push(`${method} ${url.origin}${apiPath}`);
      await route.abort();
      return;
    }

    const responseByPath: Record<string, unknown> = {
      '/auth/session': { authentifie: true, profil: viewer },
      '/me': viewer,
      '/me/dashboard/summary': dashboardSummary,
      '/me/raffle-tickets': { tickets: [], page: 1, limit: 10, total: 0, totalPages: 1 },
      '/me/scratch-cards': cardPool.slice(0, cardCount),
      '/raffles': [openRaffle],
      '/announcements/active': [],
      '/viewer/announcements': { items: [], nextCursor: null },
    };
    if (Object.hasOwn(responseByPath, apiPath)) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(responseByPath[apiPath]) });
      return;
    }

    safety.unexpectedApiRequests.push(`${method} ${url.origin}${apiPath}`);
    await route.abort();
  });
}

for (const viewport of viewports) {
  for (const cardCount of counts) {
    test(`/dashboard filled scratch cards and draw fit ${viewport.name} with ${cardCount} cards`, async ({ page }, testInfo) => {
      const safety: SafetyLog = {
        externalRequests: [],
        blockedMutations: [],
        unexpectedApiRequests: [],
        readOnlyAnnouncementCountPosts: 0,
      };
      await page.clock.install({ time: fixedNow });
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(() => localStorage.setItem('skkup-language', 'fr'));
      await installSafeFixtures(page, cardCount, safety);

      const response = await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
      expect(response?.status(), 'Dashboard document response').toBeLessThan(400);
      const cardPanel = page.locator('.skuup-viewer-v3-card-inventory');
      const drawPanel = page.locator('.skuup-viewer-v3-draws-panel');
      const activityPanel = page.locator('.skuup-viewer-v3-activity-panel');
      await expect(cardPanel).toBeVisible();
      await expect(drawPanel).toBeVisible();
      await expect(activityPanel).toBeVisible();
      const emptyActivity = activityPanel.locator('.skuup-viewer-v3-empty-panel');
      await expect(emptyActivity).toBeVisible();
      await expect(emptyActivity.locator('.skuup-viewer-v3-empty-icon')).toHaveCount(0);
      await expect(emptyActivity.getByText('Aucune activité pour l’instant.')).toBeVisible();
      await expect(emptyActivity.getByText('Les activités apparaîtront ici dès que ton compte aura des événements à afficher.')).toBeVisible();
      await expect(emptyActivity.getByRole('link', { name: 'Associer l’extension' })).toHaveAttribute('href', '/dashboard/extension');
      const images = cardPanel.locator('.skuup-viewer-v3-scratch-card-image');
      await expect(images).toHaveCount(cardCount);
      await expect.poll(
        () => images.evaluateAll((elements) => elements.every((element) => {
          const image = element as HTMLImageElement;
          return image.complete && image.naturalWidth > 0;
        })),
        { message: 'Every scratch-card artwork finishes loading before layout measurement' },
      ).toBe(true);
      const scratchAction = cardPanel.getByRole('button', { name: 'Gratter la carte' });
      await expect(scratchAction).toBeVisible();
      const longPrize = drawPanel.locator('.skuup-viewer-v3-draw-prize-name > strong').filter({ hasText: longPrizeName });
      const shortPrize = drawPanel.locator('.skuup-viewer-v3-draw-prize-name > strong').filter({ hasText: shortPrizeName });
      await expect(longPrize).toBeVisible();
      await expect(shortPrize).toBeVisible();

      const measured = await page.evaluate(() => {
        const bounds = (selector: string) => {
          const element = document.querySelector<HTMLElement>(selector);
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height, scrollWidth: element.scrollWidth, scrollHeight: element.scrollHeight, clientWidth: element.clientWidth, clientHeight: element.clientHeight };
        };
        const cardPanelElement = document.querySelector<HTMLElement>('.skuup-viewer-v3-card-inventory');
        const drawPanelElement = document.querySelector<HTMLElement>('.skuup-viewer-v3-draws-panel');
        const artListElement = document.querySelector<HTMLElement>('.skuup-viewer-v3-card-art-list');
        const scratchButton = document.querySelector<HTMLElement>('.skuup-viewer-v3-scratch-action');
        const longPrizeElement = [...document.querySelectorAll<HTMLElement>('.skuup-viewer-v3-draw-prize-name > strong')].find((element) => element.textContent?.includes('Coffret premium de découverte'));
        const shortPrizeElement = [...document.querySelectorAll<HTMLElement>('.skuup-viewer-v3-draw-prize-name > strong')].find((element) => element.textContent?.includes('Carte cadeau'));
        const imageElements = [...document.querySelectorAll<HTMLImageElement>('.skuup-viewer-v3-scratch-card-image')];
        const cardItems = [...document.querySelectorAll<HTMLElement>('.skuup-viewer-v3-card-art-item')];
        const scrollAncestors = [];
        let ancestor = document.querySelector<HTMLElement>('.skuup-viewer-v3-card-inventory');
        while (ancestor) {
          const style = getComputedStyle(ancestor);
          if (ancestor.scrollHeight > ancestor.clientHeight || style.overflowY !== 'visible') {
            const box = ancestor.getBoundingClientRect();
            scrollAncestors.push({
              selector: ancestor.className || ancestor.tagName.toLowerCase(),
              overflowY: style.overflowY,
              clientHeight: ancestor.clientHeight,
              scrollHeight: ancestor.scrollHeight,
              scrollTop: ancestor.scrollTop,
              top: box.top,
              bottom: box.bottom,
            });
          }
          ancestor = ancestor.parentElement;
        }
        const rect = (element: Element) => {
          const box = element.getBoundingClientRect();
          return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
        };
        return {
          viewport: { width: window.innerWidth, height: window.innerHeight },
          document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, scrollY: window.scrollY },
          body: { width: document.body.scrollWidth, height: document.body.scrollHeight },
          cardPanel: bounds('.skuup-viewer-v3-card-inventory'),
          cardBody: bounds('.skuup-viewer-v3-card-inventory-body'),
          cardSummary: bounds('.skuup-viewer-v3-card-inventory-summary'),
          artList: bounds('.skuup-viewer-v3-card-art-list'),
          scratchAction: bounds('.skuup-viewer-v3-scratch-action'),
          drawPanel: bounds('.skuup-viewer-v3-draws-panel'),
          drawContent: bounds('.skuup-viewer-v3-draw-content'),
          longPrize: longPrizeElement ? { ...rect(longPrizeElement), text: longPrizeElement.textContent, lineHeight: getComputedStyle(longPrizeElement).lineHeight, lineClamp: getComputedStyle(longPrizeElement).webkitLineClamp, whiteSpace: getComputedStyle(longPrizeElement).whiteSpace, scrollHeight: longPrizeElement.scrollHeight, clientHeight: longPrizeElement.clientHeight } : null,
          shortPrize: shortPrizeElement ? { ...rect(shortPrizeElement), text: shortPrizeElement.textContent, scrollHeight: shortPrizeElement.scrollHeight, clientHeight: shortPrizeElement.clientHeight } : null,
          images: imageElements.map((image, index) => {
            const source = new URL(image.currentSrc || image.src, location.href);
            const art = image.closest<HTMLElement>('.skuup-viewer-v3-card-art-item');
            return {
              index,
              source: source.searchParams.get('url') ?? source.pathname,
              loaded: image.complete && image.naturalWidth > 0,
              naturalWidth: image.naturalWidth,
              naturalHeight: image.naturalHeight,
              naturalRatio: image.naturalWidth / image.naturalHeight,
              bounds: rect(image),
              artBounds: art ? rect(art) : null,
              objectFit: getComputedStyle(image).objectFit,
            };
          }),
          cardItems: cardItems.map(rect),
          scrollAncestors,
          overlap: cardPanelElement && drawPanelElement ? rect(cardPanelElement).x < rect(drawPanelElement).right && rect(cardPanelElement).right > rect(drawPanelElement).x && rect(cardPanelElement).y < rect(drawPanelElement).bottom && rect(cardPanelElement).bottom > rect(drawPanelElement).y : null,
          imageCtaOverlap: artListElement && scratchButton ? rect(artListElement).x < rect(scratchButton).right && rect(artListElement).right > rect(scratchButton).x && rect(artListElement).y < rect(scratchButton).bottom && rect(artListElement).bottom > rect(scratchButton).y : null,
        };
      });

      expect(measured.document.width, 'No horizontal document overflow').toBeLessThanOrEqual(viewport.width);
      expect(measured.body.width, 'No horizontal body overflow').toBeLessThanOrEqual(viewport.width);
      expect(measured.document.scrollY, 'Dashboard document starts at the top without page scrolling').toBe(0);
      if (viewport.width === 1920) {
        expect(measured.document.height, 'Desktop dashboard document must fit the viewport height').toBeLessThanOrEqual(viewport.height + 1);
      }
      expect(measured.cardPanel).not.toBeNull();
      expect(measured.cardBody).not.toBeNull();
      expect(measured.cardSummary).not.toBeNull();
      expect(measured.artList).not.toBeNull();
      expect(measured.scratchAction).not.toBeNull();
      expect(measured.drawPanel).not.toBeNull();
      expect(measured.drawContent).not.toBeNull();
      expect(measured.overlap, 'The scratch-card and draw panels do not overlap').toBe(false);
      expect(measured.imageCtaOverlap, 'The artwork region does not overlap its CTA').toBe(false);
      const cardPanelBounds = measured.cardPanel!;
      const cardBody = measured.cardBody!;
      const scratchActionBox = measured.scratchAction!;
      expect(scratchActionBox.x).toBeGreaterThanOrEqual(cardBody.x - 1);
      expect(scratchActionBox.right).toBeLessThanOrEqual(cardBody.right + 1);
      expect(scratchActionBox.y).toBeGreaterThanOrEqual(cardBody.y - 1);
      expect(scratchActionBox.bottom).toBeLessThanOrEqual(cardBody.bottom + 1);
      expect(scratchActionBox.bottom).toBeLessThanOrEqual(cardPanelBounds.bottom + 1);
      expect(measured.images).toHaveLength(cardCount);

      const expectedSources = cardPool.slice(0, cardCount).map((card) => card.streakPalier >= 14 ? '/assets/dashboard/rewards/scratch-ticket-premium.png' : '/assets/dashboard/rewards/scratch-ticket-classic.png');
      for (const [index, image] of measured.images.entries()) {
        expect(image.loaded, `Scratch image ${index} loads`).toBe(true);
        expect(image.source, `Scratch image ${index} uses the streak-approved asset`).toBe(expectedSources[index]);
        expect(Math.abs(image.naturalRatio - 1664 / 945), `Scratch image ${index} keeps native asset ratio through Next image optimization`).toBeLessThan(0.02);
        expect(image.objectFit, `Scratch image ${index} is contained without crop`).toBe('contain');
        expect(image.bounds.x).toBeGreaterThanOrEqual(cardBody.x - 1);
        expect(image.bounds.right).toBeLessThanOrEqual(cardBody.right + 1);
        expect(image.bounds.y).toBeGreaterThanOrEqual(cardBody.y - 1);
        expect(image.bounds.bottom).toBeLessThanOrEqual(cardBody.bottom + 1);
        expect(image.artBounds).not.toBeNull();
      }

      expect(measured.longPrize).not.toBeNull();
      expect(measured.shortPrize).not.toBeNull();
      expect(measured.longPrize!.whiteSpace).toBe('normal');
      expect(measured.longPrize!.scrollHeight, 'The long prize title is fully visible without line-clamp truncation').toBeLessThanOrEqual(measured.longPrize!.clientHeight + 1);
      expect(measured.longPrize!.height).toBeGreaterThan(measured.shortPrize!.height);
      for (const prize of [measured.longPrize!, measured.shortPrize!]) {
        expect(prize.x).toBeGreaterThanOrEqual(measured.drawPanel!.x - 1);
        expect(prize.right).toBeLessThanOrEqual(measured.drawPanel!.right + 1);
        expect(prize.y).toBeGreaterThanOrEqual(measured.drawPanel!.y - 1);
        expect(prize.bottom).toBeLessThanOrEqual(measured.drawPanel!.bottom + 1);
      }

      const reportRoot = path.resolve(process.env.QA_CAPTURE_DIR ?? path.resolve(process.cwd(), '../.codex/work-items/2026-12-31-viewer-home-scratch-draw-responsive/reports/captures'));
      const captureRoot = reportRoot;
      await mkdir(captureRoot, { recursive: true });
      const safeName = `${viewport.name}-cards-${cardCount}`;
      const screenshots: string[] = [];
      const captureLayout = cardCount === 2 || (cardCount === 3 && viewport.width === 1920);
      if (captureLayout) {
        const layoutScreenshot = `viewer-home-${safeName}.png`;
        screenshots.push(layoutScreenshot);
        await page.screenshot({ path: path.join(captureRoot, layoutScreenshot), fullPage: viewport.width < 600 });
        const recentActivityScreenshot = `viewer-home-${safeName}-recent-activity.png`;
        screenshots.push(recentActivityScreenshot);
        await activityPanel.screenshot({ path: path.join(captureRoot, recentActivityScreenshot) });
        if (viewport.width < 600 && cardCount === 2) {
          const panelVisibleScreenshot = `viewer-home-${viewport.name}-cards-${cardCount}-panel-visible.png`;
          screenshots.push(panelVisibleScreenshot);
          await cardPanel.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(captureRoot, panelVisibleScreenshot) });
          const drawVisibleScreenshot = `viewer-home-${viewport.name}-draw-${cardCount}-panel-visible.png`;
          screenshots.push(drawVisibleScreenshot);
          await drawPanel.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(captureRoot, drawVisibleScreenshot) });
        }
      }
      const evidence = {
        viewport,
        availableScratchCards: cardCount,
        expectedSources,
        fixtureDraw: { title: openRaffle.titre, longPrizeName, shortPrizeName },
        measured,
        safety,
        screenshots,
      };
      await writeFile(path.join(captureRoot, `viewer-home-${safeName}.json`), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
      await testInfo.attach('viewer-home-layout-metrics', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' });

      expect(safety.externalRequests, 'No external network requests').toEqual([]);
      expect(safety.blockedMutations, 'No mutation request was attempted').toEqual([]);
      expect(safety.unexpectedApiRequests, 'All dashboard API reads are explicitly mocked').toEqual([]);
    });
  }
}
