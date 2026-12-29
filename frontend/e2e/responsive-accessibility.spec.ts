import { expect, test } from '@playwright/test';

async function installerSessionDeTest(page: import('@playwright/test').Page, role: 'VIEWER' | 'ADMIN', includeAnnouncements = false, includeShopItem = false, includeAdminUser = false, includeAdminRaffle = false) {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const pathname = url.pathname;
    // Le frontend local appelle l'API directement (`/me`) tandis que le
    // frontend Docker passe par le reverse proxy (`/api/me`). La fixture doit
    // couvrir les deux formes pour éviter de confondre une route non mockée
    // avec une régression de session ou de check-in.
    const apiPathname = pathname.startsWith('/api/') ? pathname.slice('/api'.length) : pathname;
    const isBackendRequest = url.port === '3001' || pathname.startsWith('/api/');
    const isApiPath = isBackendRequest && (apiPathname === '/auth/session'
      || apiPathname === '/me'
      || apiPathname.startsWith('/me/')
      || apiPathname === '/raffles'
      || apiPathname.startsWith('/admin/announcements')
      || apiPathname.startsWith('/admin/fraud/flags')
      || apiPathname.startsWith('/admin/raffles')
      || apiPathname.startsWith('/admin/lots')
      || apiPathname.startsWith('/admin/shop')
      || apiPathname.startsWith('/admin/users')
      || apiPathname.startsWith('/admin/sponsors')
      || apiPathname.startsWith('/viewer/announcements')
      || apiPathname === '/announcements/active');
    if (url.port !== '3001' && !isApiPath) {
      await route.continue();
      return;
    }

    const profil = {
      id: 'e2e-user',
      pseudo: role === 'ADMIN' ? 'Admin e2e' : 'Viewer e2e',
      role,
      soldePoints: 420,
      streakActuel: 7,
      streakMax: 14,
      timeZone: 'Europe/Paris',
      derniereVisiteAt: '2020-01-01T09:00:00.000Z',
    };
    let body: unknown = [];
    if (apiPathname === '/auth/session') body = { authentifie: true, profil };
    else if (apiPathname === '/me') body = profil;
    else if (apiPathname === '/me/dashboard/summary') body = {
      profil,
      visionnage: { secondesValidees: 5400, sessions: 3 },
      activite: { ticketsTirage: 4, cartesAGratterDisponibles: 2 },
      transactionsRecentes: [{
        id: 'transaction-e2e',
        type: 'WATCH_TIME',
        montant: 25,
        createdAt: '2026-10-10T18:30:00.000Z',
        session: { platform: 'Twitch', streamExternalId: 'stream-e2e', dureeValideeSecondes: 1800 },
      }],
    };
    else if (apiPathname === '/admin/dashboard/summary') body = {
      counts: {
        users: 128,
        activeUsers: 96,
        openRaffles: 3,
        availableLots: 24,
        publishedContent: 8,
        activeAnnouncements: 2,
        openFraudFlags: 1,
      },
      recentActivity: [{ id: 'activity-e2e', action: 'PUBLISH', entityType: 'CONTENT', entityId: 'faq', createdAt: '2026-10-10T18:30:00.000Z', actor: { id: 'admin-e2e', pseudo: 'Admin e2e' } }],
      raffles: [{ id: 'raffle-e2e', titre: 'Tirage automne', description: 'Récompenses partenaires', dateTirage: '2026-10-20T18:00:00.000Z', statut: 'OUVERT', _count: { tickets: 42 } }],
      lots: [{ id: 'lot-e2e', nom: 'Carte cadeau', quantite: 12, valeurEstimee: '50 €', imageUrl: null, raffle: { titre: 'Tirage automne' } }],
      announcements: [{ id: 'announcement-admin-e2e', titre: 'Nouveautés octobre', texte: 'Les nouvelles récompenses sont disponibles.', actif: true, debutAt: null, finAt: null }],
      fraudFlags: [{ id: 'flag-e2e', type: 'WATCH_ANOMALY', createdAt: '2026-10-10T17:00:00.000Z', user: { pseudo: 'Viewer e2e' } }],
      contents: [{ id: 'content-e2e', slug: 'faq', locale: 'fr-FR', status: 'PUBLISHED', version: 2 }],
    };
    else if (apiPathname === '/admin/lots') body = [{
      id: 'lot-e2e', raffleId: 'raffle-e2e', nom: 'Carte cadeau', valeurEstimee: '50 €', quantite: 12,
      fournisseur: 'Partenaire e2e', imageUrl: null, sponsorId: null,
      raffle: { id: 'raffle-e2e', titre: 'Tirage automne', statut: 'OUVERT' },
      sponsor: null, _count: { winners: 0 },
    }];
    else if (apiPathname === '/admin/shop/items') body = {
      items: includeShopItem ? [{ id: 'item-modal-qa', type: 'PROMO_CODE', nom: 'Code QA', description: 'Entrée synthétique', imageUrl: null, costPoints: 100, maxPerUser: 1, raffleId: null, active: true, availableCodeCount: 2 }] : [],
      total: includeShopItem ? 1 : 0, page: 1, limit: 50,
    };
    else if (apiPathname === '/admin/shop/purchases') body = { items: [], total: 0, page: 1, limit: 25 };
    else if (apiPathname === '/admin/users/summary') body = { total: includeAdminUser ? 1 : 0, actifs: includeAdminUser ? 1 : 0, desactives: 0, nouveaux7Jours: 0 };
    else if (apiPathname === '/admin/users') body = includeAdminUser ? [{ id: 'user-modal-qa', pseudo: 'Compte QA', email: 'qa@example.test', role: 'VIEWER', actif: true, soldePoints: 120, streakActuel: 2, createdAt: '2026-10-10T10:00:00.000Z', _count: { raffleTickets: 1, scratchCards: 0, watchSessions: 2 } }] : [];
    else if (apiPathname === '/viewer/announcements/unread-count') body = { publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: '0'.repeat(64) };
    else if (apiPathname === '/viewer/announcements') body = { items: [], nextCursor: null };
    else if (apiPathname === '/me/points/history') body = { transactions: [], page: 1, limit: 10, total: 0, totalPages: 1 };
    else if (apiPathname === '/me/raffle-tickets') body = { tickets: [], page: 1, limit: 10, total: 0, totalPages: 1 };
    else if (apiPathname === '/raffles') body = [];
    else if (apiPathname === '/admin/raffles') body = includeAdminRaffle ? [{
      id: 'raffle-modal-qa', titre: 'Tirage QA', description: 'Entrée synthétique', dateOuverture: '2026-10-01T10:00:00.000Z', dateTirage: '2030-10-20T18:00:00.000Z', statut: 'OUVERT', randomnessProtocolVersion: 'drand-quicknet-v1',
      lots: [{ id: 'prize-modal-qa', nom: 'Lot QA', valeurEstimee: '50 €', quantite: 1, fournisseur: 'Fixture', imageUrl: null }], winners: [], audits: [], _count: { tickets: 12, winners: 0 },
    }] : [];
    else if (apiPathname.startsWith('/admin/raffles/')) body = [];
    else if (apiPathname === '/admin/fraud/flags' || apiPathname === '/admin/sponsors' || apiPathname === '/admin/announcements') body = [];
    else if (apiPathname === '/me/scratch-cards') body = [];
    else if (apiPathname === '/me/daily-checkin') body = {
      pointsCredites: 0,
      soldePoints: 420,
      streakActuel: 8,
      streakMax: 14,
      cartesDebloquees: [{ id: 'scratch-e2e', streakPalier: 8 }],
    };
    else if (apiPathname === '/announcements/active') body = includeAnnouncements ? [{ id: 'announcement-e2e', titre: 'Maintenance', texte: 'Une maintenance est prévue.', debutAt: null, finAt: null }] : [];
    else {
      await route.continue();
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

for (const path of ['/', '/dashboard', '/admin']) {
  test(`${path} has no horizontal overflow and exposes a heading`, async ({ page }) => {
    if (path === '/dashboard' || path === '/admin') {
      await installerSessionDeTest(page, path === '/admin' ? 'ADMIN' : 'VIEWER');
    }
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBeLessThan(400);
    await expect(path === '/' ? page.locator('main').first() : page.locator('.skuup-premium-dashboard-shell')).toBeVisible();

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }));
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport);
  });
}

test('public page images have alternative text and interactive controls are reachable', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const imageAlts = await page.locator('img').evaluateAll((images) =>
    images
      .filter((image) => image.getAttribute('aria-hidden') !== 'true')
      .map((image) => image.getAttribute('alt')?.trim() ?? ''),
  );
  expect(imageAlts.every(Boolean)).toBe(true);
  expect(await page.locator('a, button, input, select, textarea').count()).toBeGreaterThan(0);
});

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`/ vitrine responsive ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });

    expect(response?.status()).toBeLessThan(400);
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.locator('main').first().locator('h1').first()).toBeVisible();

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }));
    expect(layout.documentWidth, `${viewport.name} document overflow`).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyWidth, `${viewport.name} body overflow`).toBeLessThanOrEqual(layout.viewport);
    expect(layout.viewport).toBe(viewport.width);

    await page.evaluate(async () => {
      const pause = (duration: number) => new Promise((resolve) => window.setTimeout(resolve, duration));
      const bottom = document.documentElement.scrollHeight - window.innerHeight;
      const step = Math.max(1, Math.ceil(bottom / 8));
      for (let position = 0; position <= bottom; position += step) {
        window.scrollTo(0, Math.min(position, bottom));
        await pause(60);
      }
      for (let position = bottom; position >= 0; position -= step) {
        window.scrollTo(0, Math.max(position, 0));
        await pause(60);
      }
    });
    await page.waitForTimeout(150);

    await page.screenshot({
      path: `test-results/dash-v3-design/homepage/homepage-${viewport.name}.png`,
      fullPage: true,
      animations: 'disabled',
      scale: 'css',
    });
  });
}

for (const path of ['/dashboard', '/admin']) {
  test(`${path} exposes keyboard-reachable controls after access resolution`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installerSessionDeTest(page, path === '/admin' ? 'ADMIN' : 'VIEWER');
    await page.goto(path, { waitUntil: 'domcontentloaded' });

    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.locator('.skuup-premium-dashboard-shell')).toBeVisible();
    expect(await page.locator('.skuup-premium-dashboard-shell main').count()).toBe(1);
    const mobileNavigation = page.locator('.skuup-dashboard-mobile-navigation');
    if (await mobileNavigation.count() && !await mobileNavigation.evaluate((element) => (element as HTMLDetailsElement).open)) {
      await mobileNavigation.locator('summary').click();
    }

    const controlsWithoutNames = await page.locator('button, a').evaluateAll((elements) => elements.filter((element) => {
      const name = element.getAttribute('aria-label')?.trim() || element.textContent?.trim();
      return !name;
    }).length);
    expect(controlsWithoutNames).toBe(0);

    const headingAudit = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((headings) => {
      const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
      return {
        empty: headings.filter((heading) => !heading.textContent?.trim()).length,
        jumps: levels.slice(1).filter((level, index) => level - levels[index] > 1).length,
      };
    });
    expect(headingAudit.empty).toBe(0);
    expect(headingAudit.jumps).toBe(0);

    const contrast = await page.evaluate(() => {
      const parse = (value: string) => value.match(/\d+(?:\.\d+)?/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
      const luminance = (value: string) => parse(value).map((channel) => channel / 255).map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
      const foreground = getComputedStyle(document.querySelector('.skuup-viewer-topbar')!).color;
      const background = getComputedStyle(document.body).backgroundColor;
      const foregroundLuminance = luminance(foreground);
      const backgroundLuminance = luminance(background);
      return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);

    const surfaceContrasts = await page.evaluate(() => {
      const parse = (value: string) => value.match(/\d+(?:\.\d+)?/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
      const luminance = (value: string) => parse(value).map((channel) => channel / 255).map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
      const selectors = ['.skuup-premium-dashboard-nav-group a', '.skuup-premium-dashboard-status', '.skuup-admin-kpi', '.skuup-admin-list-item', '.skuup-admin-input', '.skuup-admin-alert-error', '.skuup-admin-alert-success', '.skuup-admin-priority'];
      const ratios: { selector: string; ratio: number }[] = [];
      for (const selector of selectors) {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) continue;
        const foreground = getComputedStyle(element).color;
        // Les shells utilisent des gradients et des couches alpha. Pour ne
        // pas produire un ratio faux en traitant une couche translucide comme
        // une couleur opaque, on mesure chaque foreground contre le fond de
        // page réel, puis les surfaces solides sont couvertes par les
        // contrôles de composant dédiés.
        const background = getComputedStyle(document.body).backgroundColor;
        const foregroundLuminance = luminance(foreground);
        const backgroundLuminance = luminance(background);
        ratios.push({ selector, ratio: (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05) });
      }
      return ratios;
    });
    expect(surfaceContrasts.length).toBeGreaterThan(0);
    for (const surface of surfaceContrasts) expect(surface.ratio, surface.selector).toBeGreaterThanOrEqual(4.5);

    const interactiveSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';
    const interactiveCount = await page.locator(interactiveSelector).evaluateAll((elements) => elements.filter((element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
    }).length);
    expect(interactiveCount).toBeGreaterThan(0);

    // Parcourir tous les contrôles visibles exposés par le shell. Le jeu de
    // données minimal peut réduire le nombre de contrôles, mais ne doit pas
    // masquer une rupture de tabulation sur ceux qui sont rendus.
    const focusResults = await page.evaluate((selector) => Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter((element) => {
        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
      })
      .map((element) => {
        element.focus({ preventScroll: true });
        return { focused: document.activeElement === element, tag: element.tagName };
      }), interactiveSelector);
    expect(focusResults.filter(({ focused }) => !focused), 'Every visible control must accept focus').toEqual([]);
  });
}

for (const width of [1100, 1101, 1200, 1280, 1300, 1301]) {
  test(`admin announcements action column remains fully visible at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await installerSessionDeTest(page, 'ADMIN');
    await page.route('**/admin/announcements', (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: 'announcement-layout',
          titre: 'Maintenance planifiée',
          texte: 'Une courte mise à jour du service.',
          status: 'PUBLISHED',
          actif: true,
          debutAt: '2026-10-01T08:00:00.000Z',
          finAt: '2026-10-01T10:00:00.000Z',
          createdAt: '2026-09-30T12:00:00.000Z',
        }]),
      });
    });

    await page.goto('/admin/announcements', { waitUntil: 'domcontentloaded' });
    const openAction = page.getByRole('button', { name: 'Ouvrir l’annonce Maintenance planifiée' });
    await expect(openAction).toBeVisible();

    const layout = await page.evaluate(() => {
      const header = document.querySelector<HTMLElement>('.skuup-announcements-table-head');
      const headerAction = header?.lastElementChild as HTMLElement | null;
      const record = document.querySelector<HTMLElement>('.skuup-announcement-record');
      const recordAction = record?.querySelector<HTMLElement>('.skuup-announcement-record-actions');
      const bounds = (element: HTMLElement | null | undefined) => {
        if (!element) return null;
        const { left, right } = element.getBoundingClientRect();
        return { left, right, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth };
      };
      return {
        viewport: window.innerWidth,
        header: bounds(header),
        headerCells: [...(header?.children ?? [])].map((cell) => bounds(cell as HTMLElement)),
        headerAction: bounds(headerAction),
        record: bounds(record),
        recordAction: bounds(recordAction),
      };
    });

    expect(layout.viewport).toBe(width);
    expect(layout.headerAction).not.toBeNull();
    expect(layout.recordAction).not.toBeNull();
    expect(layout.headerAction!.right).toBeLessThanOrEqual(layout.header!.right + 1);
    expect(layout.recordAction!.right).toBeLessThanOrEqual(layout.record!.right + 1);
    expect(layout.headerAction!.scrollWidth).toBeLessThanOrEqual(layout.headerAction!.clientWidth);
    expect(layout.recordAction!.scrollWidth).toBeLessThanOrEqual(layout.recordAction!.clientWidth);
    expect(layout.headerCells).toHaveLength(4);
    for (const cell of layout.headerCells) {
      expect(cell!.scrollWidth).toBeLessThanOrEqual(cell!.clientWidth);
    }
    expect(layout.header!.scrollWidth).toBeLessThanOrEqual(layout.header!.clientWidth);
    expect(layout.record!.scrollWidth).toBeLessThanOrEqual(layout.record!.clientWidth);
    console.log(`Announcements action layout at ${width}px:`, JSON.stringify(layout));

    const tabList = page.getByRole('tablist', { name: 'Annonces publiées' });
    const archivedTab = tabList.getByRole('tab', { name: /Archivées/ });
    const tabListBefore = await tabList.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      scrollLeft: element.scrollLeft,
    }));
    await archivedTab.scrollIntoViewIfNeeded();
    const tabVisibility = await page.evaluate(() => {
      const list = document.querySelector<HTMLElement>('.skuup-announcement-tabs');
      const tab = list?.querySelectorAll<HTMLElement>('[role="tab"]')[5];
      if (!list || !tab) return null;
      const listBounds = list.getBoundingClientRect();
      const tabBounds = tab.getBoundingClientRect();
      return {
        scrollLeft: list.scrollLeft,
        listLeft: listBounds.left,
        listRight: listBounds.right,
        tabLeft: tabBounds.left,
        tabRight: tabBounds.right,
        tabScrollWidth: tab.scrollWidth,
        tabClientWidth: tab.clientWidth,
        scrollWidth: list.scrollWidth,
        clientWidth: list.clientWidth,
      };
    });
    expect(tabVisibility).not.toBeNull();
    expect(tabVisibility!.tabLeft).toBeGreaterThanOrEqual(tabVisibility!.listLeft - 1);
    expect(tabVisibility!.tabRight).toBeLessThanOrEqual(tabVisibility!.listRight + 1);
    expect(tabVisibility!.tabScrollWidth).toBeLessThanOrEqual(tabVisibility!.tabClientWidth + 1);
    expect(tabVisibility!.scrollWidth).toBeLessThanOrEqual(tabVisibility!.clientWidth + 1);
    console.log(`Announcements tabs at ${width}px:`, JSON.stringify({ before: tabListBefore, after: tabVisibility }));

    if (width === 1101 || width === 1301) {
      await page.screenshot({
        path: testInfo.outputPath(`announcements-actions-visible-${width}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
    await archivedTab.click();
    await expect(archivedTab).toHaveAttribute('aria-selected', 'true');
  });
}

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'tablet-edge', width: 767, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`/dashboard ${viewport.name} conserve une navigation accessible et une structure responsive`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installerSessionDeTest(page, 'VIEWER');
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });

    const shell = page.locator('.skuup-premium-dashboard-shell');
    await expect(shell).toBeVisible();
    await expect(shell.locator('main')).toHaveCount(1);
    await expect(shell.locator('nav')).toHaveCount(1);

    const navigation = shell.locator('nav');
    await expect(navigation).toHaveAttribute('aria-label', /.+/);
    if (viewport.width <= 900) {
      await shell.locator('.skuup-dashboard-mobile-navigation > summary').click();
    }
    const links = navigation.getByRole('link');
    expect(await links.count()).toBeGreaterThan(0);
    for (let index = 0; index < await links.count(); index += 1) {
      const link = links.nth(index);
      await expect(link).toHaveAccessibleName(/.+/);
      await expect(link).toHaveAttribute('href', /^(\/dashboard)(?:\/|$)/);
    }

    const currentLinks = navigation.locator('[aria-current="page"]');
    await expect(currentLinks).toHaveCount(1);
    await expect(currentLinks).toHaveAccessibleName(/^(?:Dashboard|Tableau de bord)$/);

    const layout = await page.evaluate(() => {
      const shellElement = document.querySelector<HTMLElement>('.skuup-premium-dashboard-shell');
      const navigationElement = document.querySelector<HTMLElement>('.skuup-dashboard-mobile-navigation-content');
      const contentElement = document.querySelector<HTMLElement>('.skuup-premium-dashboard-content');
      if (!shellElement || !navigationElement || !contentElement) return null;
      const navigationStyle = getComputedStyle(navigationElement);
      return {
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        viewport: window.innerWidth,
        shellDisplay: getComputedStyle(shellElement).display,
        navigationOverflowX: navigationStyle.overflowX,
        contentMinWidth: getComputedStyle(contentElement).minWidth,
      };
    });
    expect(layout).not.toBeNull();
    expect(layout!.documentWidth, `${viewport.name} document overflow`).toBeLessThanOrEqual(viewport.width);
    expect(layout!.bodyWidth, `${viewport.name} body overflow`).toBeLessThanOrEqual(viewport.width);
    expect(layout!.viewport).toBe(viewport.width);
    if (viewport.width <= 900) expect(layout!.navigationOverflowX).toBe('auto');
    if (viewport.width > 900) expect(layout!.shellDisplay).toBe('grid');
    expect(layout!.contentMinWidth).toBe('0px');
    await page.screenshot({
      path: `test-results/dash-v3-design/${viewport.name}/viewer-dashboard.png`,
      fullPage: true,
      animations: 'disabled',
      scale: 'css',
    });
  });
}

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'tablet-edge', width: 767, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`/admin produit une capture design ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installerSessionDeTest(page, 'ADMIN');
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.skuup-premium-dashboard-shell')).toBeVisible();
    await page.screenshot({
      path: `test-results/dash-v3-design/${viewport.name}/admin-dashboard.png`,
      fullPage: true,
      animations: 'disabled',
      scale: 'css',
    });
  });
}

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'tablet-edge', width: 767, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`/admin/shop produit une capture responsive ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await installerSessionDeTest(page, 'ADMIN');
    await page.goto('/admin/shop', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.skuup-admin-shop-page')).toBeVisible();
    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }));
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewport);
    await page.screenshot({ path: `test-results/dash-v3-design/${viewport.name}/admin-shop.png`, fullPage: true, animations: 'disabled', scale: 'css' });
  });
}

test('/admin/lots redirige vers la boutique administrateur', async ({ page }) => {
  await installerSessionDeTest(page, 'ADMIN');
  await page.goto('/admin/lots', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/admin\/shop$/u);
  await expect(page.locator('.skuup-admin-shop-page')).toBeVisible();
});

test('/admin/shop confirme la désactivation dans une modale sans mutation avant confirmation', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installerSessionDeTest(page, 'ADMIN', false, true);
  const mutations: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && /\/admin\/shop\/items\//u.test(new URL(request.url()).pathname)) {
      mutations.push(`${request.method()} ${new URL(request.url()).pathname}`);
    }
  });

  await page.goto('/admin/shop', { waitUntil: 'domcontentloaded' });
  const toast = page.locator('.skuup-viewer-notification-toast');
  if (await toast.count()) await toast.getByRole('button', { name: 'Fermer la notification' }).click();
  await page.getByRole('button', { name: 'Désactiver' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirmer la désactivation' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Code QA');
  await expect(dialog).toContainText('La désactivation empêche les nouveaux achats et conserve l’historique.');
  await expect(dialog.getByRole('button', { name: 'Annuler' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Désactiver l’article' })).toBeVisible();
  const dialogVisual = await dialog.evaluate((element) => ({
    backgroundImage: getComputedStyle(element).backgroundImage,
    backgroundColor: getComputedStyle(element).backgroundColor,
    opacity: getComputedStyle(element).opacity,
  }));
  expect(dialogVisual.backgroundImage).toContain('linear-gradient');
  expect(dialogVisual.opacity).toBe('1');
  await page.screenshot({ path: testInfo.outputPath('admin-shop-confirmation-390x844.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(mutations).toEqual([]);
});

test('/admin/users confirme le changement de statut sans mutation avant confirmation', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installerSessionDeTest(page, 'ADMIN', false, false, true);
  const mutations: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && /\/admin\/users\//u.test(new URL(request.url()).pathname)) {
      mutations.push(`${request.method()} ${new URL(request.url()).pathname}`);
    }
  });

  await page.goto('/admin/users', { waitUntil: 'domcontentloaded' });
  const trigger = page.getByRole('button', { name: 'Désactiver le compte' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Confirmer le statut du compte' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Compte QA');
  await expect(dialog).toContainText('cette personne');
  await expect(dialog.getByRole('button', { name: 'Annuler' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Confirmer' })).toBeVisible();
  const geometry = await dialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { top: Math.round(rect.top), bottom: Math.round(rect.bottom), width: Math.round(rect.width) };
  });
  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(844);
  await page.screenshot({ path: testInfo.outputPath('admin-user-status-390x844.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(mutations).toEqual([]);
});

test('/admin/raffles confirme l’exécution dans une modale sans mutation avant confirmation', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installerSessionDeTest(page, 'ADMIN', false, false, false, true);
  const mutations: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && /\/admin\/raffles\//u.test(new URL(request.url()).pathname)) {
      mutations.push(`${request.method()} ${new URL(request.url()).pathname}`);
    }
  });

  await page.goto('/admin/raffles', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Gérer/ }).click();
  await expect(page.getByLabel(/Graine|Seed|Entropie|Entropy/)).toHaveCount(0);
  const trigger = page.getByRole('button', { name: 'Exécuter le tirage vérifié' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Confirmer l’exécution du tirage' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Tirage QA');
  await expect(dialog).toContainText('Le serveur vérifie la signature de la ronde prévue. Aucune graine ni entropie n’est saisie ici.');
  await expect(dialog).toContainText('Aucune graine ni entropie n’est saisie ici.');
  await expect(dialog.getByRole('button', { name: 'Annuler' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Confirmer l’exécution' })).toBeVisible();
  const geometry = await dialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const backdrop = element.parentElement;
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    return {
      top: Math.round(rect.top), bottom: Math.round(rect.bottom), width: Math.round(rect.width),
      backdropZIndex: backdrop ? getComputedStyle(backdrop).zIndex : '',
      isTopLayer: document.elementFromPoint(x, y)?.closest('[role="dialog"]') === element,
    };
  });
  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(844);
  expect(geometry.backdropZIndex).toBe('1210');
  expect(geometry.isTopLayer).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('admin-raffle-execution-390x844.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(mutations).toEqual([]);
});

test('/dashboard expose les icônes décoratives sans polluer le nom accessible des liens', async ({ page }) => {
  await installerSessionDeTest(page, 'VIEWER');
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.skuup-premium-dashboard-shell nav a').first()).toBeAttached();

  const iconAudit = await page.locator('.skuup-premium-dashboard-shell nav a').evaluateAll((links) => links.map((link) => ({
    name: link.getAttribute('aria-label') || link.textContent?.trim() || '',
    hiddenIcons: [...link.querySelectorAll('[aria-hidden="true"]')].length,
    iconCount: link.querySelectorAll('svg, img').length,
  })));
  expect(iconAudit.length).toBeGreaterThan(0);
  for (const link of iconAudit) {
    expect(link.name).not.toBe('');
    expect(link.iconCount).toBeGreaterThan(0);
    expect(link.hiddenIcons).toBeGreaterThan(0);
  }
});

test('/dashboard validates the daily visit automatically on connection', async ({ page }) => {
  await installerSessionDeTest(page, 'VIEWER');
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /Valider ma visite/ })).toHaveCount(0);
  await expect(page.locator('.skuup-viewer-notification-toast')).toContainText('Visite confirmée : 1 carte à gratter classique.');
  await expect(page.locator('.skuup-viewer-header-stats')).toHaveCount(0);
});
