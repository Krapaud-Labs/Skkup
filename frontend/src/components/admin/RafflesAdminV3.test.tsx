/* eslint-disable @next/next/no-img-element */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { exerciseDialogKeyboard } from "@/test-utils/dialog-accessibility";

const sharedAdminStyles = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);
const raffleRouteStyles = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/raffles/page.css"),
  "utf8",
);

const state = vi.hoisted(() => ({ langue: "fr" as "fr" | "en", ErreurApi: class extends Error { statut: number; constructor(message: string, statut: number) { super(message); this.statut = statut; } } }));
const api = vi.hoisted(() => ({ lister: vi.fn(), history: vi.fn(), draw: vi.fn(), create: vi.fn(), update: vi.fn(), closeDelivery: vi.fn() }));
const notification = vi.hoisted(() => vi.fn());

vi.mock("@/lib/admin", () => ({ listerTiragesAdmin: api.lister, historiqueTirage: api.history, executerTirage: api.draw, creerTirage: api.create, modifierTirage: api.update, cloturerRemiseGagnant: api.closeDelivery }));
vi.mock("@/lib/api", () => ({ ErreurApi: state.ErreurApi }));
vi.mock("@/lib/dashboard-notifications", () => ({ publierNotificationDashboard: notification }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: state.langue }) }));
vi.mock("@/components/admin/AdminSectionPage", () => ({ Shell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("next/image", () => ({ default: (props: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => { const { unoptimized, ...imageProps } = props; void unoptimized; return <img alt={imageProps.alt ?? ""} {...imageProps} />; } }));

import { RafflesAdminV3 } from "./RafflesAdminV3";

const raffle = {
  id: "raffle-1", titre: "Soirée finale", description: "Tirage partenaire", dateOuverture: "2026-01-01T10:00:00.000Z", dateTirage: "2026-01-02T20:00:00.000Z", statut: "OUVERT",
  randomnessProtocolVersion: "drand-quicknet-v1", engagementGraine: "commitment-sha256", drandChainHash: "quicknet-chain", drandRound: "123456", drandScheduledAt: "2026-01-02T20:15:00.000Z", participantsFrozenAt: "2026-01-02T20:00:00.000Z", empreinteParticipants: "participants-sha256", nombreParticipants: 12,
  lots: [{ id: "lot-1", nom: "Console", valeurEstimee: "499 €", quantite: 1, fournisseur: "Sponsor", imageUrl: null }], winners: [], audits: [], _count: { tickets: 12, winners: 0 },
};

test("étend le tableau dans la hauteur du panneau tout en gardant son scroll interne", () => {
  const desktopStyles = raffleRouteStyles.slice(raffleRouteStyles.indexOf("@media (min-width: 901px)"));
  expect(desktopStyles).toContain("grid-template-rows: auto auto minmax(0, 1fr);");
  expect(desktopStyles).toContain(".skuup-premium-admin-shell .skuup-raffle-admin-list {");
  expect(desktopStyles).toContain("flex: 1 1 0;\n    min-block-size: 0;\n    block-size: auto;");
  expect(desktopStyles).toContain(".skuup-premium-admin-shell .skuup-raffles-table-wrap {");
  expect(desktopStyles).toContain("flex: 1 1 0;\n    block-size: auto;\n    max-block-size: none;\n    min-block-size: 0;\n    overflow: auto;\n    overscroll-behavior: contain;");
  expect(desktopStyles).not.toContain("8 * 4.55rem");
});

test("conserve le pied des formulaires de tirage dans le dialogue scrollable", () => {
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-create-modal\s*\{[^}]*block-size:\s*var\(--dashboard-modal-max-block-size\);[^}]*grid-template-rows:\s*auto auto minmax\(0, 1fr\);[^}]*overflow:\s*hidden;/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-create-form\s*\{[^}]*min-block-size:\s*0;[^}]*overflow-y:\s*auto;[^}]*overscroll-behavior:\s*contain;/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-create-form \.skuup-admin-modal-actions\s*\{[^}]*position:\s*sticky;[^}]*inset-block-end:\s*0;/);
  expect(sharedAdminStyles).not.toContain("inset-block-end: -1.5rem;");
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-create-modal\s*\{[^}]*block-size:\s*var\(--dashboard-modal-max-block-size-compact\);/);
});

test("affiche un numéro métier séquentiel sans exposer l’identifiant technique", async () => {
  api.lister.mockResolvedValue([
    raffle,
    { ...raffle, id: "dashblocks_local_raffle_02", titre: "Tirage de printemps" },
  ]);
  render(<RafflesAdminV3 />);

  const rows = await screen.findAllByRole("row");
  expect(within(rows[1]).getAllByRole("cell")[0].textContent).toBe("#1");
  expect(within(rows[2]).getAllByRole("cell")[0].textContent).toBe("#2");
  expect(screen.queryByText(/dashblocks_local/)).toBeNull();
});

beforeEach(() => {
  state.langue = "fr";
  vi.clearAllMocks();
  notification.mockClear();
  api.lister.mockResolvedValue([raffle]);
  api.history.mockResolvedValue([]);
  api.draw.mockResolvedValue({ resultHash: "hash-real" });
  api.create.mockResolvedValue(undefined);
  api.closeDelivery.mockResolvedValue({ id: "winner-1", remiseClotureeAt: "2026-12-23T12:00:00.000Z" });
  api.update.mockImplementation(async (_id: string, value: { lots?: Array<Record<string, unknown>> }) => ({ ...raffle, ...value, lots: value.lots?.map((lot, index) => ({ id: `updated-${index}`, ...lot })) ?? raffle.lots }));
});

async function fillCreateRaffle(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  await user.type(within(dialog).getByLabelText("Titre"), "Tirage de test");
  await user.type(within(dialog).getByLabelText("Description"), "Description de test");
  await user.type(within(dialog).getByLabelText("Date d’ouverture"), "2026-12-27T18:00");
  await user.type(within(dialog).getByLabelText("Date du tirage"), "2026-12-28T18:00");
  await user.type(within(dialog).getByLabelText("Nom du lot"), "Lot de test");
  await user.type(within(dialog).getByLabelText("Valeur estimée"), "100");
  await user.type(within(dialog).getByLabelText("Fournisseur"), "Partenaire test");
}

test("affiche le manifeste backend drand-quicknet-v1 en lecture seule et sans saisie de graine", async () => {
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);

  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));

  expect(screen.getByText("Engagement SHA-256 du serveur").parentElement?.textContent).toContain("commitment-sha256");
  expect(screen.getByText("Ronde préengagée").parentElement?.textContent).toContain("123456");
  expect(screen.getByText("Empreinte des participants").parentElement?.textContent).toContain("participants-sha256");
  expect(screen.getByText("Participants").parentElement?.textContent).toContain("12");
  expect(screen.queryByLabelText(/graine|seed|entropie|entropy/i)).toBeNull();
});

test("présente un tirage historique sans manifeste drand comme ancien protocole", async () => {
  api.lister.mockResolvedValueOnce([{ ...raffle, randomnessProtocolVersion: null, engagementGraine: null, drandRound: null }]);
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);

  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));

  expect(screen.getByRole("status").textContent).toContain("Ancien tirage");
  expect((screen.getByRole("button", { name: "Tirage non exécutable" }) as HTMLButtonElement).disabled).toBe(true);
});

test("affiche l’attente du beacon sans gagnants ni nouvelle action de tirage", async () => {
  api.lister.mockResolvedValueOnce([{
    ...raffle,
    statut: "EN_ATTENTE_BEACON",
    participantsFrozenAt: "2026-01-02T20:00:00.000Z",
    nombreParticipants: 12,
    winners: [],
    _count: { tickets: 12, winners: 0 },
  }]);
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);

  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));

  expect(screen.getAllByText("En attente du beacon").length).toBeGreaterThan(0);
  expect(document.querySelector(".skuup-status-badge.skuup-raffle-status-beacon-pending")).not.toBeNull();
  expect(screen.getByText("Participations figées. Résultat en attente de vérification du beacon drand prévu.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Tirage non exécutable" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByRole("region", { name: "Remise des lots" })).toBeNull();
  expect(api.draw).not.toHaveBeenCalled();
});

test("affiche la ronde manquée comme état terminal sans gagnants", async () => {
  api.lister.mockResolvedValueOnce([{
    ...raffle,
    statut: "RONDE_MANQUEE",
    participantsFrozenAt: null,
    empreinteParticipants: null,
    nombreParticipants: null,
    winners: [],
    _count: { tickets: 12, winners: 0 },
  }]);
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);

  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));

  expect(screen.getAllByText("Ronde prévue manquée").length).toBeGreaterThan(0);
  expect(document.querySelector(".skuup-status-badge.skuup-raffle-status-beacon-missed")).not.toBeNull();
  expect(screen.getByText("Ronde drand prévue manquée. Aucun gagnant n’a été publié.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Tirage non exécutable" }) as HTMLButtonElement).disabled).toBe(true);
  expect(api.draw).not.toHaveBeenCalled();
});

test("bloque la création de tirage tant que le formulaire obligatoire est incomplet", async () => {
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Nouveau tirage" }));
  const dialog = screen.getByRole("dialog", { name: "Nouveau tirage" });
  const title = within(dialog).getByLabelText("Titre") as HTMLInputElement;

  await user.click(within(dialog).getByRole("button", { name: "Créer le tirage" }));

  expect(title.checkValidity()).toBe(false);
  expect(api.create).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "Nouveau tirage" })).toBe(dialog);
});

test("garde la création de tirage en attente puis confirme le succès", async () => {
  const user = userEvent.setup();
  let resolveCreate!: () => void;
  api.create.mockReturnValueOnce(new Promise<void>((resolve) => { resolveCreate = resolve; }));
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Nouveau tirage" }));
  const dialog = screen.getByRole("dialog", { name: "Nouveau tirage" });
  await fillCreateRaffle(user, dialog);
  const submit = within(dialog).getByRole("button", { name: "Créer le tirage" }) as HTMLButtonElement;
  await user.click(submit);

  expect(submit.disabled).toBe(true);
  expect(api.create).toHaveBeenCalledTimes(1);
  expect(Object.hasOwn(api.create.mock.calls[0][0] as object, "engagementGraine")).toBe(false);
  resolveCreate();

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Nouveau tirage" })).toBeNull());
  expect(notification).toHaveBeenCalledWith("Tirages", "Tirage créé.");
});

test("garde le formulaire de tirage ouvert et publie le refus API", async () => {
  const user = userEvent.setup();
  api.create.mockRejectedValueOnce(new Error("service indisponible"));
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Nouveau tirage" }));
  const dialog = screen.getByRole("dialog", { name: "Nouveau tirage" });
  await fillCreateRaffle(user, dialog);
  await user.click(within(dialog).getByRole("button", { name: "Créer le tirage" }));

  await waitFor(() => expect(notification).toHaveBeenCalledWith("Tirages", expect.any(String), "error"));
  expect(screen.getByRole("dialog", { name: "Nouveau tirage" })).toBe(dialog);
  expect(within(dialog).getByLabelText("Titre")).toHaveProperty("value", "Tirage de test");
});

test("l’admin peut confirmer la remise d’un gagnant après le tirage", async () => {
  const user = userEvent.setup();
  api.lister.mockResolvedValue([{ ...raffle, statut: "TIRE", _count: { tickets: 12, winners: 1 }, winners: [{ id: "winner-1", lot: { nom: "Console" }, remiseClotureeAt: null }] }]);
  render(<RafflesAdminV3 />);

  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));
  await user.click(screen.getByRole("button", { name: "Confirmer la remise" }));
  expect(screen.getByRole("dialog", { name: "Confirmer la remise du lot" })).toBeTruthy();
  expect(api.closeDelivery).not.toHaveBeenCalled();
  await user.click(within(screen.getByRole("dialog", { name: "Confirmer la remise du lot" })).getByRole("button", { name: /^Confirmer la remise$/ }));

  await waitFor(() => expect(api.closeDelivery).toHaveBeenCalledWith("winner-1"));
  expect(await screen.findByText(/Remis le/)).toBeTruthy();
});

test("désactive la remise pendant pending et conserve le dialogue après un refus API", async () => {
  const user = userEvent.setup();
  let rejectDelivery!: (reason: Error) => void;
  api.lister.mockResolvedValue([{ ...raffle, statut: "TIRE", _count: { tickets: 12, winners: 1 }, winners: [{ id: "winner-1", lot: { nom: "Console" }, remiseClotureeAt: null }] }]);
  api.closeDelivery.mockReturnValueOnce(new Promise((_, reject) => { rejectDelivery = reject; }));
  render(<RafflesAdminV3 />);

  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));
  await user.click(screen.getByRole("button", { name: "Confirmer la remise" }));
  const dialog = screen.getByRole("dialog", { name: "Confirmer la remise du lot" });
  const submit = within(dialog).getByRole("button", { name: "Confirmer la remise" }) as HTMLButtonElement;
  await user.click(submit);

  expect(submit.disabled).toBe(true);
  expect(api.closeDelivery).toHaveBeenCalledTimes(1);
  rejectDelivery(new Error("service indisponible"));

  await waitFor(() => expect(notification).toHaveBeenCalledWith("Tirages", expect.any(String), "error"));
  expect(screen.getByRole("dialog", { name: "Confirmer la remise du lot" })).toBe(dialog);
  expect(submit.disabled).toBe(false);
});

test("le détail Tirages conserve ses cartes responsives et empile les faits à 320 px", async () => {
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));

  const dialog = screen.getByRole("dialog");
  expect(dialog.classList.contains("skuup-raffle-admin-modal")).toBe(true);
  expect(dialog.querySelector(".skuup-raffle-prize-card")).toBeTruthy();
  expect(dialog.querySelector(".skuup-raffle-period-card")).toBeTruthy();
  expect(dialog.querySelector(".skuup-raffle-kpi-strip")).toBeTruthy();
  expect(dialog.querySelector(".skuup-raffle-steps")?.children).toHaveLength(3);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-detail-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.6fr\) minmax\(17rem, \.8fr\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-steps\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-admin-modal \.skuup-raffle-steps\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-raffle-admin-modal \.skuup-raffle-steps > span > small\s*\{[^}]*overflow-wrap:\s*normal;[^}]*word-break:\s*normal;[^}]*hyphens:\s*none;/);
  expect(sharedAdminStyles).toContain(".skuup-premium-admin-shell .skuup-admin-modal-title,");
  expect(sharedAdminStyles).toContain("font-size: var(--dashboard-modal-title-size);");
  expect(sharedAdminStyles).toContain("font-weight: 800;");
  expect(sharedAdminStyles).toContain(
    ".skuup-premium-admin-shell .skuup-raffle-fact-row > span {\n  display: grid;\n  min-width: 0;",
  );
  expect(sharedAdminStyles).toContain(
    "@media (max-width: 400px) {\n  .skuup-premium-admin-shell .skuup-raffle-admin-main {\n    padding: 3rem .75rem .75rem;",
  );
  expect(sharedAdminStyles).toContain(
    ".skuup-premium-admin-shell .skuup-raffle-fact-row {\n    grid-template-columns: minmax(0, 1fr);",
  );
  expect(sharedAdminStyles).toContain(
    ".skuup-premium-admin-shell .skuup-raffle-admin-main .skuup-raffle-section-heading > div {\n    flex: 1 1 100%;",
  );
  expect(sharedAdminStyles).toContain(
    ".skuup-premium-admin-shell .skuup-raffle-steps {\n    display: grid;\n    min-width: 0;\n    grid-template-columns: minmax(0, 1fr);",
  );
  expect(sharedAdminStyles).toContain(
    ".skuup-premium-admin-shell .skuup-raffle-steps > span > small {\n    grid-column: 2;\n    min-width: 0;\n    overflow-wrap: anywhere;",
  );
});

test("localise le cockpit tirages et formate les dates en anglais", async () => {
  state.langue = "en";
  render(<RafflesAdminV3 />);

  expect(await screen.findByText("Total draws")).toBeTruthy();
  expect(screen.getByLabelText("Search draws")).toBeTruthy();
  await userEvent.setup().click(screen.getByRole("button", { name: /Gérer|Manage/ }));
  expect(screen.getByText("Entry period")).toBeTruthy();
  expect(screen.getAllByText(/Jan 2, 2026/).length).toBeGreaterThan(0);
});

test("rend les PNG de validation et d’alerte selon l’état des prérequis", async () => {
  api.lister.mockResolvedValue([{ ...raffle, statut: "CLOTURE", lots: [] }]);
  const { container } = render(<RafflesAdminV3 />);

  await screen.findByRole("button", { name: /Gérer|Manage/ }).then((button) => userEvent.setup().click(button));
  const sourceOf = (image: HTMLImageElement | null) => {
    const renderedUrl = new URL(image?.getAttribute("src") ?? "", "http://localhost");
    const originalSource = renderedUrl.searchParams.get("url");
    return originalSource
      ? new URL(originalSource, "http://localhost").pathname
      : renderedUrl.pathname;
  };
  const iconSources = [...container.querySelectorAll<HTMLImageElement>("img.skuup-generated-icon")].map(sourceOf);
  expect(iconSources).toContain("/assets/dashboard/icons/check-status.png");
  expect(iconSources.filter((source) => source === "/assets/dashboard/icons/warning.png")).toHaveLength(2);
  expect(sourceOf(screen.getByRole("button", { name: /Voir l’annonce/ }).querySelector("img"))).toBe("/assets/dashboard/icons/external-link.png");
  expect(screen.queryByRole("button", { name: "Plus d’actions" })).toBeNull();
});

test("donne une hiérarchie de titre claire aux dialogues de création et édition", async () => {
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Nouveau tirage" }));
  const createHeading = screen.getByRole("heading", { name: "Nouveau tirage" });
  expect(createHeading.classList.contains("skuup-admin-modal-title")).toBe(true);
  await user.click(screen.getByRole("button", { name: "Fermer la création du tirage" }));
  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));
  await user.click(screen.getByRole("button", { name: "Modifier le tirage" }));
  expect(screen.getByRole("heading", { name: "Modifier le tirage" }).classList.contains("skuup-admin-modal-title")).toBe(true);
});

test("rend le focus au bouton Gérer après annulation ou fermeture de l’édition", async () => {
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  const manage = await screen.findByRole("button", { name: "Gérer" });

  await user.click(manage);
  await user.click(screen.getByRole("button", { name: "Modifier le tirage" }));
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  await waitFor(() => expect(document.activeElement).toBe(manage));

  await user.click(manage);
  await user.click(screen.getByRole("button", { name: "Modifier le tirage" }));
  await user.click(screen.getByRole("button", { name: "Fermer la modification du tirage" }));
  await waitFor(() => expect(document.activeElement).toBe(manage));
});

test("modifie le tirage ouvert et tous ses lots via la modale avec un popup de succès", async () => {
  const secondLot = { id: "lot-2", nom: "Casque", valeurEstimee: "199", quantite: 2, fournisseur: "Partenaire", sponsorId: "sponsor-2", imageUrl: "https://example.test/casque.png" };
  api.lister.mockResolvedValue([{ ...raffle, lots: [...raffle.lots, secondLot] }]);
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));
  await user.click(screen.getByRole("button", { name: "Modifier le tirage" }));
  const dialog = screen.getByRole("dialog", { name: "Modifier le tirage" });
  expect(screen.queryByRole("dialog", { name: /Gérer un tirage: Soirée finale/ })).toBeNull();
  expect(dialog.querySelectorAll("fieldset")).toHaveLength(2);
  await user.clear(screen.getByLabelText("Titre"));
  await user.type(screen.getByLabelText("Titre"), "Soirée mise à jour");
  await user.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));
  await waitFor(() => expect(api.update).toHaveBeenCalledWith("raffle-1", expect.objectContaining({ titre: "Soirée mise à jour", lots: expect.arrayContaining([expect.objectContaining({ nom: "Console" }), expect.objectContaining({ nom: "Casque", sponsorId: "sponsor-2", imageUrl: "https://example.test/casque.png" })]) })));
  expect(notification).toHaveBeenCalledWith("Tirages", "Tirage modifié.");
  expect(screen.queryByRole("dialog", { name: "Modifier le tirage" })).toBeNull();
  expect(screen.getByText("Soirée mise à jour")).toBeTruthy();
});

test("garde la modale ouverte et publie le refus de modification en popup", async () => {
  api.update.mockRejectedValue(new state.ErreurApi("Conflict", 409));
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));
  await user.click(screen.getByRole("button", { name: "Modifier le tirage" }));
  await user.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));
  expect(notification).toHaveBeenCalledWith("Tirages", "Conflict", "error");
  expect(screen.getByRole("dialog", { name: "Modifier le tirage" })).toBeTruthy();
});

test("filtre les tirages et conserve un état vide explicite", async () => {
  api.lister.mockResolvedValue([raffle, { ...raffle, id: "raffle-2", titre: "Autre tirage" }]);
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  const search = await screen.findByLabelText("Rechercher un tirage");
  await user.type(search, "inconnu");
  expect(screen.getAllByText("Aucun tirage ne correspond aux filtres.").length).toBeGreaterThan(0);
  expect(screen.queryByRole("cell", { name: raffle.titre })).toBeNull();
});

test("exécute un tirage ouvert avec le protocole préengagé sans entrée opérateur", async () => {
  const user = userEvent.setup();
  api.lister
    .mockResolvedValueOnce([raffle])
    .mockResolvedValueOnce([{ ...raffle, statut: "TIRE" }]);
  render(<RafflesAdminV3 />);
  const trigger = await screen.findByRole("button", { name: /Gérer|Manage/ });
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Exécuter le tirage vérifié" }));
  const confirmDialog = await screen.findByRole("dialog", { name: "Confirmer l’exécution du tirage" });
  const historyCallsBeforeDraw = api.history.mock.calls.length;
  expect(api.draw).not.toHaveBeenCalled();
  expect(within(confirmDialog).queryByLabelText(/graine|seed|entropie|entropy/i)).toBeNull();
  expect(screen.getByText("Le serveur vérifie la signature de la ronde prévue. Aucune graine ni entropie n’est saisie ici.")).toBeTruthy();
  expect(document.activeElement).toBe(within(confirmDialog).getByRole("button", { name: "Annuler" }));
  await user.click(within(confirmDialog).getByRole("button", { name: "Confirmer l’exécution" }));
  await waitFor(() => expect(api.draw).toHaveBeenCalledWith("raffle-1"));
  expect(notification).toHaveBeenCalledWith("Exécution du tirage", expect.stringContaining("Tirage exécuté"));
  await waitFor(() => expect(api.history.mock.calls.length).toBeGreaterThan(historyCallsBeforeDraw));
  expect(screen.getByText("Terminés").parentElement?.textContent).toContain("1");
});


test("annule la confirmation d’exécution sans appeler l’API", async () => {
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-modal-backdrop\.skuup-raffle-execution-confirm-backdrop\s*\{[^}]*z-index:\s*1210;/);
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  const trigger = await screen.findByRole("button", { name: /Gérer|Manage/ });
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Exécuter le tirage vérifié" }));
  await screen.findByRole("dialog", { name: "Confirmer l’exécution du tirage" });
  const executionTrigger = screen.getByRole("button", { name: "Exécuter le tirage vérifié" });
  expect(api.draw).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog", { name: "Confirmer l’exécution du tirage" })).toBeNull();
  expect(screen.getByRole("dialog", { name: /Gérer un tirage: Soirée finale/ })).toBeTruthy();
  expect(document.activeElement).toBe(executionTrigger);
  expect(api.draw).not.toHaveBeenCalled();
});

test("gère focus, tabulation et fermeture clavier dans le détail du tirage", async () => {
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  const trigger = await screen.findByRole("button", { name: /Gérer|Manage/ });
  await user.click(trigger);
  await screen.findByRole("heading", { name: "Soirée finale" });
  exerciseDialogKeyboard(
    screen.getByRole("dialog"),
    trigger,
    screen.getByRole("button", { name: "Fermer le détail du tirage" }),
  );
});

test("annonce explicitement une permission refusée par l’API", async () => {
  api.draw.mockRejectedValue(new state.ErreurApi("Forbidden", 403));
  const user = userEvent.setup();
  render(<RafflesAdminV3 />);
  await user.click(await screen.findByRole("button", { name: /Gérer|Manage/ }));
  await user.click(screen.getByRole("button", { name: "Exécuter le tirage vérifié" }));
  await user.click(await screen.findByRole("button", { name: "Confirmer l’exécution" }));
  expect(notification).toHaveBeenCalledWith("Tirages", expect.stringContaining("comptes autorisés"), "error");
});

test("expose le chargement API avant la liste", () => {
  api.lister.mockReturnValue(new Promise(() => undefined));
  render(<RafflesAdminV3 />);
  expect(screen.getByRole("status", { name: "Chargement des tirages" })).toBeTruthy();
  expect(screen.queryByText("Aucun tirage à piloter")).toBeNull();
});
