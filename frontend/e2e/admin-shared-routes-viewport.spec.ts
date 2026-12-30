import { expect, test } from "@playwright/test";

const profile = {
  id: "admin-route-qa",
  email: "admin-route-qa@example.test",
  pseudo: "admin-route-qa",
  role: "ADMIN",
  soldePoints: 0,
  streakActuel: 0,
  streakMax: 0,
  derniereVisiteAt: null,
  createdAt: "2026-01-15T10:00:00.000Z",
};

const user = {
  id: "viewer-qa-1",
  pseudo: "Viewer QA",
  email: "viewer-qa@example.test",
  role: "VIEWER",
  actif: true,
  soldePoints: 42,
  streakActuel: 1,
  createdAt: "2026-10-01T08:00:00.000Z",
  _count: { watchSessions: 3, raffleTickets: 2, scratchCards: 4 },
};

const raffle = {
  id: "raffle-qa-1",
  titre: "Tirage QA",
  description: "Fixture locale de tirage",
  dateOuverture: "2026-10-01T08:00:00.000Z",
  dateTirage: "2026-10-02T18:00:00.000Z",
  statut: "OUVERT",
  lots: [{ id: "lot-qa-1", nom: "Carte QA", valeurEstimee: "25 €", quantite: 1, fournisseur: "Fixture", imageUrl: null }],
  winners: [],
  audits: [],
  _count: { tickets: 2, winners: 0 },
};

const item = {
  id: "shop-item-qa-1",
  type: "PROMO_CODE",
  nom: "Code QA",
  description: "Fixture locale boutique",
  imageUrl: null,
  costPoints: 100,
  maxPerUser: 1,
  raffleId: null,
  active: true,
  availableCodeCount: 2,
};

const announcement = {
  id: "announcement-route-qa-1",
  titre: "Annonce QA",
  texte: "Fixture locale de l’annonce.",
  status: "DRAFT",
  actif: false,
  debutAt: "2026-10-01T08:00:00.000Z",
  finAt: "2026-10-02T18:00:00.000Z",
  createdAt: "2026-09-30T10:00:00.000Z",
};

const partner = {
  id: "partner-route-qa-1",
  nom: "Partenaire QA",
  logoUrl: null,
  actif: true,
  publie: true,
  _count: { lots: 2 },
};

const fraudFlag = {
  id: "fraud-route-qa-1",
  type: "HEARTBEAT_INTERVAL_IDENTIQUE",
  details: "Fixture locale de signalement pour vérifier le panneau de détail.",
  statut: "OUVERTE",
  createdAt: "2026-10-01T08:00:00.000Z",
  user: { id: "viewer-qa-1", pseudo: "Viewer QA", email: "viewer-qa@example.test" },
  watchSession: null,
};

const makeOverviewSummary = (rowCount: number) => ({
  counts: { users: 1, activeUsers: 1, openRaffles: rowCount, availableLots: rowCount, activeAnnouncements: rowCount, openFraudFlags: rowCount },
  raffles: Array.from({ length: rowCount }, (_, index) => ({ ...raffle, id: `overview-raffle-${index + 1}`, titre: `Tirage QA ${index + 1}` })),
  lots: Array.from({ length: rowCount }, (_, index) => ({ ...item, id: `overview-lot-${index + 1}`, nom: `Lot QA ${index + 1}`, quantite: 1 })),
  announcements: Array.from({ length: rowCount }, (_, index) => ({ ...announcement, id: `overview-announcement-${index + 1}`, titre: `Annonce QA ${index + 1}`, actif: true })),
  fraudFlags: Array.from({ length: rowCount }, (_, index) => ({ ...fraudFlag, id: `overview-flag-${index + 1}` })),
  contents: [],
  recentActivity: [],
});

const denseUsers = Array.from({ length: 16 }, (_, index) => ({
  ...user,
  id: `viewer-qa-${index + 1}`,
  pseudo: `Viewer QA ${String(index + 1).padStart(2, "0")}`,
  email: `viewer-qa-${index + 1}@example.test`,
}));
const denseRaffles = Array.from({ length: 16 }, (_, index) => ({
  ...raffle,
  id: `raffle-qa-${index + 1}`,
  titre: `Tirage QA ${String(index + 1).padStart(2, "0")}`,
}));
const denseAnnouncements = Array.from({ length: 16 }, (_, index) => ({
  ...announcement,
  id: `announcement-route-qa-${index + 1}`,
  titre: `Annonce QA ${String(index + 1).padStart(2, "0")}`,
}));
const denseShopItems = Array.from({ length: 16 }, (_, index) => ({
  ...item,
  id: `shop-item-qa-${index + 1}`,
  nom: `Code QA ${String(index + 1).padStart(2, "0")}`,
}));
const densePartners = Array.from({ length: 16 }, (_, index) => ({
  ...partner,
  id: `partner-route-qa-${index + 1}`,
  nom: `Partenaire QA ${String(index + 1).padStart(2, "0")}`,
}));
const denseFraudFlags = Array.from({ length: 16 }, (_, index) => ({
  ...fraudFlag,
  id: `fraud-route-qa-${index + 1}`,
  details: `Fixture locale de signalement ${index + 1} pour vérifier l’accès au bas de la liste.`,
}));

test("les routes Admin conservées restent rendues sans overflow aux viewports ciblés", async ({ page }, testInfo) => {
  // The first CI navigation to this route exceeded the global 60-second
  // timeout on both attempts of run #1843 while the same route matrix passed
  // locally. Give only this check a larger budget and keep its assertions.
  test.setTimeout(120_000);
  const apiRequests: string[] = [];
  const blockedRequests: string[] = [];
  const frontendPort = process.env.QA_PORT ?? "3000";
  let overviewRowCount = 3;
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const localHost = ["127.0.0.1", "localhost"].includes(url.hostname);
    if (!localHost || ![frontendPort, "3001"].includes(url.port)) {
      await route.abort();
      return;
    }
    if (url.port === frontendPort) {
      if (!["GET", "HEAD"].includes(request.method())) {
        blockedRequests.push(`${request.method()} ${url.pathname}`);
        await route.abort();
        return;
      }
      await route.continue();
      return;
    }

    apiRequests.push(`${request.method()} ${url.pathname}`);
    let body: unknown = [];
    if (url.pathname === "/auth/session") body = { authentifie: true, profil: profile };
    else if (url.pathname === "/me") body = profile;
    else if (url.pathname === "/viewer/announcements/unread-count") {
      body = { publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: "0".repeat(64) };
    } else if (url.pathname === "/viewer/announcements") body = { items: [], nextCursor: null };
    else if (url.pathname === "/admin/dashboard/summary") body = makeOverviewSummary(overviewRowCount);
    else if (url.pathname === "/admin/announcements") body = denseAnnouncements;
    else if (url.pathname === "/admin/users") body = denseUsers;
    else if (url.pathname === "/admin/users/summary") body = { total: 1, actifs: 1, desactives: 0, nouveaux7Jours: 0 };
    else if (url.pathname === "/admin/raffles") body = denseRaffles;
    else if (url.pathname === "/admin/shop/items") body = { items: denseShopItems, total: denseShopItems.length, page: 1, limit: 50 };
    else if (url.pathname === "/admin/shop/purchases") body = { items: [], total: 0, page: 1, limit: 25 };
    else if (url.pathname === "/admin/sponsors") body = densePartners;
    else if (url.pathname === "/admin/fraud/flags") body = denseFraudFlags;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.addInitScript(() => localStorage.setItem("skkup-language", "fr"));

  const surfaces = [
    {
      path: "/admin",
      slug: "dashboard",
      ready: () => page.locator(".skuup-admin-main-cockpit"),
      layoutRoot: () => page.locator(".skuup-admin-main-cockpit"),
      lastContent: () => page.locator(".skuup-admin-kpi-grid .skuup-admin-kpi").last(),
      lastBlock: () => page.locator(".skuup-admin-main-cockpit .skuup-admin-bottom-grid > section").last(),
    },
    {
      path: "/admin/announcements",
      slug: "announcements",
      ready: () => page.locator(".skuup-announcements-page"),
      layoutRoot: () => page.locator(".skuup-announcements-page"),
      lastContent: () => page.locator(".skuup-announcements-record-list .skuup-announcement-record").last(),
      lastBlock: undefined,
    },
    {
      path: "/admin/users",
      slug: "users",
      ready: () => page.getByRole("button", { name: /Viewer QA/ }).first(),
      layoutRoot: () => page.locator(".skuup-users-admin-v3"),
      lastContent: () => page.locator(".skuup-users-table-wrap tbody tr").last(),
      lastBlock: undefined,
    },
    {
      path: "/admin/raffles",
      slug: "raffles",
      ready: () => page.getByRole("row", { name: /Tirage QA/ }).first(),
      layoutRoot: () => page.locator(".skuup-raffle-admin-v3"),
      lastContent: () => page.locator(".skuup-raffles-table-wrap tbody tr").last(),
      lastBlock: undefined,
    },
    {
      path: "/admin/shop",
      slug: "shop",
      ready: () => page.getByRole("region", { name: "Catalogue numérique" }),
      layoutRoot: () => page.locator(".skuup-admin-shop-page"),
      lastContent: () => page.locator(".skuup-admin-shop-catalog .skuup-admin-shop-table-wrap tbody tr").last(),
      lastBlock: undefined,
    },
    {
      path: "/admin/partners",
      slug: "partners",
      ready: () => page.locator(".skuup-admin-partners-page"),
      layoutRoot: () => page.locator(".skuup-admin-partners-page"),
      lastContent: () => page.locator(".skuup-admin-partner-row").last(),
      lastBlock: undefined,
    },
    {
      path: "/admin/moderation",
      slug: "moderation",
      ready: () => page.locator(".skuup-moderation-admin-v3"),
      layoutRoot: () => page.locator(".skuup-moderation-admin-v3"),
      lastContent: () => page.locator(".skuup-moderation-records > button").last(),
      lastBlock: undefined,
    },
    {
      path: "/admin/lots",
      slug: "lots-redirect",
      ready: () => page.getByRole("region", { name: "Catalogue numérique" }),
      layoutRoot: () => page.locator(".skuup-admin-shop-page"),
      lastContent: () => page.locator(".skuup-admin-shop-catalog .skuup-admin-shop-table-wrap tbody tr").last(),
      lastBlock: undefined,
    },
  ];
  const viewports = [
    { width: 1920, height: 1080 },
    { width: 1920, height: 953 },
    { width: 1920, height: 963 },
    { width: 1024, height: 768 },
    { width: 768, height: 900 },
    { width: 390, height: 844 },
    { width: 320, height: 844 },
    { width: 390, height: 600 },
  ];

  for (const surface of surfaces) {
    await page.goto(surface.path, { waitUntil: "domcontentloaded" });
    await expect(surface.ready()).toBeVisible();
    for (const viewport of viewports) {
      if (viewport.width === 320 && surface.slug !== "partners") continue;
      await page.setViewportSize(viewport);
      await expect(surface.ready()).toBeVisible();
      if (surface.slug === "partners") {
        const topbarTitle = page.locator(".skuup-viewer-topbar-title");
        await expect(topbarTitle).toHaveCount(1);
        expect((await topbarTitle.textContent())?.trim()).toBeTruthy();
        await expect(page.locator(".skuup-admin-partners-page h1")).toHaveCount(0);
        if (viewport.width <= 900) await expect(topbarTitle).toBeHidden();
        else await expect(topbarTitle).toBeVisible();
        expect(await topbarTitle.locator("svg").count()).toBe(0);
        expect(await topbarTitle.evaluate((element) => element.closest(".skuup-viewer-topbar") !== null)).toBe(true);
      }
      await page.evaluate(() => {
        document.querySelectorAll<HTMLElement>("*").forEach((element) => {
          if (element.scrollHeight > element.clientHeight) element.scrollTop = 0;
          if (element.scrollWidth > element.clientWidth) element.scrollLeft = 0;
        });
        window.scrollTo(0, 0);
      });
      const layout = await page.evaluate(() => ({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        documentWidth: document.documentElement.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
        scrollY: window.scrollY,
        main: (() => {
          const main = document.querySelector(".skuup-premium-dashboard-content");
          if (!main) return null;
          const style = getComputedStyle(main);
          return { clientHeight: main.clientHeight, scrollHeight: main.scrollHeight, overflowY: style.overflowY, scrollTop: main.scrollTop };
        })(),
      }));
      const pageRoot = await surface.layoutRoot().evaluate((root) => {
        const rect = root.getBoundingClientRect();
        const style = getComputedStyle(root);
        return { className: root.className, top: Math.round(rect.top), bottom: Math.round(rect.bottom), clientHeight: root.clientHeight, scrollHeight: root.scrollHeight, overflowY: style.overflowY };
      });
      if (surface.slug === "dashboard" && [953, 963, 1080].includes(viewport.height)) {
        for (const rowCount of [1, 2, 3]) {
          overviewRowCount = rowCount;
          await page.reload({ waitUntil: "domcontentloaded" });
          await expect(surface.ready()).toBeVisible();
          await expect(
            page.locator(".skuup-admin-home-list-row"),
            `overview should render ${rowCount} rows in each of four lists`,
          ).toHaveCount(rowCount * 4);
          const rowSpacing = await page.locator(".skuup-admin-home-list").evaluateAll((lists) => lists.map((list) => {
            const bounds = list.getBoundingClientRect();
            const rows = Array.from(list.querySelectorAll<HTMLElement>(".skuup-admin-home-list-row"));
            const first = rows[0]?.getBoundingClientRect();
            const last = rows.at(-1)?.getBoundingClientRect();
            if (!first || !last) return null;
            const top = first.top - bounds.top;
            const bottom = bounds.bottom - last.bottom;
            const rowInsets = rows.map((row) => {
              const rowBounds = row.getBoundingClientRect();
              const style = getComputedStyle(row);
              const contentBounds = row.querySelector<HTMLElement>("span")?.getBoundingClientRect();
              return {
                height: rowBounds.height,
                paddingTop: Number.parseFloat(style.paddingTop),
                paddingBottom: Number.parseFloat(style.paddingBottom),
                contentHeight: contentBounds?.height ?? 0,
                contentTopInset: contentBounds ? contentBounds.top - rowBounds.top : 0,
                contentBottomInset: contentBounds ? rowBounds.bottom - contentBounds.bottom : 0,
                overflows: row.scrollHeight > row.clientHeight,
                contentFitsInsidePadding: Boolean(contentBounds)
                  && contentBounds!.top >= rowBounds.top + Number.parseFloat(style.paddingTop) - 0.5
                  && contentBounds!.bottom <= rowBounds.bottom - Number.parseFloat(style.paddingBottom) + 0.5,
              };
            });
            return { rowCount: rows.length, top, bottom, difference: Math.abs(top - bottom), rowInsets };
          }));
          console.log(`admin overview row insets ${rowCount} rows at 1920×${viewport.height}`, JSON.stringify(rowSpacing.map((list) => list?.rowInsets[0])));
          expect(rowSpacing, `overview row spacing for ${rowCount} rows at 1920×${viewport.height}`).toHaveLength(4);
          for (const spacing of rowSpacing) {
            expect(spacing?.rowCount).toBe(rowCount);
            expect(spacing?.difference).toBeLessThanOrEqual(2);
            for (const inset of spacing?.rowInsets ?? []) {
              expect(inset.height).toBeGreaterThanOrEqual(67.5);
              expect(inset.paddingTop).toBe(12);
              expect(inset.paddingBottom).toBe(12);
              expect(inset.contentTopInset).toBeGreaterThanOrEqual(11.5);
              expect(inset.contentBottomInset).toBeGreaterThanOrEqual(11.5);
              expect(inset.overflows).toBe(false);
              expect(inset.contentFitsInsidePadding).toBe(true);
            }
          }
        }
        overviewRowCount = 3;
        await page.reload({ waitUntil: "domcontentloaded" });
        await expect(surface.ready()).toBeVisible();
        await expect(page.locator(".skuup-admin-kpi-grid")).toBeVisible();
        await expect(page.locator(".skuup-admin-dashboard-grid")).toBeVisible();
        const overviewGap = await page.evaluate(() => {
          const kpiGrid = document.querySelector(".skuup-admin-kpi-grid");
          const grid = document.querySelector(".skuup-admin-dashboard-grid");
          if (!kpiGrid || !grid) return null;
          const kpiBounds = kpiGrid.getBoundingClientRect();
          const gridBounds = grid.getBoundingClientRect();
          return Math.round(gridBounds.top - kpiBounds.bottom);
        });
        console.log(`admin overview KPI-to-panel gap ${viewport.height}`, JSON.stringify(overviewGap));
        expect(overviewGap, `space below the overview KPIs at 1920×${viewport.height}`).not.toBeNull();
        expect(overviewGap).toBeLessThanOrEqual(24);
      }
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
      expect(layout.documentHeight).toBeLessThanOrEqual(viewport.height);
      expect(layout.scrollY).toBe(0);
      expect(layout.main, `${surface.slug} dashboard main was not found`).not.toBeNull();
      if (viewport.height === 953 || viewport.height === 600 || viewport.width === 1024 || (viewport.width === 390 && viewport.height === 844)) {
        await page.screenshot({
          path: testInfo.outputPath(`${surface.slug}-${viewport.width}x${viewport.height}.png`),
          animations: "disabled",
        });
      }
      if (surface.slug === "dashboard" && viewport.height === 953) {
        const overflowState = await page.locator(".skuup-admin-home-list").first().evaluate((list) => {
          const firstRow = list.querySelector<HTMLElement>(".skuup-admin-home-list-row");
          if (!firstRow) return null;
          for (let index = 0; index < 3; index += 1) list.append(firstRow.cloneNode(true));
          const style = getComputedStyle(list);
          const beforeScroll = list.scrollTop;
          const top = list.querySelector<HTMLElement>(".skuup-admin-home-list-row")!.getBoundingClientRect().top - list.getBoundingClientRect().top;
          list.scrollTop = list.scrollHeight;
          return {
            top,
            scrollHeight: list.scrollHeight,
            clientHeight: list.clientHeight,
            overflowY: style.overflowY,
            beforeScroll,
            afterScroll: list.scrollTop,
          };
        });
        expect(overflowState).not.toBeNull();
        expect(overflowState!.scrollHeight).toBeGreaterThan(overflowState!.clientHeight);
        expect(overflowState!.overflowY).toBe("auto");
        expect(overflowState!.top).toBeLessThanOrEqual(1);
        expect(overflowState!.afterScroll).toBeGreaterThan(overflowState!.beforeScroll);
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      }
      if (surface.slug === "raffles" && viewport.width === 390) {
        const layoutBoxes = await page.evaluate(() => [
          ".skuup-raffle-page-toolbar",
          ".skuup-raffle-filters",
          ".skuup-raffle-status-filters",
          ".skuup-raffle-admin-grid-wide",
          ".skuup-raffle-admin-list",
        ].map((selector) => {
          const element = document.querySelector<HTMLElement>(selector);
          if (!element) return { selector, missing: true };
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return { selector, top: rect.top, bottom: rect.bottom, height: rect.height, display: style.display, position: style.position, flex: style.flex, minHeight: style.minHeight };
        }));
        const tableViewport = page.locator(".skuup-raffles-table-wrap");
        await expect(page.locator(".skuup-raffles-scroll-hint")).toHaveCount(0);
        const tableOverflow = await tableViewport.evaluate((element) => ({
          overflowX: getComputedStyle(element).overflowX,
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
        }));
        console.log(`raffles mobile table overflow ${viewport.height}`, JSON.stringify({ tableOverflow, layoutBoxes }));
        expect(tableOverflow.overflowX).toBe("auto");
        expect(tableOverflow.scrollWidth).toBeGreaterThan(tableOverflow.clientWidth);
      }
      if (surface.lastContent) {
        const lastContent = surface.lastContent();
        await expect(lastContent).toBeVisible();
        await lastContent.scrollIntoViewIfNeeded();
        const lastContentBounds = await lastContent.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { top: Math.round(rect.top), bottom: Math.round(rect.bottom), viewportHeight: window.innerHeight };
        });
        expect(lastContentBounds.top, `${surface.slug} dernier élément en haut du viewport`).toBeGreaterThanOrEqual(0);
        expect(lastContentBounds.bottom, `${surface.slug} dernier élément dans le viewport`).toBeLessThanOrEqual(viewport.height + 1);
        expect(await page.evaluate(() => window.scrollY), `${surface.slug} ne doit pas faire défiler le document`).toBe(0);
      }
      if (surface.slug === "announcements" && viewport.width === 1024) {
        const kpis = page.locator(".skuup-announcement-tabs [role=tab]");
        await expect(kpis).toHaveCount(6);
        for (const kpi of await kpis.all()) await expect(kpi).toBeVisible();
        const kpiBounds = await page.locator(".skuup-announcement-tabs").evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { top: rect.top, bottom: rect.bottom, height: rect.height };
        });
        expect(kpiBounds.height).toBeGreaterThan(100);
        console.log("announcements KPI block", JSON.stringify({ ...viewport, kpiBounds }));
      }
      if (surface.slug === "partners" && viewport.width >= 901) {
        const partnersList = page.locator(".skuup-admin-partners-list-scroll");
        const firstPartnerRow = page.locator(".skuup-admin-partner-row").first();
        expect(await firstPartnerRow.evaluate((element) => element.getBoundingClientRect().height)).toBe(96);
        const [panelWidth, rootWidth] = await Promise.all([
          page.locator(".skuup-admin-partners-panel").first().evaluate((element) => element.getBoundingClientRect().width),
          surface.layoutRoot().evaluate((element) => element.getBoundingClientRect().width),
        ]);
        expect(panelWidth).toBeGreaterThanOrEqual(rootWidth * 0.94);
        await partnersList.evaluate((element) => { element.scrollTop = element.scrollHeight; });
        const scrollState = await partnersList.evaluate((element) => {
          const last = element.lastElementChild?.getBoundingClientRect();
          const lastRow = element.querySelector(".skuup-admin-partner-row:last-child")?.getBoundingClientRect();
          const bounds = element.getBoundingClientRect();
          return {
            scrollTop: element.scrollTop,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
            lastTop: lastRow?.top ?? last?.top ?? null,
            lastBottom: lastRow?.bottom ?? last?.bottom ?? null,
            panelTop: bounds.top,
            panelBottom: bounds.bottom,
          };
        });
        expect(scrollState.scrollTop).toBeGreaterThan(0);
        expect(scrollState.lastTop).toBeGreaterThanOrEqual(scrollState.panelTop - 1);
        expect(scrollState.lastBottom).toBeLessThanOrEqual(scrollState.panelBottom + 1);
        expect(await page.evaluate(() => window.scrollY), "partenaires sans défilement du document").toBe(0);
        if (viewport.width === 1024 && viewport.height === 768) {
          await page.getByRole("button", { name: "Modifier" }).first().click();
          const editDialog = page.getByRole("dialog", { name: "Modifier" });
          await expect(editDialog).toBeVisible();
          const cancelButton = editDialog.locator(".skuup-admin-partners-form").getByRole("button", { name: "Annuler" });
          await expect(cancelButton).toBeVisible();
          const [dialogBounds, cancelBounds] = await Promise.all([
            editDialog.evaluate((element) => {
              const rect = element.getBoundingClientRect();
              return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
            }),
            cancelButton.evaluate((element) => {
              const rect = element.getBoundingClientRect();
              return { top: rect.top, bottom: rect.bottom };
            }),
          ]);
          expect(dialogBounds.top).toBeGreaterThanOrEqual(0);
          expect(dialogBounds.left).toBeGreaterThanOrEqual(0);
          expect(dialogBounds.bottom).toBeLessThanOrEqual(viewport.height);
          expect(dialogBounds.right).toBeLessThanOrEqual(viewport.width);
          expect(cancelBounds.top).toBeGreaterThanOrEqual(dialogBounds.top);
          expect(cancelBounds.bottom).toBeLessThanOrEqual(dialogBounds.bottom);
          await cancelButton.click();
          await expect(editDialog).toHaveCount(0);

          await page.getByRole("button", { name: "Supprimer" }).first().click();
          const deleteDialog = page.getByRole("dialog", { name: "Supprimer ce partenaire ?" });
          await expect(deleteDialog).toBeVisible();
          await expect(deleteDialog).toContainText("lots associés seront conservés et dissociés");
          await deleteDialog.getByRole("button", { name: "Annuler" }).click();
          await expect(deleteDialog).toHaveCount(0);
        }
      }
      if (surface.slug === "partners" && viewport.width <= 900 && viewport.height === 900) {
        const scrollRegion = page.getByRole("region", { name: "Défilement de la liste des partenaires" });
        const firstRow = page.locator(".skuup-admin-partner-row").first();
        const [rowHeight, listMetrics] = await Promise.all([
          firstRow.evaluate((element) => element.getBoundingClientRect().height),
          scrollRegion.evaluate((element) => ({ clientHeight: element.clientHeight, scrollHeight: element.scrollHeight })),
        ]);
        expect(rowHeight).toBe(136);
        expect(listMetrics.scrollHeight).toBeGreaterThan(listMetrics.clientHeight);
        await scrollRegion.evaluate((element) => { element.scrollTop = element.scrollHeight; });
        expect(await scrollRegion.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.scrollY), "partenaires tablette sans défilement du document").toBe(0);
        await page.getByRole("button", { name: "Modifier" }).first().click();
        const editDialog = page.getByRole("dialog", { name: "Modifier" });
        await expect(editDialog).toBeVisible();
        await editDialog.locator(".skuup-admin-partners-form").getByRole("button", { name: "Annuler" }).click();
        await expect(editDialog).toHaveCount(0);
      }
      if (surface.slug === "partners" && viewport.width === 320) {
        const title = page.getByRole("heading", { level: 2, name: "Liste des partenaires" });
        const addButton = page.getByRole("button", { name: "Ajouter un partenaire" });
        const [titleMetrics, buttonMetrics] = await Promise.all([
          title.evaluate((element) => {
            const style = getComputedStyle(element);
            return { height: element.getBoundingClientRect().height, lineHeight: Number.parseFloat(style.lineHeight), width: element.clientWidth };
          }),
          addButton.evaluate((element) => ({ width: element.getBoundingClientRect().width, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth })),
        ]);
        expect(titleMetrics.height).toBeLessThanOrEqual(titleMetrics.lineHeight * 2 + 2);
        expect(buttonMetrics.width).toBeGreaterThanOrEqual(titleMetrics.width * 0.9);
        expect(buttonMetrics.scrollWidth).toBeLessThanOrEqual(buttonMetrics.clientWidth);
        expect(await page.locator(".skuup-admin-partner-row").first().evaluate((element) => element.getBoundingClientRect().height)).toBe(136);
      }
      if (surface.slug === "moderation" && viewport.width === 390 && viewport.height === 600) {
        const workspace = page.locator(".skuup-moderation-workspace-master-detail");
        await workspace.evaluate((element) => { element.scrollTop = element.scrollHeight; });
        const preview = page.locator(".skuup-moderation-preview");
        await expect(preview).toBeVisible();
        const beforeScroll = await preview.evaluate((element) => ({ scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
        expect(beforeScroll.scrollHeight).toBeGreaterThan(beforeScroll.clientHeight);
        await preview.evaluate((element) => { element.scrollTop = element.scrollHeight; });
        const actions = page.locator(".skuup-moderation-preview-actions");
        await expect(actions).toBeVisible();
        const actionBounds = await actions.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { top: rect.top, bottom: rect.bottom };
        });
        const previewBounds = await preview.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { top: rect.top, bottom: rect.bottom, scrollTop: element.scrollTop };
        });
        expect(actionBounds.top).toBeGreaterThanOrEqual(previewBounds.top);
        expect(actionBounds.bottom).toBeLessThanOrEqual(previewBounds.bottom);
        expect(await page.evaluate(() => window.scrollY), "modération sans défilement du document").toBe(0);
        console.log("moderation mobile preview reachability", JSON.stringify({ beforeScroll, previewBounds, actionBounds }));
      }
      if (surface.lastBlock) {
        const lastBlock = surface.lastBlock();
        await expect(lastBlock).toBeVisible();
        await lastBlock.evaluate((element) => element.scrollIntoView({ block: "end", inline: "nearest", behavior: "instant" }));
        const blockBounds = await lastBlock.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { top: Math.round(rect.top), bottom: Math.round(rect.bottom), viewportHeight: window.innerHeight };
        });
        const scrollState = await page.locator(".skuup-premium-dashboard-content").evaluate((element) => ({ scrollTop: element.scrollTop, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
        expect(blockBounds.top, "dernier panneau du cockpit dans le viewport").toBeGreaterThanOrEqual(0);
        expect(blockBounds.bottom, "dernier panneau du cockpit dans le viewport").toBeLessThanOrEqual(viewport.height);
        expect(await page.evaluate(() => window.scrollY), "cockpit sans défilement du document").toBe(0);
        if (viewport.width === 390 && viewport.height === 600) {
          expect(scrollState.scrollTop, "le scroll du cockpit atteint les derniers panneaux").toBeGreaterThan(0);
          await page.screenshot({
            path: testInfo.outputPath("dashboard-390x600-bottom-reached.png"),
            animations: "disabled",
          });
        }
        console.log("dashboard final block", JSON.stringify({ ...viewport, blockBounds, scrollState }));
      }
      if (surface.slug === "dashboard" && viewport.width === 390) {
        for (const [sectionName, title] of [
          ["Lots", page.locator('section[aria-labelledby="lots-title"]')],
          ["Annonces", page.locator('section[aria-labelledby="announcements-title"]')],
        ] as const) {
          const heading = title.locator(".skuup-admin-panel-heading h2");
          const actions = title.locator(".skuup-admin-panel-actions");
          const geometry = await Promise.all([
            heading.evaluate((element) => {
              const rect = element.getBoundingClientRect();
              return { top: rect.top, bottom: rect.bottom, width: rect.width, scrollWidth: element.scrollWidth, whiteSpace: getComputedStyle(element).whiteSpace };
            }),
            actions.evaluate((element) => {
              const rect = element.getBoundingClientRect();
              return { top: rect.top, bottom: rect.bottom, width: rect.width };
            }),
          ]);
          const [headingBounds, actionsBounds] = geometry;
          expect(headingBounds.whiteSpace, `${sectionName} titre sans coupure interne à 390×${viewport.height}`).toBe("nowrap");
          expect(headingBounds.scrollWidth, `${sectionName} titre entièrement visible à 390×${viewport.height}`).toBeLessThanOrEqual(headingBounds.width + 1);
          expect(actionsBounds.top, `${sectionName} actions sous le titre à 390×${viewport.height}`).toBeGreaterThanOrEqual(headingBounds.bottom);
          console.log(`dashboard mobile ${sectionName} heading`, JSON.stringify({ ...viewport, headingBounds, actionsBounds }));
        }
      }
      console.log(`${surface.slug} layout`, JSON.stringify({ ...viewport, ...layout, pageRoot }));
    }
  }

  expect(
    apiRequests.every(
      (request) => request.startsWith("GET ") || request === "POST /viewer/announcements/unread-count",
    ),
    apiRequests.join(", "),
  ).toBe(true);
  expect(blockedRequests, blockedRequests.join(", ")).toEqual([]);
});
