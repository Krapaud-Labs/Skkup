import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { exerciseDialogKeyboard } from "@/test-utils/dialog-accessibility";
import { DashboardToastHost } from "@/components/dashboard/DashboardToastHost";

const api = vi.hoisted(() => ({ importCodes: vi.fn(), listItems: vi.fn(), listPurchases: vi.fn(), createItem: vi.fn(), modifyItem: vi.fn(), deactivateItem: vi.fn() }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/components/admin/AdminSectionPage", () => ({ Shell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/admin/AdminPageHeader", () => ({ AdminPageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock("@/lib/shop", () => ({
  creerArticleAdmin: api.createItem, desactiverArticleAdmin: api.deactivateItem, modifierArticleAdmin: api.modifyItem,
  importerCodesAdmin: api.importCodes,
  listerArticlesAdmin: api.listItems,
  listerAchatsAdmin: api.listPurchases,
}));

import { ShopAdminV3 } from "./ShopAdminV3";

const sharedAdminStyles = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);

const item = { id: "item-1", type: "PROMO_CODE", nom: "Code test", description: "", imageUrl: null, costPoints: 100, maxPerUser: 1, raffleId: null, active: true, availableCodeCount: 2 };
const emptyResult = { items: [], total: 0, page: 1, limit: 50 };
const emptyPurchases = { items: [], total: 0, page: 1, limit: 25 };

beforeEach(() => {
  vi.clearAllMocks();
  api.listItems.mockResolvedValue({ items: [item], total: 1, page: 1, limit: 50 });
  api.listPurchases.mockResolvedValue(emptyPurchases);
});

test("ouvre l’édition de l’article demandé par lien profond sans enregistrer", async () => {
  const target = { ...item, id: "lot-51", nom: "Lot exact", description: "Article demandé" };
  api.listItems
    .mockResolvedValueOnce({ items: [item], total: 51, page: 1, limit: 50 })
    .mockResolvedValueOnce({ items: [target], total: 51, page: 2, limit: 50 })
    .mockResolvedValue({ items: [target], total: 51, page: 2, limit: 50 });

  render(<ShopAdminV3 initialItemId="lot-51" />);

  const dialog = await screen.findByRole("dialog", { name: "Modifier" });
  expect(within(dialog).getByLabelText("Nom")).toHaveProperty("value", "Lot exact");
  expect(within(dialog).getByLabelText("Description")).toHaveProperty("value", "Article demandé");
  expect(api.listItems).toHaveBeenCalledWith(2, 50);
  expect(api.createItem).not.toHaveBeenCalled();
  expect(api.modifyItem).not.toHaveBeenCalled();
  expect(api.deactivateItem).not.toHaveBeenCalled();
});


test("la désactivation utilise une modal Skkup et Annuler n’appelle pas l’API", async () => {
  const user = userEvent.setup();
  render(<><DashboardToastHost langue="fr" /><ShopAdminV3 /></>);
  const trigger = await screen.findByRole("button", { name: "Désactiver" });
  await user.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "Confirmer la désactivation" });
  expect(dialog.textContent).toContain("Code test");
  expect(api.deactivateItem).not.toHaveBeenCalled();
  exerciseDialogKeyboard(dialog, trigger, within(dialog).getByRole("button", { name: "Annuler" }));
  expect(screen.queryByRole("dialog", { name: "Confirmer la désactivation" })).toBeNull();
  expect(api.deactivateItem).not.toHaveBeenCalled();
});

test("confirme la désactivation avec le même identifiant d’article", async () => {
  const user = userEvent.setup();
  api.deactivateItem.mockResolvedValue(undefined);
  render(<><DashboardToastHost langue="fr" /><ShopAdminV3 /></>);
  await user.click(await screen.findByRole("button", { name: "Désactiver" }));
  await user.click(await screen.findByRole("button", { name: "Désactiver l’article" }));
  await waitFor(() => expect(api.deactivateItem).toHaveBeenCalledWith("item-1"));
  expect(await screen.findByText("Article désactivé.")).toBeTruthy();
  await waitFor(() => expect(api.listItems).toHaveBeenCalledTimes(2));
});

test("bloque la création d’article tant que les champs obligatoires sont vides", async () => {
  const user = userEvent.setup();
  render(<ShopAdminV3 />);
  await user.click(await screen.findByRole("button", { name: "Ajouter un article" }));
  const dialog = screen.getByRole("dialog", { name: "Créer l’article" });
  const name = within(dialog).getByLabelText("Nom") as HTMLInputElement;

  await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

  expect(name.checkValidity()).toBe(false);
  expect(api.createItem).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "Créer l’article" })).toBe(dialog);
});

test("garde la création article en attente jusqu’au succès puis ferme le dialogue", async () => {
  const user = userEvent.setup();
  let resolveCreate!: () => void;
  api.createItem.mockReturnValueOnce(new Promise<void>((resolve) => { resolveCreate = resolve; }));
  render(<><DashboardToastHost langue="fr" /><ShopAdminV3 /></>);
  await user.click(await screen.findByRole("button", { name: "Ajouter un article" }));
  const dialog = screen.getByRole("dialog", { name: "Créer l’article" });
  await user.type(within(dialog).getByLabelText("Nom"), "Bon d’essai");
  await user.type(within(dialog).getByLabelText("Description"), "Récompense de test");
  const submit = within(dialog).getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement;
  await user.click(submit);

  expect(submit.disabled).toBe(true);
  expect(api.createItem).toHaveBeenCalledTimes(1);
  resolveCreate();

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Créer l’article" })).toBeNull());
  expect(await screen.findByText("Article enregistré.")).toBeTruthy();
});

test("garde le dialogue article après un refus API", async () => {
  const user = userEvent.setup();
  api.createItem.mockRejectedValueOnce(new Error("service indisponible"));
  render(<><DashboardToastHost langue="fr" /><ShopAdminV3 /></>);
  await user.click(await screen.findByRole("button", { name: "Ajouter un article" }));
  const dialog = screen.getByRole("dialog", { name: "Créer l’article" });
  await user.type(within(dialog).getByLabelText("Nom"), "Bon d’essai");
  await user.type(within(dialog).getByLabelText("Description"), "Récompense de test");
  await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

  expect(await screen.findByText("Enregistrement impossible.")).toBeTruthy();
  expect(screen.getByRole("dialog", { name: "Créer l’article" })).toBe(dialog);
  expect(within(dialog).getByLabelText("Nom")).toHaveProperty("value", "Bon d’essai");
});

test("garde la boutique canonique fermée sans identifiant de lot", async () => {
  render(<ShopAdminV3 />);
  await screen.findByRole("region", { name: "Catalogue numérique" });
  expect(screen.queryByRole("dialog", { name: "Modifier" })).toBeNull();
});

test("importe des codes et ne garde pas leur valeur dans l’interface Admin", async () => {
  api.importCodes.mockResolvedValue({ accepted: 1, rejected: 0 });
  render(<><DashboardToastHost langue="fr" /><ShopAdminV3 /></>);
  fireEvent.click(await screen.findByRole("button", { name: "Importer des codes" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "SECRET-ADMIN-CODE" } });
  fireEvent.click(screen.getByRole("button", { name: "Importer" }));

  await waitFor(() => expect(api.importCodes).toHaveBeenCalledWith("item-1", ["SECRET-ADMIN-CODE"]));
  const toast = await screen.findByRole("status");
  expect(document.body.textContent).not.toContain("SECRET-ADMIN-CODE");
  expect(toast.textContent).toContain("1 accepté");
});

test("bloque un import vide puis conserve le dialogue après un refus en attente", async () => {
  const user = userEvent.setup();
  let rejectImport!: (reason: Error) => void;
  api.importCodes.mockReturnValueOnce(new Promise((_, reject) => { rejectImport = reject; }));
  render(<><DashboardToastHost langue="fr" /><ShopAdminV3 /></>);
  await user.click(await screen.findByRole("button", { name: "Importer des codes" }));
  const dialog = screen.getByRole("dialog", { name: "Importer des codes" });
  const textarea = within(dialog).getByRole("textbox") as HTMLTextAreaElement;
  const submit = within(dialog).getByRole("button", { name: "Importer" }) as HTMLButtonElement;

  await user.click(submit);
  expect(textarea.checkValidity()).toBe(false);
  expect(api.importCodes).not.toHaveBeenCalled();

  await user.type(textarea, "CODE-TEST");
  await user.click(submit);
  expect(submit.disabled).toBe(true);
  expect(api.importCodes).toHaveBeenCalledTimes(1);
  rejectImport(new Error("service indisponible"));

  expect(await screen.findByText("Enregistrement impossible.")).toBeTruthy();
  expect(screen.getByRole("dialog", { name: "Importer des codes" })).toBe(dialog);
  expect(submit.disabled).toBe(false);
});

test("garde le focus dans le modal d’import et le rend au déclencheur", async () => {
  const user = userEvent.setup();
  render(<ShopAdminV3 />);
  const trigger = await screen.findByRole("button", { name: "Importer des codes" });
  await user.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "Importer des codes" });
  expect(dialog.classList.contains("skuup-admin-modal")).toBe(true);
  expect(dialog.parentElement?.classList.contains("skuup-admin-modal-backdrop")).toBe(true);
  const close = dialog.querySelector<HTMLButtonElement>(".skuup-shop-dialog-close");
  expect(close).toBeTruthy();

  exerciseDialogKeyboard(dialog, trigger, close!);
});

test("applique le thème Admin partagé aux dialogues d’article et d’import", () => {
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-shop-dialog\s*\{[^}]*inline-size:\s*min\(42rem, 100%\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-modal-title\s*,[^}]*font-size:\s*var\(--dashboard-modal-title-size\);/);
  expect(sharedAdminStyles).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-shop-form :is\(input:not\(\[type="checkbox"\]\), select, textarea\)\s*\{[^}]*background:\s*#100d1c;[^}]*color:\s*var\(--dashboard-ink\);/);
});

test("conserve les panneaux catalogue et achats quand les réponses API sont vides", async () => {
  api.listItems.mockResolvedValue(emptyResult);
  render(<ShopAdminV3 />);

  const catalog = await screen.findByRole("region", { name: "Catalogue numérique" });
  const purchases = await screen.findByRole("region", { name: "Achats récents" });
  expect(catalog.classList.contains("skuup-admin-shop-catalog")).toBe(true);
  expect(purchases.classList.contains("skuup-admin-shop-purchases")).toBe(true);
  expect(within(catalog).getByText("Aucun article dans le catalogue.")).toBeTruthy();
  expect(within(purchases).getByText("Aucun achat enregistré.")).toBeTruthy();
  expect(within(catalog).getByText("Aucun article dans le catalogue.").classList.contains("skuup-admin-shop-state-empty")).toBe(true);
  expect(within(purchases).getByText("Aucun achat enregistré.").classList.contains("skuup-admin-shop-state-empty")).toBe(true);
});
