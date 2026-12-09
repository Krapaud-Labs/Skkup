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
}

test("valide le règlement dashboard français et sa clause extension", async ({
  page,
}) => {
  await openPage(page, "fr");
  await expect(
    page.getByRole("heading", { name: "Document du règlement" }),
  ).toBeVisible();
  const contents = page.getByRole("navigation", { name: "Sommaire du règlement" });
  await expect(contents.getByRole("button")).toHaveCount(12);
  await contents.getByRole("button", { name: /Article 3\. Obtention des points et des tickets/ }).click();
  await expect(page.getByRole("heading", { name: /Article 3\. Obtention des points et des tickets/ })).toBeVisible();
  await expect(
    page.getByText("En version 1.0, seuls les visionnages actifs reconnus", {
      exact: false,
    }),
  ).toBeVisible();
});

test("valide le règlement dashboard anglais et les liens internes", async ({
  page,
}) => {
  await openPage(page, "en");
  await expect(page.getByRole("heading", { name: "Rules document" })).toBeVisible();
  const contents = page.getByRole("navigation", { name: "Rules table of contents" });
  await expect(contents.getByRole("button")).toHaveCount(12);
  await contents.getByRole("button", { name: /Article 3\. Earning points and tickets/ }).click();
  await expect(page.getByRole("heading", { name: /Article 3\. Earning points and tickets/ })).toBeVisible();
  await expect(
    page.getByText("In version 1.0, only active viewing recognised", { exact: false }),
  ).toBeVisible();
});
