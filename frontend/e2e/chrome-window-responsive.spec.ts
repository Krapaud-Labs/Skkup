import { expect, test } from '@playwright/test';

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

  expect(initialWindow.screen.width).toBe(1600);
  expect(initialWindow.screen.height).toBe(1200);
  expect(initialWindow.outer.width).toBe(1440);
  expect(initialWindow.outer.height).toBe(1000);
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
  const policyMatch = policyExcerpt.match(/\btrue\b/i);
  chromeEvidence.bookmarkBarPolicy = {
    name: 'BookmarkBarEnabled',
    value: Boolean(policyMatch),
    excerpt: policyExcerpt,
  };
  console.log('Chrome BookmarkBarEnabled policy evidence:', policyExcerpt);
  expect(policyMatch).not.toBeNull();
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
