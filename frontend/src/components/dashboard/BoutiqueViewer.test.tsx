import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { DashboardToastHost } from "./DashboardToastHost";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const boutiqueCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/boutique/page.css"), "utf8");

const api = vi.hoisted(() => ({
  buy: vi.fn(), reveal: vi.fn(), catalog: vi.fn(),
}));
const session = vi.hoisted(() => ({
  langue: "fr" as "fr" | "en",
  profil: vi.fn(),
  history: vi.fn(),
}));

vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: session.langue }) }));
vi.mock("@/components/ui/SkkupIcon", () => ({ SkkupIcon: ({ name }: { name: string }) => <span aria-hidden="true" data-icon={name} /> }));
vi.mock("@/lib/dashboard", () => ({ recupererProfil: session.profil }));
vi.mock("@/lib/shop", () => ({
  acheterArticleBoutique: api.buy,
  listerArticlesBoutique: api.catalog,
  listerMesAchatsBoutique: session.history,
  revelerCodeAchatBoutique: api.reveal,
}));

import { BoutiqueViewer } from "./BoutiqueViewer";

function renderShopViewer() {
  return render(<><DashboardToastHost langue={session.langue} /><BoutiqueViewer /></>);
}

beforeEach(() => {
  vi.resetAllMocks();
  session.langue = "fr";
  session.profil.mockResolvedValue({ soldePoints: 500, role: "VIEWER" });
  session.history.mockResolvedValue({ purchases: [{ id: "purchase-1", itemType: "PROMO_CODE", itemName: "Code test", costPoints: 100, status: "READY_TO_REVEAL", createdAt: "2026-11-14T10:00:00.000Z" }], total: 1, page: 1, limit: 10 });
});

test("garde le titre du refus de profil en colonne sans modifier le titre Boutique normal", () => {
  expect(boutiqueCss).toContain(".skuup-secondary-shop.skuup-shop-profile-error > .skuup-shop-profile-error-title");
  expect(boutiqueCss).toContain("grid-template-columns: minmax(0, 1fr)");
  expect(boutiqueCss).toContain(".skuup-secondary-shop.skuup-shop-profile-error > .skuup-shop-profile-error-title > [role=\"alert\"]");
  expect(boutiqueCss).toContain(".skuup-secondary-shop.skuup-shop-profile-error > .skuup-shop-profile-error-title > .skuup-button");
  expect(boutiqueCss).toContain(".skuup-secondary-shop .skuup-secondary-page-title { display: flex;");
});

test("remplit la hauteur desktop et réserve les surfaces aux panneaux du catalogue et du détail", () => {
  const desktopRules = boutiqueCss.split("@media (min-width: 901px)")[1]?.split("@media")[0] ?? "";
  expect(desktopRules).toContain("grid-template-rows: minmax(0, 1fr) minmax(0, .62fr)");
  expect(desktopRules).toContain("align-content: stretch;");
  expect(boutiqueCss).not.toContain("27.5rem 16.25rem");
  expect(boutiqueCss).toContain(".skuup-secondary-shop > .skuup-shop-workspace {\n  border: 0;\n  border-radius: 0;\n  background: none;\n  background-image: none;\n  box-shadow: none;");
});

test("place le solde à droite du titre du catalogue sans déplacer son contenu", async () => {
  api.catalog.mockResolvedValue({ items: [], total: 0, page: 1, limit: 24 });
  const { container } = renderShopViewer();

  const title = await screen.findByRole("heading", { name: "Catalogue des bons numériques et codes promo" });
  const balance = screen.getByRole("region", { name: "Solde de points" });
  const heading = title.closest(".skuup-shop-catalog-heading");

  expect(heading?.contains(balance)).toBe(true);
  expect(balance.textContent).toContain("500");
  expect(balance.textContent).not.toContain("Solde de points");
  expect(container.querySelector(".skuup-shop-catalog > .skuup-shop-catalog-content")).not.toBeNull();
  expect(boutiqueCss).toContain("grid-template-columns: minmax(0, 1fr) auto;");
  expect(boutiqueCss).toContain(".skuup-secondary-shop .skuup-shop-catalog-content { min-block-size: 0; overflow: auto; }");
});

test("place détail et historique en colonne droite, le catalogue occupe la gauche et le solde est compact", () => {
  const desktopRules = boutiqueCss.split("@media (min-width: 901px)")[1]?.split("@media")[0] ?? "";
  expect(desktopRules).toContain("grid-column: 1 / -1; grid-row: 1 / -1");
  expect(desktopRules).toContain(".skuup-shop-detail { grid-column: 2; grid-row: 1; }");
  expect(desktopRules).toContain(".skuup-shop-history { grid-column: 2; grid-row: 2; }");
  expect(boutiqueCss).toContain("grid-template-columns: minmax(0, 1.6fr) minmax(19rem, .8fr)");
  expect(boutiqueCss).toContain(".skuup-secondary-shop .skuup-shop-catalog-balance {\n  min-block-size: 0;\n  gap: .45rem;\n  padding: 0;");
});

test("garde la pagination dans le scroll catalogue et le CTA détail hors du contenu défilant", async () => {
  api.catalog.mockResolvedValue({
    items: Array.from({ length: 24 }, (_, index) => ({
      id: `item-${index + 1}`,
      type: "GIFT_CARD" as const,
      nom: `Bon ${index + 1}`,
      description: "Récompense numérique",
      imageUrl: null,
      costPoints: 100,
      maxPerUser: 1,
      raffleId: null,
      availableQuantity: 2,
      remainingForUser: 1,
    })),
    total: 25,
    page: 1,
    limit: 24,
  });

  const { container } = renderShopViewer();
  const nextPage = await screen.findByRole("button", { name: "Suivante" });
  const exchange = await screen.findByRole("button", { name: "Échanger mes points" });
  const catalogViewport = container.querySelector(".skuup-shop-catalog-content");
  const detailViewport = container.querySelector(".skuup-shop-detail-scroll");

  expect(catalogViewport?.contains(nextPage)).toBe(true);
  expect(detailViewport?.contains(exchange)).toBe(false);
});

test("confine le layout mobile au viewport avec scrolls internes", () => {
  const mobileRules = boutiqueCss.split("@media (max-width: 900px)")[1];
  expect(mobileRules).toContain(".skuup-premium-dashboard-content:has(.skuup-secondary-shop) > .skuup-dashboard-page { display: grid; block-size: 100%;");
  expect(mobileRules).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-secondary-shop {\n    display: flex;");
  expect(mobileRules).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-secondary-shop > .skuup-shop-workspace {\n    display: grid;");
  expect(mobileRules).toContain("grid-template-rows: minmax(0, 1fr) minmax(0, .7fr);");
  expect(mobileRules).toContain("min-block-size: 0;");
  expect(mobileRules).toContain("overflow: hidden;");
  expect(mobileRules).not.toMatch(/\n\s*block-size:\s*0;/);
  expect(mobileRules).toContain(".skuup-shop-history { min-block-size: 0; flex: 1 1 0; overflow: hidden;");
});

test("fait revenir titre, date, coût, statut et action sur une colonne à 320px", () => {
  const narrowRules = boutiqueCss.split("@media (max-width: 360px)")[1];
  expect(narrowRules).toContain(".skuup-shop-purchase-main { grid-template-columns: minmax(0, 1fr);");
  expect(narrowRules).toContain(".skuup-shop-purchase-main h3 { overflow: visible;");
  expect(narrowRules).toContain(".skuup-shop-purchase-main p { overflow-wrap: anywhere;");
  expect(narrowRules).toContain(".skuup-shop-purchase-cost { grid-template-columns: minmax(0, 1fr);");
  expect(narrowRules).toContain(".skuup-shop-purchase-delivery { flex-wrap: wrap;");
});

test("attend le profil avant de charger catalogue et historique", async () => {
  let resolveProfile!: (profile: { soldePoints: number; role: "VIEWER" }) => void;
  session.profil.mockReturnValue(new Promise((resolve) => { resolveProfile = resolve; }));
  api.catalog.mockResolvedValue({ items: [], total: 0, page: 1, limit: 24 });
  renderShopViewer();

  await waitFor(() => expect(session.profil).toHaveBeenCalledOnce());
  expect(api.catalog).not.toHaveBeenCalled();
  expect(session.history).not.toHaveBeenCalled();

  resolveProfile({ soldePoints: 500, role: "VIEWER" });
  await waitFor(() => {
    expect(api.catalog).toHaveBeenCalledOnce();
    expect(session.history).toHaveBeenCalledOnce();
  });
});

test("ne recharge pas le profil boutique au changement de langue", async () => {
  api.catalog.mockResolvedValue({ items: [], total: 0, page: 1, limit: 24 });
  const rendu = renderShopViewer();
  await waitFor(() => expect(api.catalog).toHaveBeenCalledOnce());
  expect(session.profil).toHaveBeenCalled();
  expect(session.history).toHaveBeenCalled();
  const appelsProfilAvantLangue = session.profil.mock.calls.length;
  const appelsHistoriqueAvantLangue = session.history.mock.calls.length;

  session.langue = "en";
  rendu.rerender(<><DashboardToastHost langue="en" /><BoutiqueViewer /></>);

  expect(await screen.findByRole("heading", { name: "Purchase history" })).toBeDefined();
  expect(session.profil).toHaveBeenCalledTimes(appelsProfilAvantLangue);
  expect(api.catalog).toHaveBeenCalledOnce();
  expect(session.history).toHaveBeenCalledTimes(appelsHistoriqueAvantLangue);
});

test("remplace une image distante de catalogue et de détail en erreur par le pictogramme de catégorie", async () => {
  const imageUrl = "https://cdn.example.test/gift-card.png";
  api.catalog.mockResolvedValue({ items: [{ id: "item-image-error", type: "GIFT_CARD", nom: "Bon illustré", description: "Offre", imageUrl, costPoints: 100, maxPerUser: 1, raffleId: null, availableQuantity: 2, remainingForUser: 1 }], total: 1, page: 1, limit: 24 });
  const { container } = renderShopViewer();

  const card = await screen.findByRole("button", { name: "Sélectionner l’article: Bon illustré" });
  const cardImage = card.querySelector("img");
  expect(cardImage?.getAttribute("src")).toBe(imageUrl);
  fireEvent.error(cardImage!);

  await waitFor(() => {
    expect(card.querySelector(".skuup-shop-image-placeholder [data-icon='giftVoucher']")).not.toBeNull();
    expect(container.querySelector(".skuup-shop-detail-scroll .skuup-shop-image-placeholder [data-icon='giftVoucher']")).not.toBeNull();
  });
});

test("ouvre l’historique des achats dans une modale accessible depuis le CTA", async () => {
  const user = userEvent.setup();
  api.catalog.mockResolvedValue({ items: [], total: 0, page: 1, limit: 24 });
  renderShopViewer();
  await screen.findByRole("button", { name: "Afficher mon code" });
  const trigger = await screen.findByRole("button", { name: "Voir tout l’historique" });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Historique des achats" });
  expect(await within(dialog).findByText("Code test")).toBeTruthy();
  expect(within(dialog).getByRole("button", { name: "Afficher mon code" })).toBeTruthy();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Historique des achats" })).toBeNull());
  expect(document.activeElement).toBe(trigger);
});

test("restaure le focus au CTA boutique après fermeture de l’historique par le backdrop", async () => {
  const user = userEvent.setup();
  api.catalog.mockResolvedValue({ items: [], total: 0, page: 1, limit: 24 });
  renderShopViewer();
  await screen.findByRole("button", { name: "Afficher mon code" });
  const trigger = await screen.findByRole("button", { name: "Voir tout l’historique" });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Historique des achats" });
  const backdrop = dialog.closest(".skuup-viewer-dialog-backdrop");

  expect(backdrop).not.toBeNull();
  fireEvent.click(backdrop!);

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Historique des achats" })).toBeNull());
  expect(document.activeElement).toBe(trigger);
});

test("un Admin peut utiliser la boutique Viewer sans lien vers la gestion Admin", async () => {
  session.profil.mockResolvedValue({ soldePoints: 500, role: "ADMIN" });
  api.catalog.mockResolvedValue({ items: [{ id: "admin-shop-item", type: "GIFT_CARD", nom: "Bon Viewer", description: "Offre Viewer", imageUrl: null, costPoints: 100, maxPerUser: 1, raffleId: null, availableQuantity: 2, remainingForUser: 1 }], total: 1, page: 1, limit: 24 });
  renderShopViewer();

  expect(await screen.findByRole("heading", { name: "Bon Viewer" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Historique des achats" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: /boutique admin|admin shop/i })).toBeNull();
  expect(api.catalog).toHaveBeenCalled();
  expect(session.history).toHaveBeenCalled();
});

test("un profil indisponible ou sans rôle reste bloqué sans requêtes Viewer et peut être rechargé", async () => {
  session.profil
    .mockRejectedValueOnce(new Error("Profil indisponible"))
    .mockResolvedValueOnce({ soldePoints: 500 });
  renderShopViewer();

  expect((await screen.findByRole("alert")).textContent).toContain("Impossible de vérifier ton profil.");
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  await waitFor(() => expect(session.profil).toHaveBeenCalledTimes(2));
  expect((await screen.findByRole("alert")).textContent).toContain("Impossible de vérifier ton profil.");
  expect(api.catalog).not.toHaveBeenCalled();
  expect(session.history).not.toHaveBeenCalled();
});

test("confirme un achat puis révèle le code dans Mes achats", async () => {
  api.catalog.mockResolvedValue({ items: [{ id: "item-1", type: "PROMO_CODE", nom: "Code test", description: "Récompense numérique", imageUrl: null, costPoints: 100, maxPerUser: 1, raffleId: null, availableQuantity: 2, remainingForUser: 1 }], total: 1, page: 1, limit: 24 });
  api.buy.mockResolvedValue({ purchase: { id: "purchase-1", itemName: "Code test" }, soldePoints: 400 });
  api.reveal.mockResolvedValue({ code: "SECRET-ONLY-FOR-BUYER" });
  vi.stubGlobal("crypto", { randomUUID: () => "idempotency-1" });
  renderShopViewer();

  fireEvent.click(await screen.findByRole("button", { name: "Échanger mes points" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirmer l’achat" }));
  await waitFor(() => expect(api.buy).toHaveBeenCalledWith("item-1", "idempotency-1"));
  expect(await screen.findByText(/Achat confirmé/)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Afficher mon code" }));
  expect(await screen.findByText("SECRET-ONLY-FOR-BUYER")).toBeTruthy();
  expect(api.reveal).toHaveBeenCalledWith("purchase-1");
  vi.unstubAllGlobals();
});

test("garde les détails d’achat étroits lisibles sans révéler le code", async () => {
  const itemName = "Récompense numérique avec un titre long adapté au mobile étroit";
  api.catalog.mockResolvedValue({ items: [], total: 0, page: 1, limit: 24 });
  session.history.mockResolvedValue({ purchases: [{ id: "purchase-narrow", itemType: "PROMO_CODE", itemName, costPoints: 1250, status: "READY_TO_REVEAL", createdAt: "2026-11-14T10:00:00.000Z" }], total: 1, page: 1, limit: 10 });
  renderShopViewer();

  const title = await screen.findByRole("heading", { name: itemName });
  const purchase = title.closest("article");
  expect(purchase).toBeTruthy();
  expect(purchase?.querySelector("time")?.getAttribute("datetime")).toBe("2026-11-14T10:00:00.000Z");
  expect(within(purchase!).getByRole("button", { name: "Afficher mon code" })).toBeTruthy();
  expect(purchase?.textContent).not.toContain("SECRET-ONLY-FOR-BUYER");
});

test("garde le focus dans la confirmation pendant que l’achat est en attente", async () => {
  let terminerAchat!: (result: { purchase: { id: string; itemName: string }; soldePoints: number }) => void;
  api.catalog.mockResolvedValue({ items: [{ id: "item-pending", type: "GIFT_CARD", nom: "Bon en attente", description: "", imageUrl: null, costPoints: 100, maxPerUser: null, raffleId: null, availableQuantity: 2, remainingForUser: null }], total: 1, page: 1, limit: 24 });
  api.buy.mockReturnValue(new Promise((resolve) => { terminerAchat = resolve; }));
  vi.stubGlobal("crypto", { randomUUID: () => "idempotency-pending" });
  renderShopViewer();

  fireEvent.click(await screen.findByRole("button", { name: "Échanger mes points" }));
  const dialog = screen.getByRole("dialog");
  const confirmer = screen.getByRole("button", { name: "Confirmer l’achat" });
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Annuler" }));
  const fermer = screen.getByRole("button", { name: "Fermer la confirmation" });
  fermer.focus();
  fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(confirmer);
  fireEvent.keyDown(dialog, { key: "Tab" });
  expect(document.activeElement).toBe(fermer);
  fireEvent.click(confirmer);
  fireEvent.click(confirmer);

  await waitFor(() => expect(document.activeElement).toBe(dialog));
  expect((screen.getByRole("button", { name: "Validation…" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.keyDown(dialog, { key: "Tab" });
  expect(document.activeElement).toBe(dialog);
  fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(dialog);

  terminerAchat({ purchase: { id: "purchase-pending", itemName: "Bon en attente" }, soldePoints: 400 });
  expect(await screen.findByText(/Achat confirmé/)).toBeTruthy();
  vi.unstubAllGlobals();
});

test("conserve catalogue et achats confirmés lorsque leur actualisation échoue", async () => {
  api.catalog
    .mockResolvedValueOnce({ items: [{ id: "item-stale", type: "GIFT_CARD", nom: "Bon conservé", description: "Offre", imageUrl: null, costPoints: 100, maxPerUser: null, raffleId: null, availableQuantity: 2, remainingForUser: null }], total: 1, page: 1, limit: 24 })
    .mockRejectedValueOnce(new Error("Network unavailable"));
  session.history
    .mockResolvedValueOnce({ purchases: [{ id: "purchase-stale", itemType: "PROMO_CODE", itemName: "Achat conservé", costPoints: 100, status: "READY_TO_REVEAL", createdAt: "2026-11-14T10:00:00.000Z" }], total: 1, page: 1, limit: 10 })
    .mockRejectedValueOnce(new Error("Network unavailable"));
  renderShopViewer();

  expect(await screen.findByRole("heading", { name: "Bon conservé" })).toBeTruthy();
  expect(await screen.findByText("Achat conservé")).toBeTruthy();
  window.dispatchEvent(new Event("focus"));

  expect(screen.queryByText("Le dernier catalogue confirmé reste affiché, mais son actualisation a échoué.")).toBeNull();
  expect(screen.queryByText("Les derniers achats confirmés restent affichés, mais leur actualisation a échoué.")).toBeNull();
  expect((await screen.findAllByRole("button", { name: "Réessayer" })).length).toBeGreaterThan(0);
  expect(screen.getAllByText("Bon conservé")).toHaveLength(2);
  expect(screen.getByText("Achat conservé")).toBeTruthy();
});

test("masque les tickets de tirage du catalogue et ne déclenche pas d’achat", async () => {
  api.catalog.mockResolvedValue({ items: [{ id: "ticket-1", type: "RAFFLE_TICKET", nom: "Ticket du tirage", description: "Tirage ouvert", imageUrl: null, costPoints: 80, maxPerUser: 2, raffleId: "raffle-1", availableQuantity: null, remainingForUser: 2 }], total: 1, page: 1, limit: 24 });
  renderShopViewer();

  expect(await screen.findByText("Aucune récompense garantie n’est disponible pour le moment.")).toBeTruthy();
  expect(screen.queryByText("Ticket du tirage")).toBeNull();
  expect(screen.queryByRole("button", { name: "Échanger mes points" })).toBeNull();
  expect(api.buy).not.toHaveBeenCalled();
});

test("une offre numérique épuisée reste identifiable et ne peut pas être achetée", async () => {
  api.catalog.mockResolvedValue({ items: [{ id: "item-empty", type: "GIFT_CARD", nom: "Bon épuisé", description: "", imageUrl: null, costPoints: 80, maxPerUser: 2, raffleId: null, availableQuantity: 0, remainingForUser: 2 }], total: 1, page: 1, limit: 24 });
  renderShopViewer();

  const buyButton = await screen.findByRole("button", { name: "Échanger mes points" });
  expect((buyButton as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole("button", { name: /Bon épuisé/ }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(buyButton);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(api.buy).not.toHaveBeenCalled();
});
