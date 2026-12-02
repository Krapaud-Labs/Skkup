import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardToastHost } from "@/components/dashboard/DashboardToastHost";
import type { ReactNode } from "react";
import { beforeEach, expect, test, vi } from "vitest";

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
  streakActuel: 7,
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
  const accountPreview = within(screen.getByRole("complementary", { name: "Account preview" }));
  for (const label of ["Points balance", "Scratch cards", "Raffle tickets", "Login streak"])
    expect(accountPreview.getByText(label)).toBeTruthy();
  for (const value of ["42 pts", "4", "2", "7 days"])
    expect(accountPreview.getByText(value)).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  await utilisateur.click(screen.getByRole("button", { name: /NovaAdmin/ }));
  expect(screen.getByRole("heading", { name: "NovaAdmin" })).toBeTruthy();
  expect(screen.getAllByText("Administrator").length).toBeGreaterThan(1);
  expect((screen.getByRole("button", { name: "Enable account" }) as HTMLButtonElement).disabled).toBe(false);
  expect(screen.queryByRole("button", { name: "Disable account" })).toBeNull();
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
  for (const value of ["42 pts", "4", "2", "7 jours"])
    expect(accountPreview.getByText(value)).toBeTruthy();
  expect(accountPreview.getByRole("button", { name: "Désactiver le compte" })).toBeTruthy();
  expect(accountPreview.queryByRole("button", { name: "Activer le compte" })).toBeNull();
  await utilisateur.click(
    await screen.findByRole("button", { name: "Désactiver le compte" }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "réservée aux administrateurs",
  );
});
