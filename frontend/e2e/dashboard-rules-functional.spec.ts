import { expect, test } from "@playwright/test";

const profile = {
  id: "qa-rules",
  email: "qa-rules@example.test",
  pseudo: "qa-rules",
  soldePoints: 0,
  streakActuel: 0,
  streakMax: 0,
  derniereVisiteAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  role: "VIEWER",
};

async function openPage(
  page: import("@playwright/test").Page,
  locale: "fr" | "en",
) {
  await page.route("**/auth/session", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authentifie: true, profil: profile }),
    }),
  );
  await page.route("**/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(profile),
    }),
  );
  await page.addInitScript(
    (value) => localStorage.setItem("skkup-language", value),
    locale,
  );
  await page.goto("/dashboard/reglement", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    (expectedLocale) => document.documentElement.dataset.skkupLanguageReady === expectedLocale,
    locale,
  );
}

async function expectLegalNavigationLink(page: import("@playwright/test").Page, label: string) {
  const link = page.getByRole("link", { name: label });
  let openedMobileNavigation = false;
  if (!(await link.isVisible())) {
    await page.locator(".skuup-dashboard-mobile-navigation").evaluate((element) => {
      (element as HTMLDetailsElement).open = true;
    });
    openedMobileNavigation = true;
  }
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/dashboard/reglement");
  if (openedMobileNavigation) {
    await page.locator(".skuup-dashboard-mobile-navigation > summary").click();
  }
}

test("affiche les textes officiels français dans le dashboard viewer", async ({
  page,
}) => {
  await openPage(page, "fr");
  await expect(
    page.getByRole("heading", { name: "Règlement des récompenses" }),
  ).toBeVisible();
  await expectLegalNavigationLink(page, "Règlement & CGU");
  const documents = page.getByRole("navigation", { name: "Documents légaux" });
  const documentButtons = documents.getByRole("button");
  await expect(documentButtons).toHaveCount(2);
  for (const button of await documentButtons.all()) {
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(42);
    expect(box!.height).toBeLessThanOrEqual(52);
  }
  await expect(documents.getByRole("button", { name: "Règlement des récompenses" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Visionnage éligible" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "3. Visionnage éligible" })).toHaveCount(0);
  await expect(page.getByText(/Seul le visionnage volontaire et actif sur Twitch ou Kick/)).toBeVisible();
  const termsButton = documents.getByRole("button", { name: "Conditions générales d’utilisation" });
  await termsButton.click();
  await expect(termsButton).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Conditions générales d’utilisation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Objet, gratuité et financement du service" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "1. Objet, gratuité et financement du service" })).toHaveCount(0);
  await expect(page.getByText(/article 1 du règlement/)).toBeVisible();
  const content = page.locator(".skuup-reglement-article-content");
  await expect.poll(() => content.evaluate((panel) => panel.scrollHeight > panel.clientHeight)).toBe(true);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  const pageScrollBeforeDocumentScroll = await page.evaluate(() => window.scrollY);
  await content.evaluate((panel) => panel.scrollTo(0, panel.scrollHeight));
  await expect.poll(() => content.evaluate((panel) => panel.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollBeforeDocumentScroll);
  await expect(page.getByRole("heading", { name: "Conditions générales d’utilisation" })).toBeVisible();
});

test("garde les originaux français dans le dashboard anglais sans inventer de traduction", async ({
  page,
}) => {
  await openPage(page, "en");
  await expect(page.getByRole("heading", { name: "Règlement des récompenses" })).toBeVisible();
  await expectLegalNavigationLink(page, "Rules & Terms");
  const documents = page.getByRole("navigation", { name: "Legal documents" });
  const documentButtons = documents.getByRole("button");
  await expect(documentButtons).toHaveCount(2);
  for (const button of await documentButtons.all()) {
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(42);
    expect(box!.height).toBeLessThanOrEqual(52);
  }
  await expect(page.getByText("Original language: French")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Visionnage éligible" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "3. Visionnage éligible" })).toHaveCount(0);
  await documents.getByRole("button", { name: "Terms of Use" }).click();
  await expect(page.getByRole("heading", { name: "Conditions générales d’utilisation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Objet, gratuité et financement du service" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "1. Objet, gratuité et financement du service" })).toHaveCount(0);
});
