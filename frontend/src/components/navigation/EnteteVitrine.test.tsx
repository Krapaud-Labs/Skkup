// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { EnteteVitrine } from "./EnteteVitrine";

const { recupererSession } = vi.hoisted(() => ({ recupererSession: vi.fn() }));

vi.mock("@/lib/auth", () => ({ recupererSession }));
vi.mock("@/components/i18n/LanguageProvider", () => ({
  traductions: {
    fr: {
      dashboard: "Tableau de bord",
      faq: "FAQ",
      partners: "Partenaires",
      shop: "Boutique",
      signup: "S'inscrire",
    },
  },
  useLanguage: () => ({ langue: "fr" }),
}));
vi.mock("@/components/dashboard/MenuCompteDashboard", () => ({
  MenuCompteDashboard: ({ pseudoSize, onLogout }: { pseudoSize?: string; onLogout?: () => void }) => <button type="button" data-pseudo-size={pseudoSize ?? "default"} onClick={onLogout}>Menu du compte</button>,
}));

describe("EnteteVitrine", () => {
  beforeEach(() => {
    recupererSession.mockReset();
  });

  test("conserve le logo et l’action de compte sans navigation publique pour un visiteur", async () => {
    recupererSession.mockResolvedValue({ profil: null });

    render(<EnteteVitrine actionHref="/connexion" actionLabel="Se connecter" />);

    expect(screen.getByRole("link", { name: "Accueil Skkup" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Accueil Skkup" }).querySelector("img")?.getAttribute("width")).toBe("190");
    expect(screen.getByRole("link", { name: "Accueil Skkup" }).querySelector("img")?.getAttribute("height")).toBe("70");
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion");
    expect(screen.queryByRole("navigation", { name: "Navigation vitrine" })).toBeNull();
    await waitFor(() => expect(recupererSession).toHaveBeenCalledOnce());
  });

  test("conserve uniquement le logo et le menu de compte avec une session active", async () => {
    recupererSession.mockResolvedValue({ profil: { id: "user-1", pseudo: "Ada" } });

    render(<EnteteVitrine actionHref="/connexion" actionLabel="Se connecter" />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Menu du compte" })).toBeTruthy());
    expect(screen.getByRole("link", { name: "Accueil Skkup" })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Navigation vitrine" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Tableau de bord" })).toBeNull();
    expect(screen.queryByRole("link", { name: "FAQ" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Boutique" })).toBeNull();
  });

  test("redirige Tableau de bord et Boutique vers la connexion pour un visiteur", async () => {
    recupererSession.mockResolvedValue({ profil: null });

    render(<EnteteVitrine variant="public" actionHref="/connexion" actionLabel="Se connecter" />);

    await waitFor(() => expect(recupererSession).toHaveBeenCalledOnce());
    expect(screen.getByRole("link", { name: "Tableau de bord" }).getAttribute("href")).toBe("/connexion");
    expect(screen.getByRole("link", { name: "Boutique" }).getAttribute("href")).toBe("/connexion");
  });

  test("garde les destinations du dashboard pour un profil authentifié", async () => {
    recupererSession.mockResolvedValue({ profil: { id: "user-1", pseudo: "Ada" } });

    render(<EnteteVitrine variant="public" actionHref="/connexion" actionLabel="Se connecter" />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Menu du compte" })).toBeTruthy());
    expect(screen.getByRole("link", { name: "Tableau de bord" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.getByRole("link", { name: "Boutique" }).getAttribute("href")).toBe("/dashboard/boutique");
  });

  test("garde des destinations sûres pendant la récupération de session", async () => {
    let terminerSession: ((session: { profil: { id: string; pseudo: string } }) => void) | undefined;
    recupererSession.mockImplementation(() => new Promise((resolve) => { terminerSession = resolve; }));

    render(<EnteteVitrine variant="public" actionHref="/connexion" actionLabel="Se connecter" />);

    expect(screen.getByRole("link", { name: "Tableau de bord" }).getAttribute("href")).toBe("/connexion");
    expect(screen.getByRole("link", { name: "Boutique" }).getAttribute("href")).toBe("/connexion");
    terminerSession?.({ profil: { id: "user-1", pseudo: "Ada" } });
    await waitFor(() => expect(screen.getByRole("link", { name: "Tableau de bord" }).getAttribute("href")).toBe("/dashboard"));
    expect(screen.getByRole("link", { name: "Boutique" }).getAttribute("href")).toBe("/dashboard/boutique");
  });

  test("affiche immédiatement le CTA visiteur après le signal de déconnexion", async () => {
    recupererSession.mockResolvedValue({ profil: { id: "user-1", pseudo: "Ada" } });

    render(<EnteteVitrine actionHref="/connexion" actionLabel="Se connecter" />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Menu du compte" })).toBeTruthy());
    screen.getByRole("button", { name: "Menu du compte" }).click();

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Menu du compte" })).toBeNull();
      expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion");
    });
  });

  test("transmet le format de pseudo plus grand des en-têtes d’authentification", async () => {
    recupererSession.mockResolvedValue({ profil: { id: "user-1", pseudo: "Ada" } });

    render(<EnteteVitrine actionHref="/connexion" actionLabel="Se connecter" accountPseudoSize="auth" />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Menu du compte" }).getAttribute("data-pseudo-size")).toBe("auth"));
  });
});
