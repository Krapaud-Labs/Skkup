import { expect, test } from "@playwright/test";

const card = {
  id: "qa-card",
  userId: "qa-user",
  streakPalier: 7,
  grattee: false,
  gainType: "POINTS",
  gainMontant: 25,
  createdAt: "2026-10-01T00:00:00.000Z",
  gratteeAt: null,
};
const profile = {
  id: "qa-user",
  email: "qa@example.test",
  pseudo: "qa-rewards",
  soldePoints: 100,
  streakActuel: 3,
  streakMax: 4,
  derniereVisiteAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  role: "VIEWER",
};

async function openPage(
  page: import("@playwright/test").Page,
  locale: "fr" | "en",
  cards: typeof card[] = [card],
  selectedCard: typeof card = card,
) {
  // Toute route backend non explicitement simulée reste bloquée pendant l'e2e.
  // Les fixtures propres à la page ci-dessous, enregistrées ensuite, prennent
  // priorité sur ce garde-fou.
  const bloquerRouteBackendNonFixture = (route: import("@playwright/test").Route) => {
    console.warn(`[e2e] Route backend bloquée sans fixture : ${route.request().method()} ${route.request().url()}`);
    return route.abort();
  };
  await page.route("http://localhost:3001/**", bloquerRouteBackendNonFixture);
  await page.route("http://127.0.0.1:3001/**", bloquerRouteBackendNonFixture);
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
  await page.route("**/me/scratch-cards", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(cards),
    }),
  );
  await page.route(`**/me/scratch-cards/${selectedCard.id}/prepare`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ carte: selectedCard }),
    }),
  );
  await page.route("**/me/raffle-tickets**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        tickets: [],
        page: 1,
        limit: 6,
        total: 0,
        totalPages: 1,
      }),
    }),
  );
  await page.route("**/viewer/announcements/unread-count", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        publishedCount: 0,
        readPublishedCount: 0,
        publishedSetFingerprint: "a".repeat(64),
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
  await page.addInitScript(
    (value) => localStorage.setItem("skkup-language", value),
    locale,
  );
  await page.goto("/dashboard/recompenses", { waitUntil: "domcontentloaded" });
}

test("valide le rendu fr, les filtres et le parcours de carte", async ({
  page,
}) => {
  await openPage(page, "fr");
  await page.route("**/me/scratch-cards/qa-card/scratch", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        carte: {
          ...card,
          grattee: true,
          gratteeAt: "2026-10-11T18:00:00.000Z",
        },
        ticketCree: false,
      }),
    }),
  );
  await expect(
    page.getByRole("heading", { name: "Récompenses" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Collection de cartes à gratter" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Détail d’une carte" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sélectionner Carte à gratter Classic 1 sur 1" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /historique/i })).toHaveCount(0);
  await page.getByRole("button", { name: "Gratter la carte" }).click();
  const modal = page.getByRole("dialog", { name: "Gratte pour découvrir" });
  await expect(modal).toBeVisible();
  await expect(modal.locator(".skuup-scratch-modal-reveal")).toContainText("+25 points");
  await page.getByRole("button", { name: "Gratter automatiquement" }).click();
  await expect(modal.locator(".skuup-scratch-modal-reveal")).toHaveAttribute("aria-hidden", "false");
  await expect(page.locator(".skuup-viewer-notification-toast")).toContainText("+25 points");
});

test("permet de sélectionner une carte et naviguer au clavier", async ({ page }) => {
  const premiumCard = {
    ...card,
    id: "qa-premium-card",
    streakPalier: 14,
    createdAt: "2026-10-02T00:00:00.000Z",
  };
  await openPage(page, "fr", [card, premiumCard]);

  const premiumSelector = page.getByRole("button", {
    name: "Sélectionner Carte à gratter Premium 1 sur 2",
  });
  await expect(premiumSelector).toBeVisible();
  await premiumSelector.press("Enter");
  await expect(page.getByText("Carte 1 sur 2")).toBeVisible();

  const next = page.getByRole("button", { name: "Carte suivante" });
  await next.press("Enter");
  await expect(page.getByText("Carte 2 sur 2")).toBeVisible();

  const previous = page.getByRole("button", { name: "Carte précédente" });
  await previous.press("Enter");
  await expect(page.getByText("Carte 1 sur 2")).toBeVisible();
});

test("annonce un gain Classic de ticket à gratter", async ({ page }) => {
  const scratchCard = { ...card, gainType: "SCRATCH_CARD", gainMontant: 1 };
  const bonusCard = { ...card, id: "qa-bonus-card", gainType: null, gainMontant: null };
  await openPage(page, "fr", [scratchCard], scratchCard);
  let chargementsCartes = 0;
  await page.route("**/me/scratch-cards", (route) => {
    chargementsCartes += 1;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(chargementsCartes === 1 ? [scratchCard] : [
        { ...scratchCard, grattee: true, gratteeAt: "2026-10-11T18:00:00.000Z" },
        bonusCard,
      ]),
    });
  });
  await page.route("**/me/scratch-cards/qa-card/scratch", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        carte: {
          ...scratchCard,
          grattee: true,
          gratteeAt: "2026-10-11T18:00:00.000Z",
        },
        ticketCree: false,
        carteAGratterCree: true,
      }),
    }),
  );

  await page.getByRole("button", { name: "Gratter la carte" }).click();
  const modal = page.getByRole("dialog", { name: "Gratte pour découvrir" });
  await expect(modal.locator(".skuup-scratch-modal-reveal")).toContainText("Carte à gratter");
  await page.getByRole("button", { name: "Gratter automatiquement" }).click();
  await expect(page.locator(".skuup-viewer-notification-toast")).toContainText("Carte à gratter");
  await expect(page.locator(".skuup-rewards-collection-scroll .skuup-scratch-card")).toHaveCount(1);
  await expect(page.locator(".skuup-secondary-kpi-strip")).toContainText("2 cartes");
});

test("aligne le masque et le gain dans les plaques Classic et Premium", async ({ page }, testInfo) => {
  for (const variant of [
    { tier: 7, amount: 15, filename: "classic" },
    { tier: 14, amount: 30, filename: "premium" },
  ] as const) {
    const selectedCard = {
      ...card,
      id: `qa-${variant.filename}-card`,
      streakPalier: variant.tier,
      gainMontant: variant.amount,
    };
    await openPage(page, "fr", [selectedCard], selectedCard);
    await page.route(`**/me/scratch-cards/${selectedCard.id}/scratch`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          carte: {
            ...selectedCard,
            grattee: true,
            gratteeAt: "2026-10-11T18:00:00.000Z",
          },
          ticketCree: false,
        }),
      }),
    );

    await page.getByRole("button", { name: "Gratter la carte" }).click();
    const modal = page.getByRole("dialog", { name: "Gratte pour découvrir" });
    const action = page.getByRole("button", { name: "Gratter automatiquement" });
    await expect(modal).toBeVisible();
    await expect(action).toBeEnabled();

    const ticket = modal.locator(".skuup-scratch-modal-card");
    const foil = modal.locator(".skuup-scratch-zone");
    await expect(ticket).toHaveAttribute("style", new RegExp(`scratch-ticket-${variant.filename}\\.png`));
    await expect(foil).toHaveAttribute("style", new RegExp(`scratch-ticket-${variant.filename}-foil-mask\\.png`));
    await expect(ticket).toHaveCSS("aspect-ratio", "1664 / 945");
    await page.screenshot({
      path: testInfo.outputPath(`scratch-mask-${variant.filename}.png`),
      fullPage: false,
    });

    await action.click();
    const reward = modal.locator(".skuup-scratch-modal-reveal span");
    await expect(reward).toHaveText(`+${variant.amount} points`);
    const rewardPlacement = await modal.evaluate((dialog) => {
      const ticket = dialog.querySelector(".skuup-scratch-modal-card");
      const rewardText = dialog.querySelector(".skuup-scratch-modal-reveal span");
      if (!ticket || !rewardText) throw new Error("Ticket ou gain révélé absent");
      const ticketRect = ticket.getBoundingClientRect();
      const rewardRect = rewardText.getBoundingClientRect();
      const plaque = {
        left: ticketRect.left + ticketRect.width * (656 / 1664),
        right: ticketRect.left + ticketRect.width * (1351 / 1664),
        top: ticketRect.top + ticketRect.height * (370 / 945),
        bottom: ticketRect.top + ticketRect.height * (593 / 945),
      };
      return {
        centerOffsetX: Math.abs(rewardRect.left + rewardRect.width / 2 - (plaque.left + plaque.right) / 2),
        centerOffsetY: Math.abs(rewardRect.top + rewardRect.height / 2 - (plaque.top + plaque.bottom) / 2),
        insidePlaque: rewardRect.left >= plaque.left && rewardRect.right <= plaque.right && rewardRect.top >= plaque.top && rewardRect.bottom <= plaque.bottom,
      };
    });
    expect(rewardPlacement.centerOffsetX).toBeLessThanOrEqual(1);
    expect(rewardPlacement.centerOffsetY).toBeLessThanOrEqual(1);
    expect(rewardPlacement.insidePlaque).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`scratch-reveal-${variant.filename}.png`),
      fullPage: false,
    });
  }
});

test("contient le libellé Ticket de tirage dans la plaque Premium et garde le rendu Classic", async ({ page }, testInfo) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    await page.setViewportSize(viewport);
    for (const variant of [
      { tier: 7, filename: "classic", gainType: "POINTS", gainMontant: 15, expected: "+15 points" },
      { tier: 14, filename: "premium", gainType: "TICKET", gainMontant: 1, expected: "Ticket de tirage" },
    ] as const) {
      const selectedCard = {
        ...card,
        id: `qa-${variant.filename}-${viewport.width}`,
        streakPalier: variant.tier,
        gainType: variant.gainType,
        gainMontant: variant.gainMontant,
      };
      await openPage(page, "fr", [selectedCard], selectedCard);
      await page.route(`**/me/scratch-cards/${selectedCard.id}/scratch`, (route) => route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ carte: { ...selectedCard, grattee: true, gratteeAt: "2026-10-11T18:00:00.000Z" }, ticketCree: variant.gainType === "TICKET" }),
      }));

      await page.getByRole("button", { name: "Gratter la carte" }).click();
      const modal = page.getByRole("dialog", { name: "Gratte pour découvrir" });
      await expect(modal).toBeVisible();
      await page.getByRole("button", { name: "Gratter automatiquement" }).click();
      const reward = modal.locator(".skuup-scratch-modal-reveal span");
      await expect(modal.locator(".skuup-scratch-modal-reveal")).toHaveAttribute("aria-hidden", "false");
      await expect(reward).toHaveText(variant.expected);
      const placement = await modal.evaluate((dialog) => {
        const ticket = dialog.querySelector(".skuup-scratch-modal-card");
        const text = dialog.querySelector(".skuup-scratch-modal-reveal span");
        if (!ticket || !text) throw new Error("Carte ou libellé révélé absent");
        const ticketRect = ticket.getBoundingClientRect();
        const textRect = text.getBoundingClientRect();
        const plaque = {
          left: ticketRect.left + ticketRect.width * (656 / 1664),
          right: ticketRect.left + ticketRect.width * (1351 / 1664),
          top: ticketRect.top + ticketRect.height * (370 / 945),
          bottom: ticketRect.top + ticketRect.height * (593 / 945),
        };
        return {
          text: text.textContent,
          textWidth: textRect.width,
          textHeight: textRect.height,
          insidePlaque: textRect.left >= plaque.left && textRect.right <= plaque.right && textRect.top >= plaque.top && textRect.bottom <= plaque.bottom,
        };
      });
      expect(placement.text).toBe(variant.expected);
      expect(placement.textWidth).toBeGreaterThan(0);
      expect(placement.textHeight).toBeGreaterThan(0);
      expect(placement.insidePlaque).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`scratch-${variant.filename}-${viewport.width}x${viewport.height}.png`), fullPage: false });
      await modal.locator(".skuup-scratch-modal-close").click();
    }
  }
});

test("aligne la collection sur le détail desktop sans perdre son scroll avec 18 cartes", async ({ page }) => {
  const cards = Array.from({ length: 18 }, (_, index) => ({
    ...card,
    id: `qa-card-${index + 1}`,
    streakPalier: index === 0 ? 7 : 0,
    gainMontant: 25 + index,
    createdAt: new Date(Date.UTC(2026, 9, index + 1)).toISOString(),
  }));
  await openPage(page, "fr", cards);
  await page.setViewportSize({ width: 1280, height: 720 });

  const collection = page.locator(".skuup-rewards-collection");
  const collectionScroll = page.locator(".skuup-rewards-collection-scroll");
  const selected = page.locator(".skuup-rewards-selected");
  await expect(collection).toBeVisible();
  await expect(selected).toBeVisible();

  const bottomDifference = await collection.evaluate((element) => {
    const collectionBottom = element.getBoundingClientRect().bottom;
    const selectedBottom = document
      .querySelector(".skuup-rewards-selected")
      ?.getBoundingClientRect().bottom;
    return Math.abs(collectionBottom - (selectedBottom ?? Number.NaN));
  });
  expect(bottomDifference).toBeLessThanOrEqual(1);

  const scrollMetrics = await collectionScroll.evaluate((element) => {
    const style = getComputedStyle(element);
    element.scrollTop = 300;
    return {
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      scrollTop: element.scrollTop,
      overflowY: style.overflowY,
    };
  });
  expect(scrollMetrics.overflowY).toBe("auto");
  expect(scrollMetrics.scrollHeight).toBeGreaterThan(scrollMetrics.clientHeight);
  expect(scrollMetrics.scrollTop).toBeGreaterThan(0);
});

test("valide le rendu anglais et le responsive mobile", async ({ page }) => {
  await openPage(page, "en");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "Rewards" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Scratch card collection" }),
  ).toBeVisible();
  await expect(page.getByText("Total collection")).toBeVisible();
  await expect(page.getByRole("button", { name: "Select Classic scratch card 1 of 1" })).toBeVisible();
  const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(documentWidth).toBeLessThanOrEqual(390);
  const scratchButton = page.getByRole("button", { name: "Scratch the card" });
  await scratchButton.scrollIntoViewIfNeeded();
  const receivesPointer = await scratchButton.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return hit === element || element.contains(hit);
  });
  expect(receivesPointer).toBe(true);
  await scratchButton.click();
  await expect(page.getByRole("dialog", { name: "Scratch to reveal" })).toBeVisible();
});
