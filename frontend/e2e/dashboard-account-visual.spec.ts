import { expect, test } from "@playwright/test";

const profile = {
  id: "qa-account-visual",
  email: "qa-account@example.test",
  pseudo: "qa-account",
  soldePoints: 120,
  streakActuel: 4,
  streakMax: 7,
  derniereVisiteAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  role: "VIEWER",
};

async function openAccount(page: import("@playwright/test").Page) {
  await page.route("**/auth/session", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ authentifie: true, profil: profile }),
  }));
  await page.route("**/me", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(profile),
  }));
  await page.route("**/me/account-summary", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      validatedWatchSeconds: 7_500,
      validatedWatchSessions: 12,
      bestStreak: 18,
      raffleTickets: 9,
      scratchCardsTotal: 4,
      scratchCardsScratched: 3,
      purchases: 2,
      referrals: 1,
    }),
  }));
  await page.route("**/auth/referral-code", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ codeParrainage: "QA123456" }),
  }));
  await page.route("**/me/raffle-tickets**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ tickets: [], page: 1, limit: 1, total: 0, totalPages: 0 }),
  }));
  await page.route("**/viewer/announcements", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ items: [], nextCursor: null }),
  }));
  await page.route("**/viewer/announcements/unread-count", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      publishedCount: 0,
      readPublishedCount: 0,
      publishedSetFingerprint: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    }),
  }));
  await page.addInitScript(() => localStorage.setItem("skkup-language", "fr"));
  await page.goto("/dashboard/compte", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Mon compte" })).toBeVisible();
  await expect(page.getByText("QA123456")).toBeVisible();
}

for (const viewport of [
  { width: 1920, height: 1080, name: "1920x1080" },
  { width: 1920, height: 953, name: "1920x953" },
]) {
  test(`Mon compte garde sa structure dashboard à ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await openAccount(page);
    const info = page.locator(".skuup-account-information");
    const referral = page.locator(".skuup-account-referral");
    const statistics = page.locator(".skuup-account-statistics");
    await expect(info).toBeVisible();
    await expect(referral).toBeVisible();
    await expect(statistics).toBeVisible();
    await expect.poll(async () => page.locator(".skuup-secondary-account img").evaluateAll((images) => images
      .filter((image) => {
        const element = image as HTMLImageElement;
        return !element.getAttribute("src") || !element.complete || element.naturalWidth === 0;
      })
      .map((image) => {
        const element = image as HTMLImageElement;
        return {
          source: element.currentSrc,
          srcAttribute: element.getAttribute("src"),
          complete: element.complete,
          naturalWidth: element.naturalWidth,
          owner: element.closest(".skuup-account-stat-list li")?.textContent?.trim()
            ?? element.closest(".skuup-account-facts > div")?.textContent?.trim()
            ?? element.closest(".skuup-account-avatar")?.className
            ?? element.parentElement?.className
            ?? null,
        };
      })), { timeout: 10_000, message: `Toutes les images attendues de Mon compte doivent finir leur chargement à ${viewport.name}` }).toEqual([]);
    const measurements = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return { x: box.x, y: box.y, width: box.width, height: box.height, border: style.borderTopColor, radius: style.borderTopLeftRadius, background: style.backgroundImage, shadow: style.boxShadow, overflowY: style.overflowY, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight };
      };
      // Canonical values resolved from design-tokens.css for the shared panel
      // primitive. Keep the rendered measurements tied to that contract.
      const sharedPanel = {
        borderTopLeftRadius: "12px",
        backgroundImage: "linear-gradient(145deg, rgba(31, 23, 52, 0.96), rgba(18, 14, 34, 0.98))",
        padding: "24px",
      };
      const panels = [".skuup-account-information", ".skuup-account-referral", ".skuup-account-statistics"]
        .map((selector) => document.querySelector<HTMLElement>(selector))
        .filter((element): element is HTMLElement => element !== null);
      return {
        viewport: { width: innerWidth, height: innerHeight },
        document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight },
        information: rect(".skuup-account-information"),
        referral: rect(".skuup-account-referral"),
        statistics: rect(".skuup-account-statistics"),
        content: rect(".skuup-premium-dashboard-content"),
        panelsUseSharedTokens: panels.map((element) => {
          const style = getComputedStyle(element);
          return {
            sharedPanelClass: element.classList.contains("skuup-dashboard-panel"),
            borderRadius: style.borderTopLeftRadius,
            sharedBorderRadius: sharedPanel.borderTopLeftRadius,
            background: style.backgroundImage,
            sharedBackground: sharedPanel.backgroundImage,
            padding: style.padding,
            sharedPadding: sharedPanel.padding,
          };
        }),
        accountImages: [...document.querySelectorAll(".skuup-secondary-account img")].map((image) => {
          const element = image as HTMLImageElement;
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          return {
            source: element.currentSrc,
            srcAttribute: element.getAttribute("src"),
            loading: element.loading,
            complete: element.complete,
            naturalWidth: element.naturalWidth,
            display: style.display,
            opacity: style.opacity,
            width: box.width,
            height: box.height,
            owner: element.closest(".skuup-account-stat-list li")?.textContent?.trim()
              ?? element.closest(".skuup-account-facts > div")?.textContent?.trim()
              ?? element.closest(".skuup-account-avatar")?.className
              ?? element.parentElement?.className
              ?? null,
          };
        }),
        priorityAccountImages: [...document.querySelectorAll<HTMLImageElement>(".skuup-secondary-account img")]
          .map((image) => ({
            source: decodeURIComponent(image.getAttribute("src") ?? ""),
            loading: image.loading,
          }))
          .map(({ source, loading }) => ({
            name: ["user-avatar.png", "envelope.png", "calendar.png", "edit.png"]
              .find((name) => source.includes(name)),
            loading,
          }))
          .filter((image): image is { name: string; loading: "eager" | "lazy" } => image.name !== undefined),
        accountScroll: [".skuup-premium-dashboard-content", ".skuup-account-layout", ".skuup-account-stat-list"]
          .map((selector) => {
            const element = document.querySelector<HTMLElement>(selector);
            if (!element) return null;
            return { selector, clientHeight: element.clientHeight, scrollHeight: element.scrollHeight, overflowY: getComputedStyle(element).overflowY };
          }),
      };
    });
    expect(measurements.document.width).toBeLessThanOrEqual(viewport.width);
    expect(measurements.document.height).toBeLessThanOrEqual(measurements.document.clientHeight);
    expect(measurements.accountImages.length).toBeGreaterThan(0);
    expect(measurements.accountImages.every((image) => image.complete && image.naturalWidth > 0), JSON.stringify(measurements.accountImages)).toBe(true);
    expect(measurements.priorityAccountImages.map((image) => image.name).sort()).toEqual([
      "calendar.png", "edit.png", "envelope.png", "user-avatar.png",
    ]);
    expect(measurements.priorityAccountImages.every((image) => image.loading === "eager"), JSON.stringify(measurements.priorityAccountImages)).toBe(true);
    expect(measurements.accountImages.some((image) => image.loading === "lazy")).toBe(true);
    expect(measurements.accountScroll.filter((item) => item?.selector !== ".skuup-account-stat-list").every((item) => item !== null && item.scrollHeight <= item.clientHeight)).toBe(true);
    expect(measurements.accountScroll.find((item) => item?.selector === ".skuup-account-stat-list")?.overflowY).toBe("auto");
    expect(
      measurements.panelsUseSharedTokens.every((panel) => panel.sharedPanelClass && panel.borderRadius === panel.sharedBorderRadius && panel.padding === panel.sharedPadding && panel.background === panel.sharedBackground),
      JSON.stringify(measurements.panelsUseSharedTokens),
    ).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`account-${viewport.name}.png`), fullPage: true });
    testInfo.attach("layout-measurements.json", { body: JSON.stringify(measurements, null, 2), contentType: "application/json" });
  });
}
