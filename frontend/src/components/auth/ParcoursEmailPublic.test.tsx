import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { confirmerAdresseEmail, confirmerReinitialisationMotDePasse, demanderReinitialisationMotDePasse, recupererSession } from "@/lib/auth";
import { ParcoursEmailPublic } from "./ParcoursEmailPublic";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/auth", () => ({
  confirmerAdresseEmail: vi.fn(),
  confirmerReinitialisationMotDePasse: vi.fn(),
  demanderReinitialisationMotDePasse: vi.fn(),
  renvoyerVerificationEmail: vi.fn(),
  recupererSession: vi.fn(),
  deconnexion: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(recupererSession).mockResolvedValue({ authentifie: false, profil: null });
});

describe("ParcoursEmailPublic", () => {
  test("retire le fragment avant de confirmer l'adresse", async () => {
    const token = "v".repeat(64);
    window.history.replaceState(window.history.state, "", `/verifier-email?source=mail#token=${token}`);
    vi.mocked(confirmerAdresseEmail).mockResolvedValue(undefined);

    render(<ParcoursEmailPublic mode="verifier-email" />);

    await screen.findByText("Adresse e-mail vérifiée.");
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/verifier-email?source=mail");
    expect(confirmerAdresseEmail).toHaveBeenCalledTimes(1);
    expect(confirmerAdresseEmail).toHaveBeenCalledWith(token);
  });

  test("poste la demande de récupération et affiche une réponse neutre", async () => {
    vi.mocked(demanderReinitialisationMotDePasse).mockResolvedValue(undefined);
    render(<ParcoursEmailPublic mode="mot-de-passe-oublie" />);
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "user@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));

    await waitFor(() => expect(demanderReinitialisationMotDePasse).toHaveBeenCalledWith("user@example.com"));
    expect(await screen.findByText("Si un compte correspond à cette adresse, la demande sera traitée.")).toBeTruthy();
  });

  test("valide le nouveau mot de passe puis appelle l'endpoint de confirmation", async () => {
    const token = "r".repeat(64);
    window.history.replaceState(window.history.state, "", `/reinitialiser-mot-de-passe#token=${token}`);
    vi.mocked(confirmerReinitialisationMotDePasse).mockResolvedValue(undefined);
    render(<ParcoursEmailPublic mode="reinitialiser-mot-de-passe" />);
    const password = await screen.findByLabelText("Nouveau mot de passe");
    fireEvent.change(password, { target: { value: "SecurePassword123!" } });
    fireEvent.change(screen.getByLabelText("Confirmer le mot de passe"), { target: { value: "SecurePassword123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));

    await waitFor(() => expect(confirmerReinitialisationMotDePasse).toHaveBeenCalledWith({ token, nouveauMotDePasse: "SecurePassword123!" }));
    expect(window.location.hash).toBe("");
  });
});
