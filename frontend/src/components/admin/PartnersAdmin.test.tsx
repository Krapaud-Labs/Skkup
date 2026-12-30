import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { PartnersAdmin } from "./PartnersAdmin";

const dashboardShellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");

const api = vi.hoisted(() => ({
  listerSponsors: vi.fn(),
  creerSponsor: vi.fn(),
  modifierSponsor: vi.fn(),
  supprimerSponsor: vi.fn(),
}));

vi.mock("@/components/admin/AdminSectionPage", () => ({ Shell: ({ children, title }: { children: React.ReactNode; title?: string }) => <><header className="skuup-viewer-topbar"><h1 className="skuup-viewer-topbar-title">{title}</h1></header><main>{children}</main></> }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/lib/admin", () => api);
vi.mock("@/lib/dashboard-notifications", () => ({ publierNotificationDashboard: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listerSponsors.mockResolvedValue([]);
  api.creerSponsor.mockResolvedValue({ id: "p1", nom: "Partenaire", logoUrl: null, publie: false, actif: true, _count: { lots: 0 } });
  api.modifierSponsor.mockResolvedValue({ id: "p1", nom: "Partenaire", logoUrl: null, publie: true, actif: true, _count: { lots: 0 } });
  api.supprimerSponsor.mockResolvedValue({ id: "p1", deleted: true, lotsDetached: 0 });
});

test("place le titre unique dans la topbar partagée, sans icône, et garde Ajouter dans la liste", async () => {
  render(<PartnersAdmin />);

  const pageTitle = await screen.findByRole("heading", { level: 1, name: "Partenaires" });
  expect(pageTitle.closest(".skuup-viewer-topbar")).not.toBeNull();
  expect(pageTitle.querySelector("svg")).toBeNull();
  expect(screen.getAllByRole("heading", { level: 1, name: "Partenaires" })).toHaveLength(1);
  expect(document.querySelector(".skuup-dashboard-page-title")).toBeNull();
  expect(dashboardShellCss).toContain(".skuup-viewer-topbar-title");
  expect(dashboardShellCss).toContain("var(--dashboard-topbar-title-size)");

  const listTitle = screen.getByRole("heading", { level: 2, name: "Liste des partenaires" });
  const listHeading = listTitle.parentElement;
  expect(listHeading).toBeTruthy();
  expect(within(listHeading as HTMLElement).getByRole("button", { name: "Ajouter un partenaire" })).toBeTruthy();
});

test("l’ajout ouvre le dialogue partagé et Annuler ferme sans créer", async () => {
  render(<PartnersAdmin />);
  await screen.findByText(/Aucun partenaire enregistré/);
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un partenaire" }));
  const dialog = screen.getByRole("dialog", { name: "Ajouter un partenaire" });
  expect(dialog.classList.contains("skuup-admin-modal")).toBe(true);
  for (const label of ["Nom du partenaire", "URL du logo (facultative)", "Site web HTTPS du partenaire (facultatif)"]) {
    expect(within(dialog).getByLabelText(label).classList.contains("skuup-admin-input")).toBe(true);
  }
  fireEvent.click(within(dialog).getAllByRole("button", { name: "Annuler" })[1]);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.creerSponsor).not.toHaveBeenCalled();
});

test("Escape ferme l’ajout et la soumission crée le brouillon", async () => {
  render(<PartnersAdmin />);
  await screen.findByText(/Aucun partenaire enregistré/);
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un partenaire" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.creerSponsor).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Ajouter un partenaire" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Nom du partenaire"), { target: { value: "Partenaire" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Créer comme brouillon" }));
  await waitFor(() => expect(api.creerSponsor).toHaveBeenCalledWith("Partenaire", undefined, undefined));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("garde la création invalide bloquée par le champ obligatoire", async () => {
  const user = userEvent.setup();
  render(<PartnersAdmin />);
  await user.click(await screen.findByRole("button", { name: "Ajouter un partenaire" }));
  const dialog = screen.getByRole("dialog", { name: "Ajouter un partenaire" });
  const name = within(dialog).getByLabelText("Nom du partenaire") as HTMLInputElement;

  await user.click(within(dialog).getByRole("button", { name: "Créer comme brouillon" }));

  expect(name.checkValidity()).toBe(false);
  expect(api.creerSponsor).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "Ajouter un partenaire" })).toBe(dialog);
});

test("enregistre le site web HTTPS facultatif lors de la création", async () => {
  const user = userEvent.setup();
  render(<PartnersAdmin />);
  await user.click(await screen.findByRole("button", { name: "Ajouter un partenaire" }));
  const dialog = screen.getByRole("dialog", { name: "Ajouter un partenaire" });
  await user.type(within(dialog).getByLabelText("Nom du partenaire"), "Partenaire web");
  await user.type(within(dialog).getByLabelText("Site web HTTPS du partenaire (facultatif)"), "https://example.com");
  await user.click(within(dialog).getByRole("button", { name: "Créer comme brouillon" }));

  await waitFor(() => expect(api.creerSponsor).toHaveBeenCalledWith("Partenaire web", undefined, "https://example.com"));
});

test("bloque le doublon pendant la création et garde le dialogue après un refus API", async () => {
  const user = userEvent.setup();
  let rejectCreate!: (reason: Error) => void;
  api.creerSponsor.mockReturnValueOnce(new Promise((_, reject) => { rejectCreate = reject; }));
  render(<PartnersAdmin />);
  await user.click(await screen.findByRole("button", { name: "Ajouter un partenaire" }));
  const dialog = screen.getByRole("dialog", { name: "Ajouter un partenaire" });
  await user.type(within(dialog).getByLabelText("Nom du partenaire"), "Partenaire en attente");
  const submit = within(dialog).getByRole("button", { name: "Créer comme brouillon" });
  await user.click(submit);

  expect((submit as HTMLButtonElement).disabled).toBe(true);
  expect(api.creerSponsor).toHaveBeenCalledTimes(1);
  rejectCreate(new Error("service indisponible"));

  expect(await within(dialog).findByRole("alert")).toBeTruthy();
  expect(within(dialog).getByLabelText("Nom du partenaire")).toHaveProperty("value", "Partenaire en attente");
  expect((submit as HTMLButtonElement).disabled).toBe(false);
});

test("l’édition ouvre le même dialogue avec les valeurs actuelles et enregistre la modification", async () => {
  const partenaire = { id: "p1", nom: "Partenaire initial", logoUrl: "https://example.com/logo.png", siteUrl: "https://example.com", publie: true, actif: true, _count: { lots: 1 } };
  api.listerSponsors.mockResolvedValueOnce([partenaire]);
  api.modifierSponsor.mockResolvedValueOnce({ ...partenaire, nom: "Partenaire corrigé" });
  const user = userEvent.setup();
  render(<PartnersAdmin />);

  await user.click(await screen.findByRole("button", { name: "Modifier" }));
  const dialog = screen.getByRole("dialog", { name: "Modifier" });
  expect(within(dialog).getByLabelText("Nom du partenaire")).toHaveProperty("value", "Partenaire initial");
  expect(within(dialog).getByLabelText("URL du logo (facultative)")).toHaveProperty("value", "https://example.com/logo.png");
  expect(within(dialog).getByLabelText("Site web HTTPS du partenaire (facultatif)")).toHaveProperty("value", "https://example.com");
  await user.clear(within(dialog).getByLabelText("Nom du partenaire"));
  await user.type(within(dialog).getByLabelText("Nom du partenaire"), "Partenaire corrigé");
  await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

  await waitFor(() => expect(api.modifierSponsor).toHaveBeenCalledWith("p1", { nom: "Partenaire corrigé", logoUrl: "https://example.com/logo.png", siteUrl: "https://example.com" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("heading", { name: "Partenaire corrigé" })).toBeTruthy();
});

test("la confirmation de suppression précise les lots conservés et Annuler ne supprime rien", async () => {
  api.listerSponsors.mockResolvedValueOnce([{ id: "p1", nom: "Partenaire", logoUrl: null, publie: true, actif: true, _count: { lots: 2 } }]);
  const user = userEvent.setup();
  render(<PartnersAdmin />);

  await user.click(await screen.findByRole("button", { name: "Supprimer" }));
  const dialog = screen.getByRole("dialog", { name: "Supprimer ce partenaire ?" });
  expect(within(dialog).getByText("Les 2 lots associés seront conservés et dissociés du partenaire. Le fournisseur enregistré sur chaque lot ne changera pas.")).toBeTruthy();
  await user.click(within(dialog).getByRole("button", { name: "Annuler" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.supprimerSponsor).not.toHaveBeenCalled();
});

test("Escape annule la confirmation de suppression sans appeler l’API", async () => {
  api.listerSponsors.mockResolvedValueOnce([{ id: "p1", nom: "Partenaire", logoUrl: null, publie: true, actif: true, _count: { lots: 0 } }]);
  const user = userEvent.setup();
  render(<PartnersAdmin />);

  const deleteTrigger = await screen.findByRole("button", { name: "Supprimer" });
  await user.click(deleteTrigger);
  expect(screen.getByRole("dialog", { name: "Supprimer ce partenaire ?" })).toBeTruthy();
  await user.keyboard("{Escape}");

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.activeElement).toBe(deleteTrigger);
  expect(api.supprimerSponsor).not.toHaveBeenCalled();
});

test("désactive la confirmation et refuse Escape tant que la suppression est en cours", async () => {
  api.listerSponsors.mockResolvedValueOnce([{ id: "p1", nom: "Partenaire", logoUrl: null, publie: false, actif: true, _count: { lots: 0 } }]);
  let resolveDelete!: (result: { id: string; deleted: true; lotsDetached: number }) => void;
  api.supprimerSponsor.mockReturnValueOnce(new Promise((resolve) => { resolveDelete = resolve; }));
  const user = userEvent.setup();
  render(<PartnersAdmin />);

  await user.click(await screen.findByRole("button", { name: "Supprimer" }));
  const dialog = screen.getByRole("dialog", { name: "Supprimer ce partenaire ?" });
  const confirm = within(dialog).getByRole("button", { name: "Supprimer définitivement" });
  await user.click(confirm);
  await waitFor(() => expect(api.supprimerSponsor).toHaveBeenCalledTimes(1));
  expect(confirm).toHaveProperty("disabled", true);
  expect(within(dialog).getByRole("button", { name: "Annuler" })).toHaveProperty("disabled", true);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("dialog", { name: "Supprimer ce partenaire ?" })).toBe(dialog);
  await user.click(confirm);
  expect(api.supprimerSponsor).toHaveBeenCalledTimes(1);

  resolveDelete({ id: "p1", deleted: true, lotsDetached: 0 });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("confirme la suppression et retire le partenaire de la liste sans recharger", async () => {
  api.listerSponsors.mockResolvedValueOnce([{ id: "p1", nom: "Partenaire à retirer", logoUrl: null, publie: false, actif: true, _count: { lots: 0 } }]);
  const user = userEvent.setup();
  render(<PartnersAdmin />);

  await user.click(await screen.findByRole("button", { name: "Supprimer" }));
  const dialog = screen.getByRole("dialog", { name: "Supprimer ce partenaire ?" });
  await user.click(within(dialog).getByRole("button", { name: "Supprimer définitivement" }));

  await waitFor(() => expect(api.supprimerSponsor).toHaveBeenCalledWith("p1"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const addPartnerButton = screen.getByRole("button", { name: "Ajouter un partenaire" });
  await waitFor(() => expect(document.activeElement).toBe(addPartnerButton));
  expect(await screen.findByText(/Aucun partenaire enregistré/)).toBeTruthy();
  expect(screen.queryByText("Partenaire supprimé.")).toBeNull();
  expect(publierNotificationDashboard).toHaveBeenCalledWith("Partenaires", "Partenaire supprimé.", "success");
});

test("affiche des KPI exacts pour le catalogue, la publication et les lots", async () => {
  api.listerSponsors.mockResolvedValueOnce([
    { id: "p1", nom: "Partenaire publié 1", logoUrl: null, publie: true, actif: true, _count: { lots: 3 } },
    { id: "p2", nom: "Partenaire brouillon 1", logoUrl: null, publie: false, actif: true, _count: { lots: 2 } },
    { id: "p3", nom: "Partenaire publié 2", logoUrl: null, publie: true, actif: false, _count: { lots: 0 } },
    { id: "p4", nom: "Partenaire brouillon 2", logoUrl: null, publie: false, actif: false, _count: { lots: 0 } },
  ]);
  render(<PartnersAdmin />);

  const metrics = await screen.findByRole("region", { name: "Indicateurs des partenaires" });
  const expected = [
    ["Partenaires", "4"],
    ["En vitrine", "2"],
    ["Brouillons", "2"],
    ["Lots associés", "5"],
  ];
  for (const [label, value] of expected) {
    const card = within(metrics).getByText(label).closest("article");
    expect(card).toBeTruthy();
    expect(within(card as HTMLElement).getByText(value)).toBeTruthy();
  }
});

test("tronque visuellement un nom long sans perdre son libellé complet accessible", async () => {
  const nomComplet = "Partenaire " + "TrèsLongNom".repeat(13) + "ABCDEF";
  api.listerSponsors.mockResolvedValueOnce([
    { id: "p-long", nom: nomComplet, logoUrl: null, publie: true, actif: true, _count: { lots: 1 } },
  ]);
  render(<PartnersAdmin />);

  const heading = await screen.findByRole("heading", { name: nomComplet });
  expect(heading.textContent).toBe(nomComplet);
  expect(heading.getAttribute("title")).toBe(nomComplet);
});

test("rend la liste longue dans une région défilante et accessible au clavier", async () => {
  api.listerSponsors.mockResolvedValueOnce(Array.from({ length: 18 }, (_, index) => ({
    id: `p${index + 1}`,
    nom: `Partenaire ${index + 1}`,
    logoUrl: null,
    publie: index % 2 === 0,
    actif: true,
    _count: { lots: index % 3 },
  })));
  render(<PartnersAdmin />);

  const listRegion = await screen.findByRole("region", { name: "Défilement de la liste des partenaires" });
  expect(listRegion).toHaveProperty("tabIndex", 0);
  expect(within(listRegion).getByRole("list").querySelectorAll("li")).toHaveLength(18);
});

test("garde la confirmation ouverte lorsque l’API refuse la suppression", async () => {
  api.listerSponsors.mockResolvedValueOnce([{ id: "p1", nom: "Partenaire", logoUrl: null, publie: false, actif: true, _count: { lots: 0 } }]);
  api.supprimerSponsor.mockRejectedValueOnce(new Error("service indisponible"));
  const user = userEvent.setup();
  render(<PartnersAdmin />);

  await user.click(await screen.findByRole("button", { name: "Supprimer" }));
  const dialog = screen.getByRole("dialog", { name: "Supprimer ce partenaire ?" });
  await user.click(within(dialog).getByRole("button", { name: "Supprimer définitivement" }));

  expect(await within(dialog).findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("dialog", { name: "Supprimer ce partenaire ?" })).toBe(dialog);
  expect(screen.getByRole("heading", { name: "Partenaire" })).toBeTruthy();
});
