import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardToastHost } from "@/components/dashboard/DashboardToastHost";
import type { ReactNode } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { exerciseDialogKeyboard } from "@/test-utils/dialog-accessibility";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  summary: vi.fn(),
  update: vi.fn(),
  language: { value: "fr" as "fr" | "en" },
  ApiError: class extends Error {
    statut: number;
    constructor(message: string, statut: number) {
      super(message);
      this.statut = statut;
    }
  },
}));
vi.mock("@/lib/admin", () => ({
  listerUtilisateursAdmin: mocks.list,
  recupererResumeUtilisateursAdmin: mocks.summary,
  modifierStatutUtilisateurAdmin: mocks.update,
}));
vi.mock("@/components/admin/AdminSectionPage", () => ({
  Shell: ({ children, title }: { children: ReactNode; title?: string }) => (
    <main data-page-title={title}>{children}</main>
  ),
}));
vi.mock("@/lib/api", () => ({ ErreurApi: mocks.ApiError }));
vi.mock("@/components/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ langue: mocks.language.value }),
  traductions: { fr: { logout: "Déconnexion" }, en: { logout: "Log out" } },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/users",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { UsersAdminV3 } from "./UsersAdminV3";

const user = {
  id: "user-1",
  pseudo: "Alice",
  email: "alice@example.com",
  role: "VIEWER",
  actif: true,
  soldePoints: 42,
  streakActuel: 1,
  createdAt: "2026-10-01T08:00:00.000Z",
  _count: { watchSessions: 3, raffleTickets: 2, scratchCards: 4 },
};
const admin = { ...user, id: "user-2", pseudo: "NovaAdmin", role: "ADMIN", actif: false };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.language.value = "fr";
  mocks.list.mockResolvedValue([user, admin]);
  mocks.summary.mockResolvedValue({ total: 1284, actifs: 1197, desactives: 87, nouveaux7Jours: 42 });
  mocks.update.mockResolvedValue({ ...user, actif: false });
  window.confirm = vi.fn(() => true);
});

test("associe l’icône utilisateur nouveau au KPI des sept derniers jours", async () => {
  render(<><DashboardToastHost langue="fr" /><UsersAdminV3 /></>);

  const kpi = (await screen.findByText("Nouveaux (7 jours)")).closest("article");
  expect(kpi).toBeTruthy();
  expect(kpi?.querySelector("img.skuup-generated-icon")?.getAttribute("src")).toContain(
    "user-new.png",
  );
});

test("localise la recherche, les filtres et le détail en anglais", async () => {
  const utilisateur = userEvent.setup();
  mocks.language.value = "en";
  render(<><DashboardToastHost langue="fr" /><UsersAdminV3 /></>);
  expect(await screen.findByText("User list")).toBeTruthy();
  expect(screen.getByRole("main").getAttribute("data-page-title")).toBe("Users");
  expect(screen.getByRole("textbox", { name: "Search a user" })).toBeTruthy();
  expect((screen.getByRole("group", { name: "Filters" }).parentElement as HTMLDetailsElement).open).toBe(false);
  await utilisateur.click(screen.getByText("Filters").closest("summary")!);
  expect(screen.getByRole("combobox", { name: "Role" })).toBeTruthy();
  expect(await screen.findByText("1,284")).toBeTruthy();
  expect(screen.getByRole("complementary", { name: "Account preview" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Alice" })).toBeTruthy();
  const previewNode = screen.getByRole("complementary", { name: "Account preview" });
  const accountPreview = within(previewNode);
  for (const label of ["Points balance", "Scratch cards", "Raffle tickets", "Login streak"])
    expect(accountPreview.getByText(label)).toBeTruthy();
  for (const value of ["42 pts", "4", "2", "1 day"])
    expect(accountPreview.getByText(value)).toBeTruthy();
  expect(accountPreview.getByRole("heading", { level: 3, name: "Account activity" })).toBeTruthy();
  expect(previewNode.querySelectorAll(".skuup-user-preview-facts > div")).toHaveLength(7);
  expect(previewNode.querySelectorAll(".skuup-user-preview-fact-icon")).toHaveLength(7);
  expect(screen.queryByRole("dialog")).toBeNull();
  await utilisateur.click(screen.getByRole("button", { name: /NovaAdmin/ }));
  expect(screen.getByRole("heading", { name: "NovaAdmin" })).toBeTruthy();
  expect(screen.getAllByText("Administrator").length).toBeGreaterThan(1);
  expect((screen.getByRole("button", { name: "Enable account" }) as HTMLButtonElement).disabled).toBe(false);
  expect(screen.queryByRole("button", { name: "Disable account" })).toBeNull();
});

test("localise au pluriel la série de connexion", async () => {
  mocks.list.mockResolvedValueOnce([{ ...user, streakActuel: 2 }]);
  const { unmount } = render(<><DashboardToastHost langue="fr" /><UsersAdminV3 /></>);
  expect(await screen.findByText("2 jours")).toBeTruthy();
  unmount();

  mocks.language.value = "en";
  mocks.list.mockResolvedValueOnce([{ ...user, streakActuel: 2 }]);
  render(<><DashboardToastHost langue="en" /><UsersAdminV3 /></>);
  expect(await screen.findByText("2 days")).toBeTruthy();
});

test("garde les états vides du tableau et de l’aperçu dans leurs panneaux", async () => {
  mocks.list.mockResolvedValueOnce([]);
  render(<><DashboardToastHost langue={mocks.language.value} /><UsersAdminV3 /></>);

  const [emptyTableMessage, previewMessage] = await screen.findAllByText("Aucun utilisateur ne correspond aux filtres.");
  expect(emptyTableMessage.closest("tr")?.classList.contains("skuup-users-empty-row")).toBe(true);
  expect(emptyTableMessage.closest("td")?.getAttribute("colspan")).toBe("3");

  const preview = screen.getByRole("complementary", { name: "Aperçu du compte" });
  expect(previewMessage.closest("aside")).toBe(preview);
  expect(previewMessage.classList.contains("skuup-user-preview-empty")).toBe(true);
  expect(preview.querySelector(".skuup-user-profile-card")).toBeNull();
});

test("affiche une erreur 403 lors de la mutation du statut", async () => {
  const utilisateur = userEvent.setup();
  mocks.update.mockRejectedValueOnce(new mocks.ApiError("forbidden", 403));
  render(<><DashboardToastHost langue={mocks.language.value} /><UsersAdminV3 /></>);
  const accountPreview = within(await screen.findByRole("complementary", { name: "Aperçu du compte" }));
  for (const label of ["Solde de points", "Cartes à gratter", "Tickets de tirage", "Série de connexion"])
    expect(accountPreview.getByText(label)).toBeTruthy();
  for (const value of ["42 pts", "4", "2", "1 jour"])
    expect(accountPreview.getByText(value)).toBeTruthy();
  expect(accountPreview.getByRole("button", { name: "Désactiver le compte" })).toBeTruthy();
  expect(accountPreview.queryByRole("button", { name: "Activer le compte" })).toBeNull();
  await utilisateur.click(
    await screen.findByRole("button", { name: "Désactiver le compte" }),
  );
  expect(await screen.findByRole("dialog", { name: "Confirmer le statut du compte" })).toBeTruthy();
  expect(mocks.update).not.toHaveBeenCalled();
  await utilisateur.click(screen.getByRole("button", { name: "Confirmer" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "réservée aux administrateurs",
  );
});

test("l’annulation du dialogue de statut ne modifie pas le compte", async () => {
  const utilisateur = userEvent.setup();
  render(<><DashboardToastHost langue="fr" /><UsersAdminV3 /></>);
  await utilisateur.click(await screen.findByRole("button", { name: "Désactiver le compte" }));
  const dialog = await screen.findByRole("dialog", { name: "Confirmer le statut du compte" });
  expect(dialog.textContent).toContain("Alice");
  await utilisateur.click(within(dialog).getByRole("button", { name: "Annuler" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(mocks.update).not.toHaveBeenCalled();
});

test("le dialogue de statut piège le focus et se ferme avec Échap", async () => {
  const utilisateur = userEvent.setup();
  render(<><DashboardToastHost langue="fr" /><UsersAdminV3 /></>);
  const trigger = await screen.findByRole("button", { name: "Désactiver le compte" });
  await utilisateur.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "Confirmer le statut du compte" });
  const cancel = within(dialog).getByRole("button", { name: "Annuler" });
  exerciseDialogKeyboard(dialog, trigger, cancel);
  expect(mocks.update).not.toHaveBeenCalled();
});

test("confirme le statut et rafraîchit le résumé avec notification", async () => {
  const utilisateur = userEvent.setup();
  mocks.update.mockResolvedValueOnce({ ...user, actif: false });
  mocks.summary.mockResolvedValueOnce({ total: 1284, actifs: 1197, desactives: 87, nouveaux7Jours: 42 });
  mocks.summary.mockResolvedValueOnce({ total: 1284, actifs: 1196, desactives: 88, nouveaux7Jours: 42 });
  render(<><DashboardToastHost langue="fr" /><UsersAdminV3 /></>);
  await utilisateur.click(await screen.findByRole("button", { name: "Désactiver le compte" }));
  await utilisateur.click(await screen.findByRole("button", { name: "Confirmer" }));
  expect(mocks.update).toHaveBeenCalledWith("user-1", false);
  expect(await screen.findByText("1 196")).toBeTruthy();
  expect(await screen.findByText("Le compte Alice a été désactivé.")).toBeTruthy();
});

test("active un compte et ignore un second clic pendant la mutation pending", async () => {
  const utilisateur = userEvent.setup();
  let resolveActivation!: () => void;
  const disabledUser = { ...user, actif: false };
  mocks.list.mockResolvedValueOnce([disabledUser]);
  mocks.update.mockReturnValueOnce(new Promise((resolve) => {
    resolveActivation = () => resolve({ ...disabledUser, actif: true });
  }));
  render(<><DashboardToastHost langue="fr" /><UsersAdminV3 /></>);

  const activationTrigger = await screen.findByRole("button", { name: "Activer le compte" }) as HTMLButtonElement;
  await utilisateur.click(activationTrigger);
  await utilisateur.click(await screen.findByRole("button", { name: "Confirmer" }));

  expect(activationTrigger.disabled).toBe(true);
  await utilisateur.click(activationTrigger);
  expect(mocks.update).toHaveBeenCalledTimes(1);
  expect(mocks.update).toHaveBeenCalledWith("user-1", true);

  resolveActivation();
  expect(await screen.findByText("Le compte Alice a été activé.")).toBeTruthy();
});

test("le toast conserve son message et expose un bouton de fermeture", async () => {
  const { publierNotificationDashboard } = await import("@/lib/dashboard-notifications");
  render(<DashboardToastHost langue="fr" />);
  publierNotificationDashboard("Compte", "Une mise à jour est terminée.");
  expect(await screen.findByText("Une mise à jour est terminée.")).toBeTruthy();
  await userEvent.setup().click(screen.getByRole("button", { name: "Fermer la notification" }));
  expect(screen.queryByText("Une mise à jour est terminée.")).toBeNull();
});
