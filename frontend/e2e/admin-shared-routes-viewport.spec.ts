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

const summary = {
  counts: { openRaffles: 1, totalLots: 1, activeAnnouncements: 0, openFraudFlags: 0, activeContents: 0 },
  raffles: [],
  lots: [],
  announcements: [],
  fraudFlags: [],
  contents: [],
  recentActivity: [],
};

test("les routes Admin conservées restent rendues sans overflow aux viewports ciblés", async ({ page }) => {
  // The first CI navigation to this route exceeded the global 60-second
  // timeout on both attempts of run #1843 while the same route matrix passed
  // locally. Give only this check a larger budget and keep its assertions.
  test.setTimeout(120_000);
  const apiRequests: string[] = [];
  const blockedRequests: string[] = [];
  const frontendPort = process.env.QA_PORT ?? "3000";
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
    else if (url.pathname === "/admin/dashboard/summary") body = summary;
    else if (url.pathname === "/admin/announcements") body = [announcement];
    else if (url.pathname === "/admin/users") body = [user];
    else if (url.pathname === "/admin/users/summary") body = { total: 1, actifs: 1, desactives: 0, nouveaux7Jours: 0 };
    else if (url.pathname === "/admin/raffles") body = [raffle];
    else if (url.pathname === "/admin/shop/items") body = { items: [item], total: 1, page: 1, limit: 50 };
    else if (url.pathname === "/admin/shop/purchases") body = { items: [], total: 0, page: 1, limit: 25 };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.addInitScript(() => localStorage.setItem("skkup-language", "fr"));

  const surfaces = [
    {
      path: "/admin",
      slug: "dashboard",
      ready: () => page.locator(".skuup-admin-main-cockpit"),
    },
    {
      path: "/admin/announcements",
      slug: "announcements",
      ready: () => page.locator(".skuup-announcements-page"),
    },
    {
      path: "/admin/users",
      slug: "users",
      ready: () => page.getByRole("button", { name: /Viewer QA/ }),
    },
    {
      path: "/admin/raffles",
      slug: "raffles",
      ready: () => page.getByRole("row", { name: /Tirage QA/ }),
    },
    {
      path: "/admin/shop",
      slug: "shop",
      ready: () => page.getByRole("region", { name: "Catalogue numérique" }),
    },
  ];
  const viewports = [
    { width: 1920, height: 1080 },
    { width: 1920, height: 953 },
    { width: 390, height: 844 },
  ];

  for (const surface of surfaces) {
    await page.goto(surface.path, { waitUntil: "domcontentloaded" });
    await expect(surface.ready()).toBeVisible();
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await expect(surface.ready()).toBeVisible();
      const layout = await page.evaluate(() => ({
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
      }));
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
      expect(layout.documentHeight).toBeLessThanOrEqual(viewport.height);
      console.log(`${surface.slug} layout`, JSON.stringify({ ...viewport, ...layout }));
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
