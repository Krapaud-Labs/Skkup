import { chromium, expect, test } from '@playwright/test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const representativeRoutes = ['/', '/tirages', '/reglement'];
const chromeEvidence: {
  initialWindow?: {
    screen: { width: number; height: number; availWidth: number; availHeight: number };
    outer: { width: number; height: number };
    inner: { width: number; height: number };
    devicePixelRatio: number;
  };
  bookmarkBarPolicy?: { name: string; value: boolean; excerpt: string };
  routes: Array<Record<string, unknown>>;
  breakpoints: Array<Record<string, unknown>>;
} = { routes: [], breakpoints: [] };

test('Google Chrome exposes the real desktop screen and managed bookmarks bar', async ({ page, context }) => {
  const initialWindow = await page.evaluate(() => ({
    screen: { width: screen.width, height: screen.height, availWidth: screen.availWidth, availHeight: screen.availHeight },
    outer: { width: window.outerWidth, height: window.outerHeight },
    inner: { width: window.innerWidth, height: window.innerHeight },
    devicePixelRatio: window.devicePixelRatio,
  }));
  chromeEvidence.initialWindow = initialWindow;
  console.log('Chrome desktop geometry:', JSON.stringify(initialWindow));

  if (process.env.CI) {
    expect(initialWindow.screen.width).toBe(1920);
    expect(initialWindow.screen.height).toBe(1200);
    expect(initialWindow.outer.width).toBe(1920);
    expect(initialWindow.outer.height).toBe(1080);
  } else {
    expect(initialWindow.screen.width).toBeGreaterThanOrEqual(1440);
    expect(initialWindow.screen.height).toBeGreaterThanOrEqual(900);
    expect(initialWindow.outer.width).toBeLessThanOrEqual(initialWindow.screen.width);
    expect(initialWindow.outer.height).toBeLessThanOrEqual(initialWindow.screen.availHeight);
  }
  expect(initialWindow.inner.width).toBeGreaterThan(0);
  expect(initialWindow.inner.height).toBeGreaterThan(0);
  // Xvfb has no desktop window manager, so Chrome's client and outer widths
  // can match. The managed bookmarks bar consumes vertical space instead.
  expect(initialWindow.inner.height).toBeLessThan(initialWindow.outer.height);

  const policyPage = await context.newPage();
  await policyPage.goto('chrome://policy');
  const readPolicyText = () => policyPage.evaluate(() => {
    function collectText(root: ParentNode): string {
      return [...root.childNodes].map((node) => {
        const shadowText = node instanceof Element && node.shadowRoot
          ? collectText(node.shadowRoot)
          : '';
        const childText = node instanceof Element ? collectText(node) : '';
        return `${node.nodeType === Node.TEXT_NODE ? node.textContent ?? '' : ''} ${shadowText} ${childText}`;
      }).join(' ');
    }
    return collectText(document.body).replace(/\s+/g, ' ').trim();
  });
  await expect.poll(readPolicyText).toContain('BookmarkBarEnabled');
  const policyText = await readPolicyText();
  const policyIndex = policyText.indexOf('BookmarkBarEnabled');
  const policyExcerpt = policyText.slice(policyIndex, policyIndex + 1200);
  const policyMatch = policyExcerpt.match(/^BookmarkBarEnabled\s+true\b/i);
  chromeEvidence.bookmarkBarPolicy = {
    name: 'BookmarkBarEnabled',
    value: Boolean(policyMatch),
    excerpt: policyExcerpt,
  };
  console.log('Chrome BookmarkBarEnabled policy evidence:', policyExcerpt);
  if (process.env.CI) expect(policyMatch, 'CI must explicitly enable the managed Chrome bookmarks bar').not.toBeNull();
  await policyPage.close();

  for (const route of representativeRoutes) {
    const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
    expect(response, `${route} returned no document`).not.toBeNull();
    expect(response?.status(), `${route} HTTP status`).toBeLessThan(400);
    await expect(page.locator('main').first(), `${route} did not render its main content`).toBeVisible();
    const routeGeometry = await page.evaluate(() => ({
      route: location.pathname,
      screen: { width: screen.width, height: screen.height },
      outer: { width: window.outerWidth, height: window.outerHeight },
      inner: { width: window.innerWidth, height: window.innerHeight },
      documentWidth: document.documentElement.scrollWidth,
    }));
    chromeEvidence.routes.push(routeGeometry);
    console.log(`Chrome route geometry ${route}:`, JSON.stringify(routeGeometry));
    expect(routeGeometry.inner.width).toBe(initialWindow.inner.width);
    expect(routeGeometry.inner.height).toBe(initialWindow.inner.height);
    expect(routeGeometry.documentWidth).toBeLessThanOrEqual(routeGeometry.inner.width);
  }
});

test('Chrome real window crosses the public breakpoint at 900px', async ({ page, context }, testInfo) => {
  const session = await context.newCDPSession(page);
  const { windowId } = await session.send('Browser.getWindowForTarget');
  await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
  const availableWindowWidth = await page.evaluate(() => screen.width);
  await expect.poll(() => page.evaluate(() => window.outerWidth)).toBeLessThanOrEqual(availableWindowWidth);
  const original = await page.evaluate(() => ({
    outerWidth: window.outerWidth,
    outerHeight: window.outerHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }));
  const chromeWidth = original.outerWidth - original.innerWidth;

  async function setRealViewportWidth(width: number) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const current = await page.evaluate(() => ({ outerWidth: window.outerWidth, innerWidth: window.innerWidth }));
      const delta = width - current.innerWidth;
      if (delta === 0) break;
      await session.send('Browser.setWindowBounds', {
        windowId,
        bounds: { width: current.outerWidth + delta, height: original.outerHeight },
      });
      await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
    }
    expect(await page.evaluate(() => window.innerWidth)).toBe(width);
  }

  for (const width of [899, 900, 901]) {
    await setRealViewportWidth(width);
    const geometry = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      outerWidth: window.outerWidth,
      screenWidth: screen.width,
      narrowBreakpoint: window.matchMedia('(max-width: 900px)').matches,
    }));
    chromeEvidence.breakpoints.push(geometry);
    console.log(`Chrome actual breakpoint probe ${width}px:`, JSON.stringify(geometry));
    expect(geometry.innerWidth).toBe(width);
    expect(geometry.outerWidth - geometry.innerWidth).toBe(chromeWidth);
    expect(geometry.narrowBreakpoint).toBe(width <= 900);
    await page.goto('/tirages', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
  }

  await setRealViewportWidth(original.innerWidth);
  await session.detach();

  const evidencePath = testInfo.outputPath('chrome-responsive-evidence.json');
  const evidence = {
    generatedAt: new Date().toISOString(),
    browser: 'Google Chrome stable, headed, real window',
    initialWindow: chromeEvidence.initialWindow,
    bookmarkBarPolicy: chromeEvidence.bookmarkBarPolicy,
    representativeRoutes: chromeEvidence.routes,
    breakpoints: chromeEvidence.breakpoints,
    screenshot: null,
    screenshotNote: 'No Chrome UI screenshot is produced by this suite.',
  };
  await testInfo.attach('chrome-responsive-evidence', {
    body: JSON.stringify(evidence, null, 2),
    contentType: 'application/json',
  });
  // Keep a standalone JSON file inside outputDir so the CI artifact upload
  // contains evidence even when the tests pass and Playwright creates no trace.
  const { writeFile } = await import('node:fs/promises');
  await writeFile(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
});

test('Chrome keeps dashboard pages fixed at real short content viewports with the bookmarks bar', async ({}, testInfo) => {
  const profileDirectory = await mkdtemp(join(tmpdir(), 'skkup-chrome-responsive-'));
  await mkdir(join(profileDirectory, 'Default'), { recursive: true });
  const preferencePath = join(profileDirectory, 'Default', 'Preferences');
  await writeFile(preferencePath, JSON.stringify({ bookmark_bar: { show_on_all_tabs: true } }), 'utf8');
  const context = await chromium.launchPersistentContext(profileDirectory, {
    channel: 'chrome',
    headless: false,
    viewport: null,
    baseURL: process.env.QA_BASE_URL ?? `http://127.0.0.1:${process.env.QA_PORT ?? '3100'}`,
    // Start below the physical desktop height so macOS/Linux does not
    // auto-maximize the window before the real short-height probes resize it.
    args: ['--window-size=1920,900'],
  });
  const page = context.pages()[0] ?? await context.newPage();
  try {
  const viewer = {
    id: 'qa-chrome-height-viewer', email: 'qa-chrome-height@example.test', pseudo: 'qa-chrome-height',
    soldePoints: 120, streakActuel: 2, streakMax: 5, derniereVisiteAt: new Date().toISOString(),
    dernierCheckinAt: new Date().toISOString(),
    createdAt: '2026-10-01T10:00:00.000Z', role: 'VIEWER',
  };
  const admin = { ...viewer, id: 'qa-chrome-height-admin', email: 'qa-chrome-admin@example.test', role: 'ADMIN' };
  const adminUser = {
    id: 'qa-chrome-height-user', pseudo: 'qa-chrome-height-user', email: 'qa-user@example.test',
    role: 'VIEWER', actif: true, soldePoints: 1280, streakActuel: 7,
    createdAt: '2026-10-01T10:00:00.000Z',
    _count: { raffleTickets: 14, scratchCards: 9, watchSessions: 32 },
  };
  let activeProfile = viewer;
  const adminSummary = {
    counts: { users: 2, activeUsers: 1, openRaffles: 0, totalRaffles: 0, availableLots: 0, totalLots: 0, activeAnnouncements: 0, totalAnnouncements: 0, openFraudFlags: 0, totalFraudFlags: 0 },
    recentActivity: [], raffles: [], lots: [], announcements: [], fraudFlags: [],
  };
  const viewerSummary = {
    profil: { id: viewer.id, pseudo: viewer.pseudo, soldePoints: 120, streakActuel: 2, streakMax: 5, derniereVisiteAt: viewer.derniereVisiteAt, dernierCheckinAt: viewer.dernierCheckinAt },
    visionnage: { secondesValidees: 0, sessions: 0 }, activite: { ticketsTirage: 0, cartesAGratterDisponibles: 0 }, transactionsRecentes: [],
  };
  let blockedWrites = 0;
  const failedImageResponses: Array<{ url: string; status: number }> = [];
  const imageResponses: Array<{ url: string; status: number }> = [];
  const stylesheetResponses: Array<{ url: string; status: number }> = [];
  const imageRequests: Array<{ url: string; type: string }> = [];
  const unreadCountRequests: Array<{ url: string; method: string }> = [];
  const unreadCountResponses: Array<{ url: string; status: number }> = [];
  const announcementRequests: Array<{ url: string; method: string }> = [];
  const announcementResponses: Array<{ url: string; status: number }> = [];
  const unexpectedHttpErrors: Array<{ url: string; status: number }> = [];
  const consoleErrors: Array<{ text: string; url: string }> = [];
  const expectedConsoleNoise: Array<{ text: string; url: string }> = [];
  const pageErrors: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'image') imageRequests.push({ url: request.url(), type: request.resourceType() });
    if (request.url().includes('/viewer/announcements/unread-count')) unreadCountRequests.push({ url: request.url(), method: request.method() });
    if (new URL(request.url()).pathname.endsWith('/viewer/announcements')) announcementRequests.push({ url: request.url(), method: request.method() });
  });
  page.on('response', (response) => {
    if (response.status() >= 400) unexpectedHttpErrors.push({ url: response.url(), status: response.status() });
    if (response.url().includes('/viewer/announcements/unread-count')) unreadCountResponses.push({ url: response.url(), status: response.status() });
    if (new URL(response.url()).pathname.endsWith('/viewer/announcements')) announcementResponses.push({ url: response.url(), status: response.status() });
    if (response.request().resourceType() === 'image') imageResponses.push({ url: response.url(), status: response.status() });
    if (response.request().resourceType() === 'stylesheet') stylesheetResponses.push({ url: response.url(), status: response.status() });
  });
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const entry = { text: message.text(), url: message.location().url };
    if ((entry.text.includes('ERR_BLOCKED_BY_CLIENT') || entry.text.includes('ERR_FAILED')) && entry.url.includes('socket.io')) expectedConsoleNoise.push(entry);
    else consoleErrors.push(entry);
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('response', (response) => {
    if (response.request().resourceType() === 'image' && response.status() >= 400) {
      failedImageResponses.push({ url: response.url(), status: response.status() });
    }
  });
  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'image') failedImageResponses.push({ url: request.url(), status: -1 });
  });
  await page.route('**/auth/session', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ authentifie: true, profil: activeProfile }) });
  });
  await page.route('**/me', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(activeProfile) });
  });
  await page.route('**/me/dashboard/summary', async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(viewerSummary) }));
  await page.route('**/me/raffle-tickets**', async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tickets: [], page: 1, limit: 10, total: 0, totalPages: 0 }) }));
  await page.route('**/me/scratch-cards', async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.route('**/admin/dashboard/summary', async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(adminSummary) }));
  await page.route((url) => new URL(url).pathname === '/raffles', async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.route((url) => new URL(url).pathname.endsWith('/admin/users/summary'), async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ total: 1, actifs: 1, desactives: 0, nouveaux7Jours: 0 }) }));
  await page.route((url) => new URL(url).pathname.endsWith('/admin/users'), async (route) =>
    route.request().resourceType() === 'document'
      ? route.continue()
      : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([adminUser]) }));
  await page.route('**/extension/pairings', async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ appareils: [] }) }));
  await page.route('**/viewer/announcements/unread-count**', async (route) =>
    // The viewer contract requires a lowercase 64-character SHA-256 fingerprint.
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: '0'.repeat(64) }) }));
  await page.route((url) => new URL(url).pathname.endsWith('/viewer/announcements'), async (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], nextCursor: null }) }));
  await page.route('**/socket.io/**', (route) => route.abort());
  await page.route('**/me/daily-checkin', async (route) => {
    blockedWrites += 1;
    await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: 'QA write blocked' }) });
  });

  const session = await context.newCDPSession(page);
  const { windowId } = await session.send('Browser.getWindowForTarget');
  const original = await page.evaluate(() => ({ outerWidth: window.outerWidth, outerHeight: window.outerHeight, innerWidth: window.innerWidth, innerHeight: window.innerHeight, availableScreenHeight: screen.availHeight }));
  const chromeUiHeight = original.outerHeight - original.innerHeight;
  const maxRealContentHeight = original.availableScreenHeight - chromeUiHeight;
  if (process.env.CI) {
    expect(maxRealContentHeight, 'The CI Chrome window must allow the exact 963px and 953px page viewports').toBeGreaterThanOrEqual(963);
  }
  const targetContentHeights = process.env.CI || maxRealContentHeight >= 963
    ? [963, 953]
    : [Math.floor(maxRealContentHeight), Math.floor(maxRealContentHeight) - 10];
  const targetContentWidth = process.env.CI
    ? 1920
    : Math.min(1920, Math.floor(await page.evaluate(() => screen.availWidth)));
  expect(targetContentHeights[1], 'The physical Chrome screen must allow a useful short content viewport').toBeGreaterThanOrEqual(700);
  expect(targetContentWidth, 'The physical Chrome screen must allow a useful desktop content viewport').toBeGreaterThanOrEqual(1440);
  const probes: Array<Record<string, unknown>> = [];

  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  const chromeAfterBookmarkToggle = await page.evaluate(() => ({ outerHeight: window.outerHeight, innerHeight: window.innerHeight }));
  const chromePreferences = JSON.parse(await (await import('node:fs/promises')).readFile(preferencePath, 'utf8')) as { bookmark_bar?: { show_on_all_tabs?: boolean } };
  const bookmarkBarEvidence = {
    method: 'Ephemeral Playwright Chrome profile preconfigured before launch with bookmark_bar.show_on_all_tabs=true',
    preferenceLoaded: chromePreferences.bookmark_bar?.show_on_all_tabs === true,
    after: chromeAfterBookmarkToggle,
    browserChromeHeight: chromeAfterBookmarkToggle.outerHeight - chromeAfterBookmarkToggle.innerHeight,
    visible: chromeAfterBookmarkToggle.outerHeight - chromeAfterBookmarkToggle.innerHeight >= 105,
    fullscreen: false,
  };
  expect(bookmarkBarEvidence.preferenceLoaded, 'The isolated Chrome profile must load bookmark_bar.show_on_all_tabs=true').toBe(true);
  expect(bookmarkBarEvidence.browserChromeHeight, 'Visible Chrome bookmark bar must reduce the real content viewport by at least 105px').toBeGreaterThanOrEqual(105);
  expect(bookmarkBarEvidence.after.outerHeight).toBe(original.outerHeight);
  console.log('Chrome headed bookmark bar evidence:', JSON.stringify(bookmarkBarEvidence));

  async function sampleImageReadiness(image: import('@playwright/test').Locator, expectedOuterHeight: number, deadlineAt = Date.now() + 15_000) {
    const targets = [0, 1_000, 3_000, 5_000, 10_000, 15_000];
    const started = Date.now();
    const samples: Array<Record<string, unknown>> = [];
    for (const target of targets) {
      const delay = Math.min(target - (Date.now() - started), deadlineAt - Date.now());
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      const state = await image.evaluate((element) => {
        const imageElement = element as HTMLImageElement;
        const rect = imageElement.getBoundingClientRect();
        return { outerHeight: window.outerHeight, innerHeight: window.innerHeight, src: imageElement.src, currentSrc: imageElement.currentSrc, loading: imageElement.loading, complete: imageElement.complete, naturalWidth: imageElement.naturalWidth, naturalHeight: imageElement.naturalHeight, rect: { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height } };
      });
      samples.push({ targetMs: target, elapsedMs: Date.now() - started, ...state });
      if (state.outerHeight !== expectedOuterHeight) break;
      if (state.complete && state.naturalWidth > 0) break;
      if (Date.now() >= deadlineAt) break;
    }
    return samples;
  }

  async function setRealContentViewport(width: number, height: number) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const current = await page.evaluate(() => ({
        outerWidth: window.outerWidth,
        outerHeight: window.outerHeight,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
      }));
      const widthDelta = width - current.innerWidth;
      const heightDelta = height - current.innerHeight;
      if (widthDelta === 0 && heightDelta === 0) break;
      await session.send('Browser.setWindowBounds', {
        windowId,
        bounds: {
          width: current.outerWidth + widthDelta,
          height: current.outerHeight + heightDelta,
        },
      });
    }
    await expect.poll(() => page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }))).toEqual({ width, height });
  }

  try {
    for (const targetViewport of targetContentHeights.map((height) => ({ width: targetContentWidth, height }))) {
      await setRealContentViewport(targetViewport.width, targetViewport.height);
      const actualHeight = await page.evaluate(() => ({ outerHeight: window.outerHeight, innerWidth: window.innerWidth, innerHeight: window.innerHeight }));
      expect(actualHeight.innerWidth).toBe(targetViewport.width);
      expect(actualHeight.innerHeight).toBe(targetViewport.height);
      expect(actualHeight.outerHeight - actualHeight.innerHeight).toBeGreaterThanOrEqual(105);

      for (const route of ['/dashboard', '/admin', '/dashboard/extension']) {
        await setRealContentViewport(targetViewport.width, targetViewport.height);
        activeProfile = route === '/admin' ? admin : viewer;
        const routeRequestStart = {
          announcementResponses: announcementResponses.length,
          unreadCountResponses: unreadCountResponses.length,
          unexpectedHttpErrors: unexpectedHttpErrors.length,
        };
        const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
        expect(response?.status(), `${route} HTTP status at ${actualHeight.innerHeight}px`).toBeLessThan(400);
        const main = page.locator('main').first();
        await expect(main, `${route} main content at ${actualHeight.innerHeight}px`).toBeVisible();
        const primary = route === '/dashboard'
          ? page.locator('.skuup-viewer-v3-overview-shell')
          : route === '/admin'
            ? page.locator('.skuup-admin-main-cockpit')
            : page.locator('.skuup-extension-page');
        await expect(primary, `${route} primary content`).toBeVisible();
        let extensionShortViewportLayout: Record<string, unknown> | null = null;
        if (route === '/dashboard/extension') {
          extensionShortViewportLayout = await page.evaluate(() => {
            const pageRoot = document.querySelector<HTMLElement>('.skuup-extension-page');
            const grid = pageRoot?.querySelector<HTMLElement>('.skuup-extension-reference-grid');
            if (!pageRoot || !grid) return null;
            const box = (element: Element) => {
              const rect = element.getBoundingClientRect();
              return { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height };
            };
            const within = (outer: ReturnType<typeof box>, inner: ReturnType<typeof box>) =>
              inner.top >= outer.top - 1 && inner.left >= outer.left - 1 && inner.bottom <= outer.bottom + 1 && inner.right <= outer.right + 1;
            const pageBox = box(pageRoot);
            const gridBox = box(grid);
            const cards = Array.from(grid.querySelectorAll<HTMLElement>(':scope > .skuup-extension-reference-card'));
            const cardMeasurements = cards.map((card) => {
              const cardBox = box(card);
              const title = card.querySelector<HTMLElement>(':scope > h2');
              const description = card.querySelector<HTMLElement>(':scope > p');
              const artwork = card.querySelector<HTMLElement>('.skuup-extension-browser-art, .skuup-extension-install-art');
              const artworkImage = artwork?.querySelector('img');
              const installAction = card.querySelector<HTMLElement>('.skuup-extension-install-button');
              const pairingAction = card.querySelector<HTMLElement>('[data-testid="extension-pairing-panel"] .skuup-button');
              const steps = card.querySelector<HTMLElement>('[data-testid="extension-step-row"]');
              const stepCards = steps ? Array.from(steps.children) : [];
              const visibleContent = [title, description, installAction, pairingAction, steps, ...stepCards].filter((element): element is HTMLElement => Boolean(element));
              return {
                className: card.className,
                bounds: cardBox,
                cardWithinGrid: within(gridBox, cardBox),
                contentWithinCard: visibleContent.every((element) => within(cardBox, box(element))),
                artworkWithinCard: !artwork || within(cardBox, box(artwork)),
                artworkImageWithinArt: !artworkImage || within(box(artwork!), box(artworkImage)),
                stepCardsWithinStepRow: stepCards.every((element) => within(box(steps!), box(element))),
              };
            });
            return {
              page: pageBox,
              grid: gridBox,
              viewport: { width: window.innerWidth, height: window.innerHeight, scrollY: window.scrollY, documentHeight: document.documentElement.scrollHeight },
              computedGridRows: getComputedStyle(pageRoot).gridTemplateRows,
              gridUsesSingleAvailableTrack: getComputedStyle(pageRoot).gridTemplateRows.trim().split(/\s+/).length === 1,
              gridFillsPageHeight: gridBox.bottom >= pageBox.bottom - 48,
              cards: cardMeasurements,
            };
          });
          expect(extensionShortViewportLayout, 'Extension must render its page grid in the short Chrome viewport').not.toBeNull();
          expect((extensionShortViewportLayout!.cards as Array<Record<string, unknown>>), 'Extension must keep all four panels in the available page grid').toHaveLength(4);
          expect(extensionShortViewportLayout!.gridUsesSingleAvailableTrack, `Extension page must use one full-height content track: ${JSON.stringify(extensionShortViewportLayout)}`).toBe(true);
          expect(extensionShortViewportLayout!.gridFillsPageHeight, `Extension panels must use the available page height: ${JSON.stringify(extensionShortViewportLayout)}`).toBe(true);
          for (const card of extensionShortViewportLayout!.cards as Array<Record<string, unknown>>) {
            expect(card.cardWithinGrid, `Extension card must stay inside the page grid: ${JSON.stringify(card)}`).toBe(true);
            expect(card.contentWithinCard, `Extension card text and actions must stay inside the card: ${JSON.stringify(card)}`).toBe(true);
            expect(card.artworkWithinCard, `Extension artwork must stay inside its card: ${JSON.stringify(card)}`).toBe(true);
            expect(card.artworkImageWithinArt, `Extension illustration must fit its artwork region: ${JSON.stringify(card)}`).toBe(true);
            expect(card.stepCardsWithinStepRow, `Extension steps must stay inside their own row: ${JSON.stringify(card)}`).toBe(true);
          }
        }
        await expect.poll(() => announcementResponses.length, { message: `${route} announcement fixture response` }).toBeGreaterThan(routeRequestStart.announcementResponses);
        await expect.poll(() => unreadCountResponses.length, { message: `${route} unread-count fixture response` }).toBeGreaterThan(routeRequestStart.unreadCountResponses);
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        const earlyErrorToasts = await page.locator('.skuup-viewer-notification-toast.is-error').allTextContents();
        expect(earlyErrorToasts, `${route} fixture responses must not produce an error toast`).toEqual([]);
        const images = page.locator('main img:visible');
        const imageCount = await images.count();
        expect(imageCount, `${route} should render visual assets to inspect`).toBeGreaterThan(0);
        const firstViewportImages: number[] = [];
        const deferredInitialImages: number[] = [];
        const unloadedInitialImages: Array<Record<string, unknown>> = [];
        const initialImageReadinessDeadline = Date.now() + 15_000;
        const initialImageReadiness: Array<{ index: number; timeline: Array<Record<string, unknown>> }> = [];
        for (let index = 0; index < imageCount; index += 1) {
          const image = images.nth(index);
          const inInitialViewport = await image.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
          });
          if (!inInitialViewport) continue;
          firstViewportImages.push(index);
          const loading = await image.getAttribute('loading');
          if (loading === 'lazy') {
            deferredInitialImages.push(index);
            continue;
          }
          initialImageReadiness.push({ index, timeline: [] });
        }
        await Promise.all(initialImageReadiness.map(async (probe) => {
          const timeline = await sampleImageReadiness(images.nth(probe.index), actualHeight.outerHeight, initialImageReadinessDeadline);
          probe.timeline = timeline;
          const finalState = timeline.at(-1)!;
          expect(finalState.outerHeight, `${route} Chrome outer height changed during image load`).toBe(actualHeight.outerHeight);
          if (!finalState.complete || Number(finalState.naturalWidth) <= 0) {
            const imageDetails = await images.nth(probe.index).evaluate((element) => ({
              alt: element.getAttribute('alt'),
              sizes: element.getAttribute('sizes'),
              widthAttribute: element.getAttribute('width'),
              heightAttribute: element.getAttribute('height'),
              className: element.className,
            }));
            unloadedInitialImages.push({ index: probe.index, imageDetails, timeline });
          }
        }));
        const screenshotRoute = route.slice(1).replaceAll('/', '-');
        await page.screenshot({
          path: testInfo.outputPath(`dashboard-height-${screenshotRoute}-viewport-${targetViewport.height}-initial.png`),
          animations: 'disabled',
        });
        expect(unloadedInitialImages, `${route} eager initial image load state; requests=${JSON.stringify(imageRequests)} responses=${JSON.stringify(imageResponses)} failed=${JSON.stringify(failedImageResponses)} announcements=${JSON.stringify({ announcementRequests, announcementResponses })} unread=${JSON.stringify({ unreadCountRequests, unreadCountResponses })} console=${JSON.stringify({ consoleErrors, pageErrors })}`).toEqual([]);

        const imageMetrics: Array<Record<string, unknown>> = [];
        const excludedDecorations: Array<Record<string, unknown>> = [];
        const contentImageMetrics: Array<Record<string, unknown>> = [];
        const pageImageReadinessDeadline = Date.now() + 15_000;
        for (let index = 0; index < imageCount; index += 1) {
          const image = images.nth(index);
          await image.scrollIntoViewIfNeeded();
          const timeline = await sampleImageReadiness(image, actualHeight.outerHeight, pageImageReadinessDeadline);
          const finalState = timeline.at(-1)!;
          expect(finalState.outerHeight, `${route} Chrome outer height changed during image load`).toBe(actualHeight.outerHeight);
          expect(finalState.complete && Number(finalState.naturalWidth) > 0, `${route} image ${index} load timeline=${JSON.stringify(timeline)}; requests=${JSON.stringify(imageRequests)} responses=${JSON.stringify(imageResponses)} failed=${JSON.stringify(failedImageResponses)}`).toBe(true);
          const loadedAfterMs = Number(finalState.elapsedMs);
          const metrics = await image.evaluate((element) => {
            const imageElement = element as HTMLImageElement;
            const rect = imageElement.getBoundingClientRect();
            const style = getComputedStyle(imageElement);
            let positionedAncestor: HTMLElement | null = imageElement.parentElement;
            while (positionedAncestor && positionedAncestor !== document.documentElement && getComputedStyle(positionedAncestor).position === 'static') {
              positionedAncestor = positionedAncestor.parentElement;
            }
            const clippingAncestors = [];
            const clip = { top: 0, right: window.innerWidth, bottom: window.innerHeight, left: 0 };
            let ancestor = imageElement.parentElement;
            while (ancestor && ancestor !== document.documentElement) {
              const ancestorRect = ancestor.getBoundingClientRect();
              const ancestorStyle = getComputedStyle(ancestor);
              const clipsX = ['hidden', 'clip', 'auto', 'scroll'].includes(ancestorStyle.overflowX);
              const clipsY = ['hidden', 'clip', 'auto', 'scroll'].includes(ancestorStyle.overflowY);
              if (clipsX || clipsY) {
                clippingAncestors.push({
                  className: ancestor.className.toString().slice(0, 100),
                  overflowX: ancestorStyle.overflowX,
                  overflowY: ancestorStyle.overflowY,
                  clipsX,
                  clipsY,
                  rect: { top: ancestorRect.top, right: ancestorRect.right, bottom: ancestorRect.bottom, left: ancestorRect.left, width: ancestorRect.width, height: ancestorRect.height },
                });
                const paddingLeft = ancestorRect.left + ancestor.clientLeft;
                const paddingTop = ancestorRect.top + ancestor.clientTop;
                if (clipsX) {
                  clip.left = Math.max(clip.left, paddingLeft);
                  clip.right = Math.min(clip.right, paddingLeft + ancestor.clientWidth);
                }
                if (clipsY) {
                  clip.top = Math.max(clip.top, paddingTop);
                  clip.bottom = Math.min(clip.bottom, paddingTop + ancestor.clientHeight);
                }
              }
              ancestor = ancestor.parentElement;
            }
            const intrinsicAspectRatio = imageElement.naturalHeight > 0 ? imageElement.naturalWidth / imageElement.naturalHeight : null;
            let paintedContentWidth = rect.width;
            let paintedContentHeight = rect.height;
            if (intrinsicAspectRatio !== null && style.objectFit !== 'fill' && imageElement.naturalWidth > 0 && imageElement.naturalHeight > 0) {
              const containScale = Math.min(rect.width / imageElement.naturalWidth, rect.height / imageElement.naturalHeight);
              const scale = style.objectFit === 'cover'
                ? Math.max(rect.width / imageElement.naturalWidth, rect.height / imageElement.naturalHeight)
                : style.objectFit === 'none'
                  ? 1
                  : style.objectFit === 'scale-down'
                    ? Math.min(1, containScale)
                    : containScale;
              paintedContentWidth = imageElement.naturalWidth * scale;
              paintedContentHeight = imageElement.naturalHeight * scale;
            }
            const renderedAspectRatio = paintedContentHeight > 0 ? paintedContentWidth / paintedContentHeight : null;
            return {
              alt: imageElement.alt,
              className: imageElement.className,
              ariaHidden: imageElement.getAttribute('aria-hidden') === 'true',
              position: style.position,
              positionedAncestor: positionedAncestor ? { className: positionedAncestor.className.toString().slice(0, 100), position: getComputedStyle(positionedAncestor).position } : null,
              approvedDecoration: imageElement.classList.contains('skuup-stat-sparkle') && imageElement.getAttribute('aria-hidden') === 'true' && style.position === 'absolute',
              src: imageElement.src,
              currentSrc: imageElement.currentSrc,
              loading: imageElement.loading,
              complete: imageElement.complete,
              naturalWidth: imageElement.naturalWidth,
              naturalHeight: imageElement.naturalHeight,
              intrinsicAspectRatio,
              renderedAspectRatio,
              aspectRatioDifference: intrinsicAspectRatio !== null && renderedAspectRatio !== null ? Math.abs(intrinsicAspectRatio - renderedAspectRatio) : null,
              paintedContentRect: { width: paintedContentWidth, height: paintedContentHeight },
              width: rect.width,
              height: rect.height,
              objectFit: style.objectFit,
              rect: { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height },
              inViewport: rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth,
              clipRect: clip,
              fullyWithinClipRect: rect.top >= clip.top - 1 && rect.left >= clip.left - 1 && rect.bottom <= clip.bottom + 1 && rect.right <= clip.right + 1,
              overflowAncestors: clippingAncestors,
            };
          });
          imageMetrics.push({ ...metrics, loadedAfterMs });
          expect(metrics.inViewport, `${route} image ${index} must be reachable by scrolling`).toBe(true);
          if (metrics.approvedDecoration) {
            excludedDecorations.push({ index, selector: 'img.skuup-stat-sparkle[aria-hidden="true"]', reason: 'aria-hidden and absolutely positioned decorative sparkle', rect: metrics.rect, clipRect: metrics.clipRect, overflowAncestors: metrics.overflowAncestors, positionedAncestor: metrics.positionedAncestor });
          } else {
            contentImageMetrics.push(metrics);
            expect(metrics.fullyWithinClipRect, `${route} content image ${index} is clipped by viewport/overflow ancestor: ${JSON.stringify(metrics)}`).toBe(true);
          }
          expect(Number(metrics.aspectRatioDifference), `${route} image ${index} intrinsic ratio must be preserved regardless of object-fit: ${JSON.stringify(metrics)}`).toBeLessThan(0.03);
        }
        expect(contentImageMetrics.length, `${route} must include positive strict content-image coverage`).toBeGreaterThan(0);

        const keyContent = route === '/dashboard/extension'
          ? page.getByTestId('extension-install-link')
          : route === '/dashboard'
            ? page.locator('.skuup-viewer-v3-history-grid h2').first()
            : page.locator('.skuup-admin-dashboard-grid .skuup-admin-panel-heading h2').first();
        await keyContent.scrollIntoViewIfNeeded();
        await expect(keyContent, `${route} key content at reduced height`).toBeInViewport();
        const keyContentMeasurement = await keyContent.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          const clip = { top: 0, right: window.innerWidth, bottom: window.innerHeight, left: 0 };
          const overflowAncestors = [];
          let ancestor = element.parentElement;
          while (ancestor && ancestor !== document.documentElement) {
            const ancestorRect = ancestor.getBoundingClientRect();
            const style = getComputedStyle(ancestor);
            const clipsX = ['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowX);
            const clipsY = ['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowY);
            if (clipsX || clipsY) {
              overflowAncestors.push({ className: ancestor.className.toString().slice(0, 100), overflowX: style.overflowX, overflowY: style.overflowY, clipsX, clipsY, rect: { top: ancestorRect.top, right: ancestorRect.right, bottom: ancestorRect.bottom, left: ancestorRect.left } });
              const paddingLeft = ancestorRect.left + ancestor.clientLeft;
              const paddingTop = ancestorRect.top + ancestor.clientTop;
              if (clipsX) { clip.left = Math.max(clip.left, paddingLeft); clip.right = Math.min(clip.right, paddingLeft + ancestor.clientWidth); }
              if (clipsY) { clip.top = Math.max(clip.top, paddingTop); clip.bottom = Math.min(clip.bottom, paddingTop + ancestor.clientHeight); }
            }
            ancestor = ancestor.parentElement;
          }
          return {
            text: element.textContent?.trim() ?? '',
            rect: { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height },
            viewport: { width: window.innerWidth, height: window.innerHeight, scrollX: window.scrollX, scrollY: window.scrollY },
            clipRect: clip,
            fullyWithinClipRect: rect.top >= clip.top - 1 && rect.left >= clip.left - 1 && rect.bottom <= clip.bottom + 1 && rect.right <= clip.right + 1,
            overflowAncestors,
          };
        });
        expect(keyContentMeasurement.fullyWithinClipRect, `${route} key content is clipped after scrolling: ${JSON.stringify(keyContentMeasurement)}`).toBe(true);

        const panelTargets = route === '/dashboard'
          ? [page.locator('#dashboard-cards-title'), page.locator('#dashboard-history-title')]
          : route === '/admin'
            ? [page.locator('#operations-title'), page.locator('.skuup-admin-bottom-grid .skuup-admin-panel-heading h2').first()]
            : [page.locator('.skuup-extension-install-art img'), page.getByTestId('extension-install-link')];
        const panelReachability: Array<Record<string, unknown>> = [];
        for (const target of panelTargets) {
          await expect(target, `${route} panel content target exists`).toBeVisible();
          await target.scrollIntoViewIfNeeded();
          const measurement = await target.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            const overflowAncestors = [];
            let ancestor = element.parentElement;
            while (ancestor && ancestor !== document.documentElement) {
              const style = getComputedStyle(ancestor);
              const ancestorRect = ancestor.getBoundingClientRect();
              if (['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowX) || ['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowY)) {
                overflowAncestors.push({ className: ancestor.className.toString().slice(0, 100), overflowX: style.overflowX, overflowY: style.overflowY, scrollTop: (ancestor as HTMLElement).scrollTop, scrollHeight: (ancestor as HTMLElement).scrollHeight, clientHeight: (ancestor as HTMLElement).clientHeight, rect: { top: ancestorRect.top, right: ancestorRect.right, bottom: ancestorRect.bottom, left: ancestorRect.left } });
              }
              ancestor = ancestor.parentElement;
            }
            return { text: element.textContent?.trim() ?? '', rect: { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height }, documentPosition: { top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY }, viewport: { height: window.innerHeight, scrollY: window.scrollY }, overflowAncestors, fullyWithinViewport: rect.top >= -1 && rect.bottom <= window.innerHeight + 1 };
          });
          await expect(target, `${route} lower panel target reachable inside its content region`).toBeInViewport();
          expect(measurement.fullyWithinViewport, `${route} panel target must fit in viewport after scrolling: ${JSON.stringify(measurement)}`).toBe(true);
          panelReachability.push(measurement);
        }
        expect(await page.evaluate(() => window.scrollY), `${route} internal panel navigation must not scroll the document`).toBe(0);

        let extensionArtwork: Record<string, unknown> | null = null;
        if (route === '/dashboard/extension') {
          const art = page.locator('.skuup-extension-install-art');
          const artImage = art.locator('img');
          await art.scrollIntoViewIfNeeded();
          await expect(artImage).toBeVisible();
          extensionArtwork = await art.evaluate((element) => {
            const artRect = element.getBoundingClientRect();
            const imageElement = element.querySelector('img');
            if (!imageElement) return { found: false };
            const imageRect = imageElement.getBoundingClientRect();
            const style = getComputedStyle(element);
            return {
              found: true,
              overflowX: style.overflowX,
              overflowY: style.overflowY,
              artRect: { top: artRect.top, right: artRect.right, bottom: artRect.bottom, left: artRect.left, width: artRect.width, height: artRect.height },
              imageRect: { top: imageRect.top, right: imageRect.right, bottom: imageRect.bottom, left: imageRect.left, width: imageRect.width, height: imageRect.height },
              imageFullyWithinArt: imageRect.top >= artRect.top - 1 && imageRect.left >= artRect.left - 1 && imageRect.bottom <= artRect.bottom + 1 && imageRect.right <= artRect.right + 1,
            };
          });
          expect(extensionArtwork.found, 'Extension install illustration must exist inside .skuup-extension-install-art').toBe(true);
          expect(extensionArtwork.imageFullyWithinArt, `Extension install illustration must not be clipped inside .skuup-extension-install-art: ${JSON.stringify(extensionArtwork)}`).toBe(true);
        }

        const shortViewportStyles = await page.evaluate((currentRoute) => {
          const matchesShortHeight = window.matchMedia('(min-width: 901px) and (max-height: 1000px)').matches;
          const activeRules: Array<{ href: string | null; selector: string; cssText: string }> = [];
          const stylesheets: Array<{ href: string | null; disabled: boolean; accessible: boolean }> = [];
          const marker = currentRoute === '/dashboard'
            ? '.skuup-viewer-dashboard-home'
            : currentRoute === '/dashboard/extension'
              ? '.skuup-extension-page'
              : '.skuup-admin-main-cockpit';
          const visit = (rules: CSSRuleList, href: string | null, active: boolean, insideHeightMedia: boolean) => {
            for (const rule of Array.from(rules)) {
              if (rule instanceof CSSStyleRule) {
                if (active && insideHeightMedia && rule.selectorText.includes(marker)) {
                  activeRules.push({ href, selector: rule.selectorText, cssText: rule.style.cssText });
                }
                const nestedStyleRules = (rule as CSSStyleRule & { cssRules?: CSSRuleList }).cssRules;
                if (nestedStyleRules?.length) visit(nestedStyleRules, href, active, insideHeightMedia);
                continue;
              }
              const nested = (rule as CSSGroupingRule).cssRules;
              if (nested?.length) {
                const condition = (rule as CSSMediaRule).conditionText;
                const isHeightMedia = typeof condition === 'string' && /max-height\s*:\s*1000px/.test(condition);
                visit(nested, href, active && (!isHeightMedia || (matchesShortHeight && window.matchMedia(condition).matches)), insideHeightMedia || isHeightMedia);
              }
            }
          };
          for (const sheet of Array.from(document.styleSheets)) {
            let accessible = false;
            try {
              visit(sheet.cssRules, sheet.href, true, false);
              accessible = true;
            } catch {
              accessible = false;
            }
            stylesheets.push({ href: sheet.href, disabled: sheet.disabled, accessible });
          }
          const root = document.querySelector<HTMLElement>('.skuup-dashboard-host');
          const content = document.querySelector<HTMLElement>('.skuup-premium-dashboard-content');
          const adminCockpit = document.querySelector<HTMLElement>('.skuup-admin-main-cockpit');
          const expectedRuleActive = currentRoute === '/admin'
            ? activeRules.some((rule) => /height\s*:\s*auto/i.test(rule.cssText) && /grid-template-rows\s*:\s*auto/i.test(rule.cssText))
            : activeRules.some((rule) => /grid-template-rows/i.test(rule.cssText) && /overflow\s*:\s*hidden/i.test(rule.cssText) && !/block-size\s*:\s*auto/i.test(rule.cssText));
          const computed = (element: HTMLElement | null) => element ? {
            className: element.className.toString().slice(0, 100),
            display: getComputedStyle(element).display,
            blockSize: getComputedStyle(element).blockSize,
            height: getComputedStyle(element).height,
            minBlockSize: getComputedStyle(element).minBlockSize,
            overflowX: getComputedStyle(element).overflowX,
            overflowY: getComputedStyle(element).overflowY,
            gridTemplateRows: getComputedStyle(element).gridTemplateRows,
          } : null;
          return {
            mediaMatches: matchesShortHeight,
            expectedRuleActive,
            stylesheets,
            activeRules,
            computed: { root: computed(root), content: computed(content), adminCockpit: computed(adminCockpit) },
          };
        }, route);
        expect(shortViewportStyles.mediaMatches, `${route} short-viewport CSS media query must match actual inner viewport`).toBe(true);
        expect(shortViewportStyles.activeRules.length, `${route} max-height: 1000px CSS rule must be present in active loaded stylesheets: ${JSON.stringify(shortViewportStyles)}`).toBeGreaterThan(0);
        expect(shortViewportStyles.expectedRuleActive, `${route} expected short-height declarations must be present in active loaded stylesheets: ${JSON.stringify(shortViewportStyles.activeRules)}`).toBe(true);
        expect(await page.evaluate(() => window.scrollY), `${route} must start at the top of a fixed document`).toBe(0);
        const overflowProbe = await page.evaluate((currentRoute) => {
          const selector = currentRoute === '/dashboard'
            ? '.skuup-viewer-v3-card-inventory-body'
            : currentRoute === '/admin'
              ? '.skuup-admin-home-list'
              : '[data-testid="extension-pairing-grid"]';
          const scroller = document.querySelector<HTMLElement>(selector);
          if (!scroller) return null;
          const style = getComputedStyle(scroller);
          if (!/(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`)) return null;
          if (style.position === 'static') scroller.style.position = 'relative';
          const sentinel = document.createElement('div');
          sentinel.dataset.testid = 'chrome-height-overflow-sentinel';
          sentinel.setAttribute('aria-hidden', 'true');
          sentinel.style.cssText = 'position:absolute; inset-block-start:2400px; inset-inline-start:0; inline-size:1px; block-size:1px; visibility:hidden; pointer-events:none;';
          scroller.append(sentinel);
          scroller.scrollTop = 0;
          const rect = scroller.getBoundingClientRect();
          return {
            selector,
            className: scroller.className.toString().slice(0, 100),
            overflowY: style.overflowY,
            scrollHeight: scroller.scrollHeight,
            clientHeight: scroller.clientHeight,
            wheelPoint: { x: Math.floor(rect.left + rect.width / 2), y: Math.floor(rect.top + Math.min(rect.height / 2, 200)) },
          };
        }, route);
        expect(overflowProbe, `${route} must expose its designated internal content scroller`).not.toBeNull();
        expect(overflowProbe!.scrollHeight, `${route} test sentinel must create real internal overflow`).toBeGreaterThan(overflowProbe!.clientHeight + 1);
        await page.evaluate((probe) => {
          window.scrollTo(0, 0);
          for (const element of Array.from(document.querySelectorAll<HTMLElement>('.skuup-premium-dashboard-content, main, main *'))) {
            const style = getComputedStyle(element);
            if (element !== document.querySelector(probe.selector) && /(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`)) element.scrollTop = 0;
          }
        }, overflowProbe!);
        const scrollStart = await page.evaluate((probe) => {
          const elements = Array.from(document.querySelectorAll<HTMLElement>('.skuup-premium-dashboard-content, main, main *'));
          const scrollTops = elements.flatMap((element, nodeIndex) => {
            const style = getComputedStyle(element);
            if (!/(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`) || element.scrollHeight <= element.clientHeight + 1) return [];
            return [{ nodeIndex, className: element.className.toString().slice(0, 100), scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }];
          });
          const scroller = document.querySelector<HTMLElement>(probe.selector);
          const rect = scroller?.getBoundingClientRect();
          return {
            selector: probe.selector,
            scrollY: window.scrollY,
            scrollTops,
            wheelPoint: rect ? { x: Math.floor(rect.left + rect.width / 2), y: Math.floor(rect.top + Math.min(rect.height / 2, 200)) } : null,
            targetClassName: scroller?.className.toString().slice(0, 100) ?? null,
          };
        }, overflowProbe!);
        expect(scrollStart.wheelPoint, `${route} must expose its main content area`).not.toBeNull();
        const wheelPoint = scrollStart.wheelPoint!;
        await page.mouse.move(wheelPoint.x, wheelPoint.y);
        await page.mouse.wheel(0, Math.min(500, Math.floor(actualHeight.innerHeight / 2)));
        if (overflowProbe) {
          await expect.poll(() => page.evaluate((start) => {
            const scroller = document.querySelector<HTMLElement>(start.selector);
            return Boolean(scroller && scroller.scrollTop > 0 && scroller.scrollHeight > scroller.clientHeight + 1 && start.targetClassName === scroller.className.toString().slice(0, 100));
          }, scrollStart)).toBe(true);
        }
        const userScroll = await page.evaluate((start) => {
          const elements = Array.from(document.querySelectorAll<HTMLElement>('.skuup-premium-dashboard-content, main, main *'));
          const scrollTops = elements.flatMap((element, nodeIndex) => {
            const style = getComputedStyle(element);
            if (!/(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`) || element.scrollHeight <= element.clientHeight + 1) return [];
            return [{ nodeIndex, className: element.className.toString().slice(0, 100), scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }];
          });
          const increased = scrollTops.filter((current) => current.scrollTop > (start.scrollTops.find((before) => before.nodeIndex === current.nodeIndex)?.scrollTop ?? 0));
          return { outerHeight: window.outerHeight, innerWidth: window.innerWidth, innerHeight: window.innerHeight, scrollY: window.scrollY, scrollStartY: start.scrollY, scrollTops, increased, moved: increased.length > 0 };
        }, scrollStart);
        expect(userScroll.innerWidth, `${route} real Chrome content width`).toBe(targetViewport.width);
        expect(userScroll.innerHeight, `${route} real Chrome content height`).toBe(targetViewport.height);
        expect(userScroll.scrollY, `${route} document must never scroll`).toBe(0);
        expect(userScroll.moved, `${route} real wheel input must move the dashboard content scroller after adding a test-only overflow sentinel; measured=${JSON.stringify({ overflowProbe, userScroll })}`).toBe(true);
        const geometry = await page.evaluate(() => ({
          route: location.pathname,
          screen: { width: screen.width, height: screen.height, availHeight: screen.availHeight },
          outer: { width: window.outerWidth, height: window.outerHeight },
          inner: { width: window.innerWidth, height: window.innerHeight },
          document: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, scrollHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight },
          scrollables: [...document.querySelectorAll('.skuup-premium-dashboard-content, main, main *')].filter((element) => {
            const style = getComputedStyle(element);
            return /(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`) && element.scrollHeight > element.clientHeight + 1;
          }).map((element) => ({ className: (element as HTMLElement).className.toString().slice(0, 100), scrollHeight: element.scrollHeight, clientHeight: element.clientHeight })),
        }));
        expect(geometry.document.scrollWidth).toBeLessThanOrEqual(geometry.inner.width);
        expect(geometry.document.scrollHeight, `${route} document height must not exceed its viewport`).toBeLessThanOrEqual(geometry.document.clientHeight);
        expect(userScroll.scrollY, `${route} document must remain fixed after wheel scrolling`).toBe(0);
        expect(geometry.inner.width).toBe(targetViewport.width);
        expect(geometry.inner.height).toBe(targetViewport.height);
        expect(geometry.outer.height - geometry.inner.height).toBeGreaterThanOrEqual(105);
        expect(blockedWrites, `${route} must not submit QA business writes`).toBe(0);
        const errorToasts = await page.locator('.skuup-viewer-notification-toast.is-error').allTextContents();
        expect(errorToasts, `${route} should not show a red error toast; HTTP errors=${JSON.stringify(unexpectedHttpErrors.slice(routeRequestStart.unexpectedHttpErrors))}`).toEqual([]);
        expect(unexpectedHttpErrors.slice(routeRequestStart.unexpectedHttpErrors), `${route} unexpected 4xx/5xx responses`).toEqual([]);
        await page.screenshot({
          path: testInfo.outputPath(`dashboard-height-${screenshotRoute}-viewport-${targetViewport.height}-post-scroll.png`),
          animations: 'disabled',
        });
        probes.push({ ...geometry, bookmarkBarEvidence, userScroll, keyContent: keyContentMeasurement, panelReachability, extensionArtwork, extensionShortViewportLayout, shortViewportStyles, errorToasts, imageCount, strictContentImageCount: contentImageMetrics.length, excludedDecorations, firstViewportImages, deferredInitialImages, images: imageMetrics, unreadCountRequests, unreadCountResponses, announcementRequests, announcementResponses, imageRequests, imageResponses, stylesheetResponses, failedImageResponses, unexpectedHttpErrors: unexpectedHttpErrors.slice(routeRequestStart.unexpectedHttpErrors), consoleErrors, expectedConsoleNoise, pageErrors });
      }

      activeProfile = admin;
      const usersResponse = await page.goto('/admin/users', { waitUntil: 'domcontentloaded' });
      expect(usersResponse?.status(), `/admin/users HTTP status at ${targetViewport.height}px`).toBeLessThan(400);
      await expect(page.locator('.skuup-user-preview')).toBeVisible();
      await expect(page.locator('.skuup-user-profile-card')).toContainText(adminUser.pseudo);
      const usersLayout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>('.skuup-user-profile-card');
        const actions = document.querySelector<HTMLElement>('.skuup-user-preview-actions');
        const preview = document.querySelector<HTMLElement>('.skuup-user-preview');
        const lastFact = document.querySelector<HTMLElement>('.skuup-user-preview-facts--activity > div:last-child');
        if (!card || !actions || !preview || !lastFact) return null;
        const cardRect = card.getBoundingClientRect();
        const actionsRect = actions.getBoundingClientRect();
        const previewRect = preview.getBoundingClientRect();
        const style = getComputedStyle(card);
        card.scrollTop = card.scrollHeight;
        const lastFactRect = lastFact.getBoundingClientRect();
        return {
          card: { top: cardRect.top, bottom: cardRect.bottom, scrollHeight: card.scrollHeight, clientHeight: card.clientHeight, overflowY: style.overflowY, scrollTop: card.scrollTop },
          actions: { top: actionsRect.top, bottom: actionsRect.bottom },
          preview: { top: previewRect.top, bottom: previewRect.bottom },
          lastFact: { top: lastFactRect.top, bottom: lastFactRect.bottom },
          viewport: { height: window.innerHeight, scrollY: window.scrollY, documentHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight },
        };
      });
      expect(usersLayout, 'Users account detail and actions must render').not.toBeNull();
      expect(usersLayout!.card.overflowY).toBe('auto');
      expect(usersLayout!.card.scrollHeight).toBeGreaterThan(usersLayout!.card.clientHeight);
      expect(usersLayout!.card.scrollTop).toBeGreaterThan(0);
      expect(usersLayout!.lastFact.bottom).toBeLessThanOrEqual(usersLayout!.card.bottom + 1);
      expect(usersLayout!.actions.top).toBeGreaterThanOrEqual(usersLayout!.card.bottom - 1);
      expect(usersLayout!.actions.bottom).toBeLessThanOrEqual(usersLayout!.preview.bottom + 1);
      expect(usersLayout!.viewport.scrollY).toBe(0);
      expect(usersLayout!.viewport.documentHeight).toBeLessThanOrEqual(usersLayout!.viewport.clientHeight);
      await page.screenshot({
        path: testInfo.outputPath(`dashboard-height-admin-users-viewport-${targetViewport.height}.png`),
        animations: 'disabled',
      });
      probes.push({ route: '/admin/users', viewport: targetViewport, usersLayout });
    }
  } finally {
    await session.send('Browser.setWindowBounds', { windowId, bounds: { width: original.outerWidth, height: original.outerHeight } });
    await session.detach();
  }

  const evidence = { browser: 'Google Chrome headed, non-fullscreen window; ephemeral profile with bookmarks bar enabled before launch; policy status remains in the policy test', baseline: original, bookmarkBarEvidence, probes };
  await testInfo.attach('chrome-dashboard-height-evidence', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' });
  const { writeFile } = await import('node:fs/promises');
  await writeFile(testInfo.outputPath('chrome-dashboard-height-evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  } finally {
  await context.close();
  await rm(profileDirectory, { recursive: true, force: true });
  }
});
