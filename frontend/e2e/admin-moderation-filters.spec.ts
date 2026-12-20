import { expect, test } from "@playwright/test";

const profile = {
  id: "moderation-filter-qa-admin",
  email: "moderation-filter-qa@example.test",
  pseudo: "moderation-filter-qa",
  role: "ADMIN",
  soldePoints: 0,
  streakActuel: 0,
  streakMax: 0,
  derniereVisiteAt: null,
  createdAt: "2026-01-15T10:00:00.000Z",
};

const reports = [
  {
    id: "moderation-open-qa",
    type: "fraude",
    statut: "OUVERTE",
    createdAt: "2026-10-01T08:00:00.000Z",
    user: { id: "moderation-user-open", pseudo: "Alice", email: "alice@example.test" },
    watchSession: null,
  },
  {
    id: "moderation-ignored-qa",
    type: "fraude",
    statut: "IGNOREE",
    createdAt: "2026-10-02T08:00:00.000Z",
    user: { id: "moderation-user-ignored", pseudo: "Bob", email: "bob@example.test" },
    watchSession: null,
  },
];

test("les filtres de modération restent accessibles et contenus aux viewports Admin", async ({ page }) => {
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
    else if (url.pathname === "/admin/fraud/flags") body = reports;
    else if (url.pathname.startsWith("/admin/fraud/flags/")) {
      const report = reports.find((item) => url.pathname.endsWith(item.id)) ?? reports[0];
      body = { ...report, details: "Fixture locale de contrôle", audit: [] };
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.addInitScript(() => localStorage.setItem("skkup-language", "fr"));
  await page.goto("/admin/moderation", { waitUntil: "domcontentloaded" });

  const group = page.getByRole("group", { name: "Statut" });
  const all = group.getByRole("button", { name: /^Tous/ });
  const ignored = group.getByRole("button", { name: /^Ignoré/ });
  const records = page.locator(".skuup-moderation-record");
  await expect(group).toBeVisible();
  await expect(page.getByRole("button", { name: /Alice/ })).toBeVisible();

  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1920, height: 953 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(group).toBeVisible();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    const layout = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      filterWidth: document.querySelector(".skuup-moderation-status-tabs")?.getBoundingClientRect().width ?? 0,
    }));
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.filterWidth).toBeGreaterThan(0);

    await ignored.focus();
    await page.keyboard.press("Space");
    await expect(ignored).toHaveAttribute("aria-pressed", "true");
    await expect(all).toHaveAttribute("aria-pressed", "false");
    await expect(records).toHaveCount(1);
    await expect(page.locator(".skuup-moderation-preview")).toContainText("Bob");
    await all.focus();
    await page.keyboard.press("Space");
    await expect(records).toHaveCount(2);
    await expect(page.locator(".skuup-moderation-preview")).toContainText("Alice");
  }

  expect(
    apiRequests.every(
      (request) => request.startsWith("GET ") || request === "POST /viewer/announcements/unread-count",
    ),
    apiRequests.join(", "),
  ).toBe(true);
  expect(blockedRequests, blockedRequests.join(", ")).toEqual([]);
});
