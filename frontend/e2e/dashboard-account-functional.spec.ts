import { expect, test } from "@playwright/test";

const profile = {
  id: "qa-account",
  email: "qa-account@example.test",
  pseudo: "qa-account",
  soldePoints: 120,
  streakActuel: 4,
  streakMax: 7,
  derniereVisiteAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  role: "VIEWER",
};

async function openPage(
  page: import("@playwright/test").Page,
  locale: "fr" | "en",
): Promise<string[]> {
  const passwordRequestMethods: string[] = [];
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
  await page.route("**/auth/referral-code", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ codeParrainage: "QA123456" }),
    }),
  );
  await page.route("**/me/raffle-tickets", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        tickets: [],
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
      }),
    }),
  );
  await page.route("**/viewer/announcements", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [], nextCursor: null }),
    }),
  );
  await page.route("**/viewer/announcements/unread-count", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        publishedCount: 0,
        readPublishedCount: 0,
        publishedSetFingerprint:
          "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      }),
    }),
  );
  await page.route("**/auth/password", (route) => {
    passwordRequestMethods.push(route.request().method());
    return route.abort();
  });
  await page.addInitScript(
    (value) => localStorage.setItem("skkup-language", value),
    locale,
  );
  await page.goto("/dashboard/compte", { waitUntil: "domcontentloaded" });
  return passwordRequestMethods;
}

test("valide le compte français et le lien extension", async ({ page }) => {
  await openPage(page, "fr");
  await expect(page.getByRole("heading", { name: "Mon compte" })).toBeVisible();
  await expect(page.getByText("qa-account@example.test")).toBeVisible();
  await expect(page.getByText("Gérer l’extension Skkup", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Gérer" }),
  ).toHaveAttribute("href", "/dashboard/extension");
});

test("affiche le bloc profil et ses informations de compte", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openPage(page, "fr");
  const information = page.locator(".skuup-account-information");
  await expect(information.getByRole("heading", { name: "qa-account" })).toBeVisible();
  await expect(information.getByText("Adresse e-mail")).toBeVisible();
  await expect(information.getByText("Solde actuel de points")).toBeVisible();
  await expect(information.getByRole("button", { name: "Modifier mes informations" })).toBeVisible();
});

test("valide le compte anglais et le formulaire de sécurité", async ({
  page,
}) => {
  const passwordRequestMethods = await openPage(page, "en");
  await expect(page.getByRole("heading", { name: "My account" })).toBeVisible();
  await expect(page.getByText("Manage the Skkup extension", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage" })).toHaveAttribute(
    "href",
    "/dashboard/extension",
  );
  await page.getByRole("button", { name: "Edit account information" }).click();
  await page.getByRole("button", { name: "Password", exact: true }).click();
  await page.getByLabel("Current password").fill("CurrentPassword123!");
  await page.getByLabel("New password", { exact: true }).fill("NewPassword123!");
  await page.getByLabel("Confirm new password").fill("DifferentPassword123!");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The two new passwords do not match.", { exact: true })).toBeVisible();
  expect(passwordRequestMethods).not.toContain("PATCH");
});
