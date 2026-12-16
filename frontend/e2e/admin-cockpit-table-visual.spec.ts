import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const profile = {
  id: "qa-admin-table",
  email: "admin-table@example.test",
  pseudo: "admin-table",
  soldePoints: 250,
  streakActuel: 4,
  streakMax: 8,
  derniereVisiteAt: null,
  createdAt: "2026-01-15T10:00:00.000Z",
  role: "ADMIN",
};

const summary = {
  counts: {
    openRaffles: 1,
    totalLots: 2,
    activeAnnouncements: 1,
    openFraudFlags: 1,
    activeContents: 1,
  },
  raffles: [{
    id: "raffle-qa",
    titre: "Tirage avec un intitulé particulièrement long qui doit rester sur une ligne",
    description: "Lot QA",
    dateTirage: "2026-10-20T18:00:00.000Z",
    statut: "OUVERT",
    _count: { tickets: 12 },
  }],
  lots: [],
  announcements: [],
  fraudFlags: [],
  contents: [],
  recentActivity: [],
};

test("keeps Admin cockpit table text aligned with shared Viewer typography", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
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
  await page.route("**/admin/dashboard/summary", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(summary),
  }));
  await page.route("**/viewer/announcements/unread-count**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ publishedCount: 0, readPublishedCount: 0, publishedSetFingerprint: "0".repeat(64) }),
  }));
  await page.route("**/viewer/announcements", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ items: [], nextCursor: null }),
  }));
  await page.addInitScript(() => localStorage.setItem("skkup-language", "fr"));
  await page.goto("/admin", { waitUntil: "domcontentloaded" });

  const rows = page.locator(".skuup-admin-main-cockpit .skuup-admin-home-list-row");
  const row = rows.first();
  await expect(row).toBeVisible();
  const measurements = await page.evaluate(() => {
    const root = document.querySelector(".skuup-admin-main-cockpit");
    const row = document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list-row");
    const title = row?.querySelector("span strong");
    const metadata = row?.querySelector("span small");
    const rootStyle = root ? getComputedStyle(root) : null;
    const titleStyle = title ? getComputedStyle(title) : null;
    const metadataStyle = metadata ? getComputedStyle(metadata) : null;
    const rowStyle = row ? getComputedStyle(row) : null;
    const bodyReference = document.createElement("span");
    bodyReference.style.fontSize = "var(--dashboard-type-body)";
    const denseReference = document.createElement("span");
    denseReference.style.fontSize = "var(--dashboard-font-size-body)";
    root?.append(bodyReference, denseReference);
    const bodyReferenceSize = getComputedStyle(bodyReference).fontSize;
    const denseReferenceSize = getComputedStyle(denseReference).fontSize;
    bodyReference.remove();
    denseReference.remove();
    return {
      route: location.pathname,
      viewport: { width: innerWidth, height: innerHeight },
      htmlFontSize: getComputedStyle(document.documentElement).fontSize,
      bodyFontSize: getComputedStyle(document.body).fontSize,
      titleFontSize: titleStyle?.fontSize,
      titleWhiteSpace: titleStyle?.whiteSpace,
      titleTextOverflow: titleStyle?.textOverflow,
      metadataFontSize: metadataStyle?.fontSize,
      metadataWhiteSpace: metadataStyle?.whiteSpace,
      rowHeight: row?.getBoundingClientRect().height,
      rowMinHeight: rowStyle?.minHeight,
      copyToken: rootStyle?.getPropertyValue("--admin-cockpit-copy-size").trim(),
      denseToken: rootStyle?.getPropertyValue("--admin-cockpit-dense-size").trim(),
      bodyReferenceSize,
      denseReferenceSize,
      documentWidth: document.documentElement.scrollWidth,
    };
  });
  console.log("Admin cockpit computed row metrics:", JSON.stringify(measurements));
  expect(measurements.titleFontSize).toBe(measurements.bodyReferenceSize);
  expect(measurements.titleWhiteSpace).toBe("nowrap");
  expect(measurements.titleTextOverflow).toBe("ellipsis");
  expect(measurements.metadataWhiteSpace).toBe("nowrap");
  expect(measurements.metadataFontSize).toBe(measurements.denseReferenceSize);
  expect(measurements.rowHeight).toBeLessThanOrEqual(64);
  expect(measurements.rowHeight).toBeGreaterThanOrEqual(52);
  expect(measurements.documentWidth).toBeLessThanOrEqual(measurements.viewport.width);

  const proofDir = resolve(process.cwd(), "../.codex/work-items/2026-12-15-dashboard-shared-tables/proofs");
  await mkdir(proofDir, { recursive: true });
  await page.screenshot({ path: resolve(proofDir, "continuation-admin-cockpit-1280x900.png"), fullPage: true });
  await writeFile(resolve(proofDir, "continuation-admin-cockpit-metrics.json"), `${JSON.stringify(measurements, null, 2)}\n`);

  await page.setViewportSize({ width: 1920, height: 953 });
  const chromeHeight = await page.evaluate(() => {
    const row = document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list-row");
    const list = document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list");
    return {
      viewport: { width: innerWidth, height: innerHeight },
      rowHeight: row?.getBoundingClientRect().height,
      rowFlex: row ? getComputedStyle(row).flex : null,
      rowMinHeight: row ? getComputedStyle(row).minHeight : null,
      listHeight: list?.getBoundingClientRect().height,
      listClientHeight: list?.clientHeight,
      listScrollHeight: list?.scrollHeight,
      documentWidth: document.documentElement.scrollWidth,
    };
  });
  expect(chromeHeight.rowHeight).toBe(52);
  expect(chromeHeight.rowFlex).toBe("0 0 52px");
  expect(chromeHeight.listHeight).toBeGreaterThan(chromeHeight.rowHeight ?? 0);
  expect(chromeHeight.documentWidth).toBeLessThanOrEqual(chromeHeight.viewport.width);
  await page.screenshot({ path: resolve(proofDir, "continuation-admin-cockpit-1920x953.png"), fullPage: true });
  await writeFile(resolve(proofDir, "continuation-admin-cockpit-1920x953-metrics.json"), `${JSON.stringify(chromeHeight, null, 2)}\n`);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => ({
    viewportWidth: innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    hasTitle: Boolean(document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list-row strong")),
    hasMetadata: Boolean(document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list-row small")),
    rowHeight: document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list-row")?.getBoundingClientRect().height,
  }));
  expect(mobile.documentWidth).toBeLessThanOrEqual(mobile.viewportWidth);
  expect(mobile.hasTitle).toBe(true);
  expect(mobile.hasMetadata).toBe(true);
  const mobileTypography = await page.evaluate(() => {
    const title = document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list-row strong");
    const metadata = document.querySelector(".skuup-admin-main-cockpit .skuup-admin-home-list-row small");
    return {
      titleFontSize: title ? getComputedStyle(title).fontSize : null,
      titleWhiteSpace: title ? getComputedStyle(title).whiteSpace : null,
      metadataFontSize: metadata ? getComputedStyle(metadata).fontSize : null,
      metadataWhiteSpace: metadata ? getComputedStyle(metadata).whiteSpace : null,
    };
  });
  expect(mobileTypography.titleFontSize).toBe("16px");
  expect(mobileTypography.titleWhiteSpace).toBe("nowrap");
  expect(mobileTypography.metadataFontSize).toBe("14px");
  expect(mobileTypography.metadataWhiteSpace).toBe("nowrap");
  await page.screenshot({ path: resolve(proofDir, "continuation-admin-cockpit-390x844.png"), fullPage: true });
  await writeFile(resolve(proofDir, "continuation-admin-cockpit-mobile-metrics.json"), `${JSON.stringify({ ...mobileTypography, viewportWidth: mobile.viewportWidth, documentWidth: mobile.documentWidth }, null, 2)}\n`);
});
