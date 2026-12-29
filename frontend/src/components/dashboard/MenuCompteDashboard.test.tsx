import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { MenuCompteDashboard } from "./MenuCompteDashboard";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  deconnexion: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return { ...actual, deconnexion: mocks.deconnexion };
});

const profil = {
  id: "user-1",
  email: "ada@example.com",
  pseudo: "Ada",
  soldePoints: 120,
  streakActuel: 3,
  streakMax: 7,
  dernierCheckinAt: null,
  derniereVisiteAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  role: "VIEWER" as const,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.deconnexion.mockResolvedValue(undefined);
});

test("le menu du compte renvoie vers Mon compte pour la gestion du profil", () => {
  render(<MenuCompteDashboard profil={profil} />);

  const declencheur = screen.getByRole("button", { name: "Ouvrir le menu de Ada" });
  fireEvent.click(declencheur);
  expect(screen.queryByRole("menuitem", { name: "Modifier le mot de passe" })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("menuitem", { name: "Mon compte" }).getAttribute("href")).toBe("/dashboard/compte");
});

test("applique le format auth agrandi uniquement quand il est demandé", () => {
  const { rerender } = render(<MenuCompteDashboard profil={profil} />);

  const declencheur = screen.getByRole("button", { name: "Ouvrir le menu de Ada" });
  expect(declencheur.classList.contains("skuup-account-trigger--auth")).toBe(false);

  rerender(<MenuCompteDashboard profil={profil} pseudoSize="auth" />);
  expect(screen.getByRole("button", { name: "Ouvrir le menu de Ada" }).classList.contains("skuup-account-trigger--auth")).toBe(true);
});

test("ferme le menu avec Escape et restitue le focus au déclencheur", async () => {
  render(<MenuCompteDashboard profil={profil} />);

  const declencheur = screen.getByRole("button", { name: "Ouvrir le menu de Ada" });
  fireEvent.click(declencheur);
  fireEvent.keyDown(document, { key: "Escape" });

  expect(screen.queryByRole("menu")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(declencheur));
});

test("conserve un ordre de tabulation complet dans le menu administrateur sans sélecteur de langue", async () => {
  const utilisateur = userEvent.setup();
  render(<MenuCompteDashboard profil={{ ...profil, role: "ADMIN" }} />);

  const declencheur = screen.getByRole("button", { name: "Ouvrir le menu de Ada" });
  await utilisateur.click(declencheur);
  const elements = [
    screen.getByRole("menuitem", { name: "Tableau de bord" }),
    screen.getByRole("menuitem", { name: "Mon compte" }),
    screen.getByRole("menuitem", { name: "Administration" }),
    screen.getByRole("menuitem", { name: "Déconnexion" }),
  ];

  expect(document.activeElement).toBe(elements[0]);
  for (const element of elements.slice(1)) {
    await utilisateur.tab();
    expect(document.activeElement).toBe(element);
  }
  await utilisateur.tab();
  expect(document.activeElement).toBe(elements[0]);
  await utilisateur.tab({ shift: true });
  expect(document.activeElement).toBe(elements[elements.length - 1]);
});

test("déconnecte le compte depuis le menu", async () => {
  const onLogout = vi.fn();
  render(<MenuCompteDashboard profil={profil} onLogout={onLogout} />);

  fireEvent.click(screen.getByRole("button", { name: "Ouvrir le menu de Ada" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Déconnexion" }));

  await waitFor(() => expect(mocks.deconnexion).toHaveBeenCalledOnce());
  expect(onLogout).toHaveBeenCalledOnce();
  expect(mocks.push).toHaveBeenCalledWith("/");
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

test("ne signale pas une déconnexion si la fermeture de session échoue", async () => {
  const onLogout = vi.fn();
  mocks.deconnexion.mockRejectedValueOnce(new Error("logout failed"));
  render(<MenuCompteDashboard profil={profil} onLogout={onLogout} />);

  fireEvent.click(screen.getByRole("button", { name: "Ouvrir le menu de Ada" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Déconnexion" }));

  await waitFor(() => expect(mocks.deconnexion).toHaveBeenCalledOnce());
  expect(onLogout).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("La déconnexion a échoué");
});

test("propose le dashboard dans le menu du compte", () => {
  render(<MenuCompteDashboard profil={profil} />);

  fireEvent.click(screen.getByRole("button", { name: "Ouvrir le menu de Ada" }));

  expect(screen.getByRole("menuitem", { name: "Tableau de bord" }).getAttribute("href")).toBe("/dashboard");
});

test("ne propose plus de sélecteur de langue dans le menu pseudo", () => {
  render(<MenuCompteDashboard profil={profil} />);

  const declencheur = screen.getByRole("button", { name: "Ouvrir le menu de Ada" });
  fireEvent.click(declencheur);
  expect(screen.queryByRole("group", { name: "Langue" })).toBeNull();
  expect(screen.queryByRole("menuitemradio")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByText("Langue de l’interface")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("propose l’administration aux comptes administrateurs", () => {
  render(<MenuCompteDashboard profil={{ ...profil, role: "ADMIN" }} />);

  fireEvent.click(screen.getByRole("button", { name: "Ouvrir le menu de Ada" }));

  expect(screen.getByRole("menuitem", { name: "Administration" }).getAttribute("href")).toBe("/admin");
});
