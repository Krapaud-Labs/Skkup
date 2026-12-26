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
    const imageResponses: Array<{ url: string; status: number; contentType: string | null }> = [];
    const imageResponseHeaderTasks: Promise<void>[] = [];
    const failedImageRequests: Array<{ url: string; failure: string | null }> = [];
    page.on("response", (response) => {
      if (response.url().includes("/_next/image") || response.url().includes("/assets/")) {
        imageResponseHeaderTasks.push(response.allHeaders().then((headers) => {
          imageResponses.push({ url: response.url(), status: response.status(), contentType: headers["content-type"] ?? null });
        }));
      }
    });
    page.on("requestfailed", (request) => {
      if (request.url().includes("/_next/image") || request.url().includes("/assets/")) {
        failedImageRequests.push({ url: request.url(), failure: request.failure()?.errorText ?? null });
      }
    });
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await openAccount(page);
    const info = page.locator(".skuup-account-information");
    const referral = page.locator(".skuup-account-referral");
    const statistics = page.locator(".skuup-account-statistics");
    await expect(info).toBeVisible();
    await expect(referral).toBeVisible();
    await expect(statistics).toBeVisible();
    const accountImages = page.locator(".skuup-secondary-account img");
    const scrollContainers = page.locator([
      ".skuup-premium-dashboard-content",
      ".skuup-account-layout",
      ".skuup-account-information",
      ".skuup-account-referral",
      ".skuup-account-statistics",
      ".skuup-account-stat-list",
    ].join(", "));
    const initialScrollTops = await scrollContainers.evaluateAll((elements) => elements.map((element) => element.scrollTop));
    const initialWindowScrollY = await page.evaluate(() => window.scrollY);
    for (let index = 0; index < await accountImages.count(); index += 1) {
      const image = accountImages.nth(index);
      await image.scrollIntoViewIfNeeded();
      try {
        await expect.poll(
          () => image.evaluate((element) => {
            const imageElement = element as HTMLImageElement;
            return Boolean(imageElement.getAttribute("src")) && imageElement.complete && imageElement.naturalWidth > 0;
          }),
          {
            timeout: 10_000,
            message: `Image ${index} de Mon compte non chargée après défilement à ${viewport.name}`,
          },
        ).toBe(true);
      } catch (error) {
        await Promise.all(imageResponseHeaderTasks);
        const diagnostic = await image.evaluate(async (element) => {
          const imageElement = element as HTMLImageElement;
          const imageRect = imageElement.getBoundingClientRect();
          const scrollAncestors: Array<{
            className: string;
            scrollTop: number;
            clientHeight: number;
            scrollHeight: number;
            overflowY: string;
            rect: { x: number; y: number; width: number; height: number; top: number; bottom: number };
          }> = [];
          for (let ancestor = imageElement.parentElement; ancestor; ancestor = ancestor.parentElement) {
            const style = getComputedStyle(ancestor);
            if (/(auto|scroll|overlay)/.test(style.overflowY)) {
              scrollAncestors.push({
                className: typeof ancestor.className === "string" ? ancestor.className : ancestor.tagName.toLowerCase(),
                scrollTop: ancestor.scrollTop,
                clientHeight: ancestor.clientHeight,
                scrollHeight: ancestor.scrollHeight,
                overflowY: style.overflowY,
                rect: (() => {
                  const box = ancestor.getBoundingClientRect();
                  return { x: box.x, y: box.y, width: box.width, height: box.height, top: box.top, bottom: box.bottom };
                })(),
              });
            }
          }
          const decodeResult = await Promise.race([
            imageElement.decode().then(() => ({ status: "resolved" as const })).catch((decodeError: unknown) => ({
              status: "rejected" as const,
              error: decodeError instanceof Error ? `${decodeError.name}: ${decodeError.message}` : String(decodeError),
            })),
            new Promise<{ status: "timeout" }>((resolve) => window.setTimeout(() => resolve({ status: "timeout" }), 1_000)),
          ]);
          return {
            alt: imageElement.alt,
            src: imageElement.getAttribute("src"),
            currentSrc: imageElement.currentSrc,
            loading: imageElement.loading,
            complete: imageElement.complete,
            naturalWidth: imageElement.naturalWidth,
            naturalHeight: imageElement.naturalHeight,
            rect: { x: imageRect.x, y: imageRect.y, width: imageRect.width, height: imageRect.height, top: imageRect.top, bottom: imageRect.bottom },
            scrollAncestors,
            decode: decodeResult,
          };
        });
        const relatedUrls = new Set([diagnostic.src, diagnostic.currentSrc]
          .filter((url): url is string => Boolean(url))
          .map((url) => new URL(url, page.url()).href));
        const relatedResponses = imageResponses.filter(({ url }) => relatedUrls.has(url));
        const relatedFailures = failedImageRequests.filter(({ url }) => relatedUrls.has(url));
        throw new Error(
          `Image ${index} de Mon compte non chargée après défilement à ${viewport.name}; ` +
          `état=${JSON.stringify(diagnostic)} réponses=${JSON.stringify(relatedResponses)} ` +
          `échecs=${JSON.stringify(relatedFailures)} assertion=${error instanceof Error ? error.message : String(error)}`,
        );
      }
      await Promise.all(imageResponseHeaderTasks);
    }
    await scrollContainers.evaluateAll((elements, scrollTops: number[]) => {
      elements.forEach((element, index) => {
        element.scrollTop = scrollTops[index] ?? 0;
      });
    }, initialScrollTops);
    await page.evaluate((scrollY) => window.scrollTo(0, scrollY), initialWindowScrollY);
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
            name: [
              "account-user-avatar.png",
              "account-envelope.png",
              "account-calendar.png",
              "account-edit.png",
              "account-activity.png",
            ]
              .find((name) => source.includes(name)),
            loading,
          }))
          .filter((image): image is { name: string; loading: "eager" | "lazy" } => image.name !== undefined),
        currentStreakIcons: [...document.querySelectorAll<HTMLImageElement>(".skuup-secondary-account img")]
          .filter((image) => decodeURIComponent(image.getAttribute("src") ?? "").includes("trending-up.png"))
          .map((image) => ({ loading: image.loading, inFacts: Boolean(image.closest(".skuup-account-facts")), owner: image.closest(".skuup-account-facts > div")?.textContent?.trim() ?? image.closest(".skuup-account-stat-list li")?.textContent?.trim() ?? null })),
        extensionLinkIconLoading: document.querySelector<HTMLImageElement>(".skuup-account-extension-link img")?.loading ?? null,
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
    expect(
      measurements.accountImages.filter((image) => image.source.includes("/assets/dashboard/icons/card-stack-128.webp")),
      JSON.stringify(measurements.accountImages),
    ).toHaveLength(1);
    expect(measurements.priorityAccountImages.map((image) => image.name).sort()).toEqual([
      "account-activity.png", "account-calendar.png", "account-edit.png", "account-envelope.png", "account-user-avatar.png",
    ]);
    expect(measurements.priorityAccountImages.every((image) => image.loading === "eager"), JSON.stringify(measurements.priorityAccountImages)).toBe(true);
    expect(measurements.currentStreakIcons.find((image) => image.inFacts)?.loading, JSON.stringify(measurements.currentStreakIcons)).toBe("eager");
    expect(measurements.extensionLinkIconLoading).toBe("eager");
    expect(measurements.priorityAccountImages.every((image) => image.name !== undefined), JSON.stringify(measurements.priorityAccountImages)).toBe(true);
    expect(measurements.accountImages.some((image) => image.loading === "lazy")).toBe(true);
    const directCompactImageResponses = imageResponses.filter(({ url }) => url.includes("/assets/dashboard/icons/rendered/account-"));
    expect(directCompactImageResponses).toHaveLength(5);
    expect(directCompactImageResponses.every(({ status }) => status === 200), JSON.stringify(directCompactImageResponses)).toBe(true);
    const directCardStackImageResponses = imageResponses.filter(({ url }) => url.includes("/assets/dashboard/icons/card-stack-128.webp"));
    expect(directCardStackImageResponses).toHaveLength(1);
    expect(directCardStackImageResponses[0]).toMatchObject({ status: 200, contentType: expect.stringContaining("image/webp") });
    const optimizedImageSources = imageResponses
      .filter(({ url }) => url.includes("/_next/image"))
      .map(({ url }) => decodeURIComponent(new URL(url).searchParams.get("url") ?? ""));
    expect(optimizedImageSources.some((source) => source.includes("/icons/rendered/account-"))).toBe(false);
    const failedOptimizedImageSources = failedImageRequests
      .filter(({ url }) => url.includes("/_next/image"))
      .map(({ url }) => decodeURIComponent(new URL(url).searchParams.get("url") ?? ""));
    expect(failedOptimizedImageSources.some((source) => source.includes("/icons/rendered/account-"))).toBe(false);
    expect(failedImageRequests.filter(({ url }) => url.includes("/assets/dashboard/icons/rendered/account-"))).toEqual([]);
    expect(measurements.accountScroll.filter((item) => item?.selector !== ".skuup-account-stat-list").every((item) => item !== null && item.scrollHeight <= item.clientHeight)).toBe(true);
    expect(measurements.accountScroll.find((item) => item?.selector === ".skuup-account-stat-list")?.overflowY).toBe("auto");
    expect(
      measurements.panelsUseSharedTokens.every((panel) => panel.sharedPanelClass && panel.borderRadius === panel.sharedBorderRadius && panel.padding === panel.sharedPadding && panel.background === panel.sharedBackground),
      JSON.stringify(measurements.panelsUseSharedTokens),
    ).toBe(true);
    testInfo.attach("image-network.json", { body: JSON.stringify({ imageResponses, failedImageRequests }, null, 2), contentType: "application/json" });
    await page.screenshot({ path: testInfo.outputPath(`account-${viewport.name}.png`), fullPage: true });
    testInfo.attach("layout-measurements.json", { body: JSON.stringify(measurements, null, 2), contentType: "application/json" });
  });
}
