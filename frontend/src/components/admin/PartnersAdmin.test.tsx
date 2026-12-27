import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { PartnersAdmin } from "./PartnersAdmin";

const api = vi.hoisted(() => ({
  listerSponsors: vi.fn(),
  creerSponsor: vi.fn(),
  modifierSponsor: vi.fn(),
}));

vi.mock("@/components/admin/AdminSectionPage", () => ({ Shell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/admin/AdminPageHeader", () => ({ AdminPageHeader: ({ title, aside }: { title: string; aside?: React.ReactNode }) => <header><h1>{title}</h1>{aside}</header> }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/lib/admin", () => api);
vi.mock("@/lib/dashboard-notifications", () => ({ publierNotificationDashboard: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listerSponsors.mockResolvedValue([]);
  api.creerSponsor.mockResolvedValue({ id: "p1", nom: "Partenaire", logoUrl: null, publie: false, actif: true, _count: { lots: 0 } });
  api.modifierSponsor.mockResolvedValue({ id: "p1", nom: "Partenaire", logoUrl: null, publie: true, actif: true, _count: { lots: 0 } });
});

test("l’ajout ouvre le dialogue partagé et Annuler ferme sans créer", async () => {
  render(<PartnersAdmin />);
  await screen.findByText(/Aucun partenaire enregistré/);
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un partenaire" }));
  const dialog = screen.getByRole("dialog", { name: "Ajouter un partenaire" });
  expect(dialog.classList.contains("skuup-admin-modal")).toBe(true);
  for (const label of ["Nom du partenaire", "URL du logo (facultative)"]) {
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
  await waitFor(() => expect(api.creerSponsor).toHaveBeenCalledWith("Partenaire", undefined));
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
