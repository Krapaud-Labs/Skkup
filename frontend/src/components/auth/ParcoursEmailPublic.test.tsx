import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { confirmerAdresseEmail, confirmerChangementEmail, confirmerReinitialisationMotDePasse, demanderReinitialisationMotDePasse, recupererSession, renvoyerVerificationEmail } from "@/lib/auth";
import { ErreurApi } from "@/lib/api";
import { ParcoursEmailPublic } from "./ParcoursEmailPublic";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/lib/auth", () => ({
  confirmerAdresseEmail: vi.fn(),
  confirmerChangementEmail: vi.fn(),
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
  test("retire CarteGlow du reset en dialogue mais le conserve sur la page autonome", () => {
    const { container, rerender } = render(<ParcoursEmailPublic mode="mot-de-passe-oublie" presentation="dialog" />);

    expect(container.querySelector(".skuup-reset-dialog-content")).toBeTruthy();
    expect(container.querySelector(".skuup-vitrine--dialog-reset")).toBeTruthy();
    expect(container.querySelector(".skuup-auth-card")).toBeNull();
    expect(container.querySelector(".skuup-card")).toBeNull();
    expect(screen.getByLabelText("Adresse e-mail")).toBeTruthy();

    rerender(<ParcoursEmailPublic mode="mot-de-passe-oublie" presentation="page" />);

    expect(container.querySelector(".skuup-reset-dialog-content")).toBeNull();
    expect(container.querySelector(".skuup-vitrine--dialog-reset")).toBeNull();
    expect(container.querySelector(".skuup-auth-card")).toBeTruthy();
    expect(container.querySelector(".skuup-card")).toBeTruthy();
  });

  test("affiche le choix du nouveau mot de passe sans carte imbriquée dans le dialogue", () => {
    const { container } = render(<ParcoursEmailPublic mode="reinitialiser-mot-de-passe" presentation="dialog" initialToken="fixture-token" />);

    expect(container.querySelector(".skuup-reset-dialog-content")).toBeTruthy();
    expect(container.querySelector(".skuup-vitrine--dialog-reset")).toBeTruthy();
    expect(container.querySelector(".skuup-auth-card")).toBeNull();
    expect(container.querySelector(".skuup-card")).toBeNull();
    expect(screen.getByLabelText("Nouveau mot de passe")).toBeTruthy();
    expect(screen.getByLabelText("Confirmer le mot de passe")).toBeTruthy();
  });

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

  test.each([
    [true, "La demande a été acceptée par le service d’envoi. Consulte ta boîte de réception et tes courriers indésirables."],
    [false, "Le lien n’a pas pu être envoyé pour le moment. Réessaie depuis cette fenêtre."],
  ])("affiche le résultat de l’envoi initial sans prétendre à la remise (%s)", (sent, message) => {
    render(<ParcoursEmailPublic mode="verifier-email" presentation="dialog" initialEmailSent={sent} />);

    expect(screen.getByRole("status").textContent).toBe(message);
    expect(screen.queryByText(/a été remis|a été délivré/i)).toBeNull();
  });

  test.each([
    [true, "The sending service accepted the request. Check your inbox and spam folder."],
    [false, "The link could not be sent right now. Try again from this window."],
  ])("localise le résultat initial du transport en anglais (%s)", async (sent, expected) => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: () => "en", setItem: () => undefined },
    });
    render(<LanguageProvider><ParcoursEmailPublic mode="verifier-email" presentation="dialog" initialEmailSent={sent} /></LanguageProvider>);

    expect((await screen.findByRole("status")).textContent).toBe(expected);
  });

  test.each([
    [true, "La demande a été acceptée par le service d’envoi. Consulte ta boîte de réception et tes courriers indésirables."],
    [false, "Le lien n’a pas pu être envoyé pour le moment. Réessaie depuis cette fenêtre."],
  ])("reflète le résultat du renvoi authentifié (%s)", async (sent, message) => {
    vi.mocked(recupererSession).mockResolvedValue({
      authentifie: true,
      profil: {
        id: "qa-user",
        email: "qa@example.test",
        pseudo: "QA",
        soldePoints: 0,
        streakActuel: 0,
        streakMax: 0,
        dernierCheckinAt: null,
        derniereVisiteAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    });
    vi.mocked(renvoyerVerificationEmail).mockResolvedValue({ message: "La demande a été traitée.", emailSent: sent });
    render(<ParcoursEmailPublic mode="verifier-email" presentation="dialog" />);

    const boutonRenvoi = screen.getByRole("button", { name: "Renvoyer le lien" });
    await waitFor(() => expect(boutonRenvoi.hasAttribute("disabled")).toBe(false));
    fireEvent.click(boutonRenvoi);

    await waitFor(() => expect(renvoyerVerificationEmail).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(message));
  });

  test("confirme la nouvelle adresse depuis le jeton du lien et retire le fragment", async () => {
    const token = "c".repeat(64);
    window.history.replaceState(window.history.state, "", `/confirmer-changement-email#token=${token}`);
    vi.mocked(confirmerChangementEmail).mockResolvedValue(undefined);

    render(<ParcoursEmailPublic mode="confirmer-changement-email" />);

    expect(await screen.findByText("La nouvelle adresse e-mail a été confirmée.")).toBeTruthy();
    expect(window.location.hash).toBe("");
    expect(confirmerChangementEmail).toHaveBeenCalledWith(token);
  });

  test("refuse un jeton invalide ou expiré avec un état explicite", async () => {
    const token = "x".repeat(64);
    window.history.replaceState(window.history.state, "", `/confirmer-changement-email#token=${token}`);
    vi.mocked(confirmerChangementEmail).mockRejectedValue(new ErreurApi("Jeton invalide.", 400));

    render(<ParcoursEmailPublic mode="confirmer-changement-email" />);

    expect(await screen.findByText("Le lien est invalide ou a expiré. Demande un nouveau lien.")).toBeTruthy();
    expect(confirmerChangementEmail).toHaveBeenCalledWith(token);
  });

  test("affiche un état de reprise lorsque l’API de confirmation est indisponible", async () => {
    const token = "e".repeat(64);
    window.history.replaceState(window.history.state, "", `/confirmer-changement-email#token=${token}`);
    vi.mocked(confirmerChangementEmail).mockRejectedValue(new ErreurApi("Réseau indisponible.", 0));

    render(<ParcoursEmailPublic mode="confirmer-changement-email" />);

    expect(await screen.findByText("L’action n’a pas pu aboutir pour le moment. Réessaie plus tard.")).toBeTruthy();
    expect(confirmerChangementEmail).toHaveBeenCalledWith(token);
  });

  test("explique qu'une adresse en collision doit être remplacée depuis Mon compte", async () => {
    const token = "d".repeat(64);
    window.history.replaceState(window.history.state, "", `/confirmer-changement-email#token=${token}`);
    vi.mocked(confirmerChangementEmail).mockRejectedValue(new ErreurApi("Adresse utilisée.", 409));

    render(<ParcoursEmailPublic mode="confirmer-changement-email" />);

    expect(await screen.findByText("Cette adresse est déjà utilisée. Retourne dans Mon compte et choisis une autre adresse.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner à Mon compte" }));
    expect(push).toHaveBeenCalledWith("/dashboard/compte");
  });

  test("signale l’absence de jeton sans appeler l’API", async () => {
    window.history.replaceState(window.history.state, "", "/confirmer-changement-email");
    render(<ParcoursEmailPublic mode="confirmer-changement-email" />);

    expect(await screen.findByText("Le lien est invalide ou a expiré. Demande un nouveau lien.")).toBeTruthy();
    expect(confirmerChangementEmail).not.toHaveBeenCalled();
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
