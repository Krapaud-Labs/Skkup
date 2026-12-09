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
  await page.route("**/auth/password", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    }),
  );
  await page.addInitScript(
    (value) => localStorage.setItem("skkup-language", value),
    locale,
  );
  await page.goto("/dashboard/compte", { waitUntil: "domcontentloaded" });
}

test("valide le compte français et le lien extension", async ({ page }) => {
  await openPage(page, "fr");
  await expect(page.getByRole("heading", { name: "Mon compte" })).toBeVisible();
  await expect(page.getByText("qa-account@example.test")).toBeVisible();
  await expect(page.getByText("Gérer l’extension", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Gérer" }),
  ).toHaveAttribute("href", "/dashboard/extension");
});

test("place le séparateur de profil dans le gap partagé calculé", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openPage(page, "fr");
  const profile = page.locator(".skuup-account-profile-hero");
  await expect(profile.getByRole("heading", { name: "Profil" })).toBeVisible();
  const computed = await profile.evaluate((hero) => {
    const avatar = hero.querySelector(".skuup-account-avatar");
    if (!avatar) throw new Error("Avatar du profil absent");
    const heroStyle = getComputedStyle(hero);
    const dividerStyle = getComputedStyle(avatar, "::after");
    return {
      columnGap: heroStyle.columnGap,
      dividerInset: dividerStyle.insetInlineEnd,
      dividerBlockStart: dividerStyle.insetBlockStart,
      dividerBlockEnd: dividerStyle.insetBlockEnd,
    };
  });
  expect(computed).toEqual({
    columnGap: "16px",
    dividerInset: "-8px",
    dividerBlockStart: "0px",
    dividerBlockEnd: "0px",
  });
});

test("valide le compte anglais et le formulaire de sécurité", async ({
  page,
}) => {
  await openPage(page, "en");
  await expect(page.getByRole("heading", { name: "My account" })).toBeVisible();
  await expect(page.getByText("Manage the extension", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage" })).toHaveAttribute(
    "href",
    "/dashboard/extension",
  );
  await expect(
    page.getByRole("heading", { name: "Account security" }),
  ).toBeVisible();
  await page.getByLabel("Current password").fill("CurrentPassword123!");
  await page.getByLabel("New password", { exact: true }).fill("NewPassword123!");
  await page.getByLabel("Confirm new password").fill("DifferentPassword123!");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("The two new passwords do not match.", { exact: true })).toBeVisible();
  await page.getByLabel("Confirm new password").fill("NewPassword123!");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page).toHaveURL(/\/connexion\?motDePasseChange=1$/);
});
