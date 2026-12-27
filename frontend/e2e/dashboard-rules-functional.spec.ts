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

test("affiche les textes officiels français dans le dashboard viewer", async ({
  page,
}) => {
  await openPage(page, "fr");
  await expect(
    page.getByRole("heading", { name: "Règlement des récompenses" }),
  ).toBeVisible();
  const documents = page.getByRole("navigation", { name: "Documents légaux" });
  await expect(documents.getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "3. Visionnage éligible" })).toBeVisible();
  await expect(page.getByText(/Seul le visionnage volontaire et actif sur Twitch ou Kick/)).toBeVisible();
  await documents.getByRole("button", { name: "Conditions générales d’utilisation" }).click();
  await expect(page.getByRole("heading", { name: "Conditions générales d’utilisation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "1. Objet, gratuité et financement du service" })).toBeVisible();
});

test("garde les originaux français dans le dashboard anglais sans inventer de traduction", async ({
  page,
}) => {
  await openPage(page, "en");
  await expect(page.getByRole("heading", { name: "Règlement des récompenses" })).toBeVisible();
  const documents = page.getByRole("navigation", { name: "Legal documents" });
  await expect(documents.getByRole("button")).toHaveCount(2);
  await expect(page.getByText("Original language: French")).toBeVisible();
  await expect(page.getByRole("heading", { name: "3. Visionnage éligible" })).toBeVisible();
  await documents.getByRole("button", { name: "Terms of Use" }).click();
  await expect(page.getByRole("heading", { name: "Conditions générales d’utilisation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "1. Objet, gratuité et financement du service" })).toBeVisible();
});
