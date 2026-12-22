import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ErreurApi } from "@/lib/api";
import { FormulaireAuth } from "./FormulaireAuth";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";
import { imagesForSource, nextImageSource } from "@/test-utils/next-image";

// next/navigation et le module d'authentification sont simulés : le test
// vérifie le comportement du formulaire, pas l'appel réseau réel.
const push = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
}));

vi.mock("@/lib/auth", () => ({
  connexion: vi.fn(),
  inscription: vi.fn(),
  renvoyerVerificationEmail: vi.fn(),
  confirmerReinitialisationMotDePasse: vi.fn(),
}));

const { connexion, inscription, renvoyerVerificationEmail, confirmerReinitialisationMotDePasse } = await import("@/lib/auth");

beforeEach(() => {
  vi.clearAllMocks();
  delete (window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__;
});

async function accepterLeReglement(utilisateur: ReturnType<typeof userEvent.setup>) {
  await utilisateur.click(screen.getByRole("checkbox", { name: "J’ai lu et j’accepte le règlement du jeu." }));
  await utilisateur.click(screen.getByRole("checkbox", { name: "J’atteste sur l’honneur avoir 18 ans révolus et résider en France métropolitaine ou dans un département ou territoire français d’outre-mer." }));
  await utilisateur.click(screen.getByRole("button", { name: "J’accepte le règlement et je continue" }));
}

async function accepterLeReglementAnglais(utilisateur: ReturnType<typeof userEvent.setup>) {
  await utilisateur.click(await screen.findByRole("checkbox", { name: "I have read and accept the game rules." }));
  await utilisateur.click(await screen.findByRole("checkbox", { name: "I solemnly attest that I am at least 18 years old and reside in metropolitan France or a French overseas department or territory." }));
  await utilisateur.click(await screen.findByRole("button", { name: "I accept the rules and continue" }));
}

describe("mode connexion", () => {
  test("n'affiche pas de champ pseudo", () => {
    render(<FormulaireAuth mode="connexion" />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Connexion" }),
    ).toBeDefined();
    expect(screen.queryByLabelText("Pseudo")).toBeNull();
    expect(screen.queryByRole("link", { name: /Continuer avec Twitch/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /Continuer avec Google/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /Continuer avec Facebook/i })).toBeNull();
  });

  test("ouvre la récupération dans une modale locale et restaure le focus sans naviguer", async () => {
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="connexion" />);

    const trigger = screen.getByRole("button", { name: "Mot de passe oublié ?" });
    await utilisateur.click(trigger);

    expect(screen.getAllByRole("dialog", { name: "Mot de passe oublié" })).toHaveLength(1);
    expect(screen.queryByRole("main")).toBeNull();
    expect(push).not.toHaveBeenCalled();
    await utilisateur.click(screen.getByRole("link", { name: "Retour à la connexion" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Mot de passe oublié" })).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  test("ouvre la modale de nouveau mot de passe depuis le jeton du lien et confirme le parcours nominal", async () => {
    (window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__ = "fixture-reset-token";
    vi.mocked(confirmerReinitialisationMotDePasse).mockResolvedValue(undefined);
    render(<FormulaireAuth mode="connexion" />);

    expect(await screen.findByRole("dialog", { name: "Choisir un nouveau mot de passe" })).toBeTruthy();
    expect(await screen.findByLabelText("Nouveau mot de passe")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), "SecurePassword123!");
    await userEvent.type(screen.getByLabelText("Confirmer le mot de passe"), "SecurePassword123!");
    await userEvent.click(screen.getByRole("button", { name: "Continuer" }));

    expect(await screen.findByText("Le mot de passe a été modifié. Les sessions précédentes ont été révoquées.")).toBeTruthy();
    expect(confirmerReinitialisationMotDePasse).toHaveBeenCalledTimes(1);
    expect((window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__).toBeUndefined();
  });

  test("conserve le jeton en mémoire et permet de rouvrir le parcours après fermeture", async () => {
    (window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__ = "fixture-reopen-token";
    vi.mocked(confirmerReinitialisationMotDePasse).mockResolvedValue(undefined);
    render(<FormulaireAuth mode="connexion" />);

    expect(await screen.findByRole("dialog", { name: "Choisir un nouveau mot de passe" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Choisir un nouveau mot de passe" })).toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Rouvrir la réinitialisation" }));
    expect(await screen.findByRole("dialog", { name: "Choisir un nouveau mot de passe" })).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), "SecurePassword123!");
    await userEvent.type(screen.getByLabelText("Confirmer le mot de passe"), "SecurePassword123!");
    await userEvent.click(screen.getByRole("button", { name: "Continuer" }));

    expect(await screen.findByText("Le mot de passe a été modifié. Les sessions précédentes ont été révoquées.")).toBeTruthy();
    expect(confirmerReinitialisationMotDePasse).toHaveBeenCalledTimes(1);
  });

  test("la modale affiche l’état de lien expiré sans soumettre de nouveau mot de passe", async () => {
    (window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__ = "fixture-expired-token";
    vi.mocked(confirmerReinitialisationMotDePasse).mockRejectedValue(new ErreurApi("Jeton expiré.", 400));
    render(<FormulaireAuth mode="connexion" />);

    expect(await screen.findByRole("dialog", { name: "Choisir un nouveau mot de passe" })).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), "SecurePassword123!");
    await userEvent.type(screen.getByLabelText("Confirmer le mot de passe"), "SecurePassword123!");
    await userEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(await screen.findByText("Le lien est invalide ou a expiré. Demande un nouveau lien.")).toBeTruthy();
    expect(confirmerReinitialisationMotDePasse).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["connexion", "Connexion"],
    ["inscription", "Créer un compte"],
  ] as const)("affiche le titre de carte sans icône de compte en mode %s", (mode, title) => {
    const { container } = render(<FormulaireAuth mode={mode} />);
    const heading = screen.getByRole("heading", { level: 2, name: title });
    expect(imagesForSource(heading, "/assets/dashboard/icons/user-group.png")).toHaveLength(0);
    expect(container.querySelectorAll("h1")).toHaveLength(0);
  });

  test("soumet les identifiants puis redirige vers le tableau de bord", async () => {
    vi.mocked(connexion).mockResolvedValue({ pseudo: "Lyra" });
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="connexion" />);

    await utilisateur.type(
      screen.getByLabelText("Adresse email"),
      "lyra@example.com",
    );
    await utilisateur.type(
      screen.getByLabelText("Mot de passe"),
      "Motdepasse123!",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Je me connecte" }),
    );

    await waitFor(() => {
      expect(connexion).toHaveBeenCalledWith({
        email: "lyra@example.com",
      motDePasse: "Motdepasse123!",
      });
    });
    expect(push).toHaveBeenCalledWith("/dashboard");
  });

  test("affiche le message d'erreur du backend en cas d'échec", async () => {
    vi.mocked(connexion).mockRejectedValue(
      new ErreurApi("Identifiants invalides.", 401),
    );
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="connexion" />);

    await utilisateur.type(
      screen.getByLabelText("Adresse email"),
      "lyra@example.com",
    );
    await utilisateur.type(screen.getByLabelText("Mot de passe"), "mauvais");
    await utilisateur.click(
      screen.getByRole("button", { name: "Je me connecte" }),
    );

    const alerte = await screen.findByRole("alertdialog");
    expect(alerte.textContent).toContain("Identifiants invalides.");
    expect(push).not.toHaveBeenCalled();
  });

  test("affiche une erreur traduite quand le réseau échoue", async () => {
    vi.mocked(connexion).mockRejectedValue(new Error("network failure"));
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="connexion" />);

    await utilisateur.type(screen.getByLabelText("Adresse email"), "lyra@example.com");
    await utilisateur.type(screen.getByLabelText("Mot de passe"), "mauvais");
    await utilisateur.click(screen.getByRole("button", { name: "Je me connecte" }));

    expect((await screen.findByRole("alertdialog")).textContent).toContain(
      "Une erreur est survenue. Merci de réessayer.",
    );
    expect(screen.getByRole("button", { name: "Je me connecte" }).hasAttribute("disabled")).toBe(false);
  });
});

describe("règlement du modal d’inscription", () => {
  test("exige séparément le règlement et l’attestation de majorité et résidence", async () => {
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="inscription" />);
    const continuer = screen.getByRole("button", { name: "J’accepte le règlement et je continue" });
    expect(continuer.hasAttribute("disabled")).toBe(true);
    await utilisateur.click(screen.getByRole("checkbox", { name: "J’ai lu et j’accepte le règlement du jeu." }));
    expect(continuer.hasAttribute("disabled")).toBe(true);
    await utilisateur.click(screen.getByRole("checkbox", { name: "J’atteste sur l’honneur avoir 18 ans révolus et résider en France métropolitaine ou dans un département ou territoire français d’outre-mer." }));
    expect(continuer.hasAttribute("disabled")).toBe(false);
  });
  test("limite le défilement au contenu entre l’en-tête et les contrôles fixes", () => {
    const previousOverflow = document.body.style.overflow;
    const { unmount } = render(<FormulaireAuth mode="inscription" />);
    const dialog = screen.getByRole("dialog", { name: "Règlement du jeu" });
    const scrollport = dialog.querySelector(".skuup-auth-rules-scroll");

    expect(scrollport).not.toBeNull();
    expect(scrollport?.parentElement).toBe(dialog);
    expect(scrollport?.previousElementSibling?.querySelector("#reglement-inscription-title")).not.toBeNull();
    expect(scrollport?.nextElementSibling?.querySelector("#acceptReglement")).not.toBeNull();
    expect(scrollport?.classList.contains("skuup-violet-scrollbar")).toBe(true);
    expect(scrollport?.classList.contains("flex-1")).toBe(true);
    expect(scrollport?.firstElementChild?.classList.contains("w-full")).toBe(true);
    expect(scrollport?.firstElementChild?.classList.contains("min-h-full")).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe(previousOverflow);
  });
});

describe("mode inscription", () => {
  test("soumet le pseudo avec les identifiants", async () => {
    vi.mocked(inscription).mockResolvedValue({ pseudo: "Lyra", emailVerificationSent: false });
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="inscription" />);

    await accepterLeReglement(utilisateur);
    await utilisateur.type(screen.getByLabelText("Pseudo"), "Lyra");
    await utilisateur.type(
      screen.getByLabelText("Adresse email"),
      "lyra@example.com",
    );
    await utilisateur.type(
      screen.getByLabelText("Mot de passe"),
      "Motdepasse123!",
    );
    await utilisateur.type(
      screen.getByLabelText("Confirmer le mot de passe"),
      "Motdepasse123!",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Je crée mon compte" }),
    );

    await waitFor(() => {
      expect(inscription).toHaveBeenCalledWith({
        email: "lyra@example.com",
        motDePasse: "Motdepasse123!",
        pseudo: "Lyra",
        accepteReglement: true,
      });
    });
    expect(push).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledOnce();
    const verification = screen.getByRole("dialog", { name: "Vérifier ton adresse e-mail" });
    expect(verification).toBeDefined();
    expect(within(verification).getByRole("status").textContent).toContain("n’a pas pu être envoyé");
    expect(screen.queryByLabelText("Adresse email")).toBeNull();
    vi.mocked(renvoyerVerificationEmail).mockResolvedValue({ message: "La demande a été traitée.", emailSent: true });
    const boutonRenvoi = within(verification).getByRole("button", { name: "Renvoyer le lien" });
    await waitFor(() => expect(boutonRenvoi.hasAttribute("disabled")).toBe(false));
    await utilisateur.click(boutonRenvoi);
    await waitFor(() => expect(within(verification).getByRole("status").textContent).toContain("a été acceptée par le service d’envoi"));
    await utilisateur.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog", { name: "Vérifier ton adresse e-mail" })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Ton compte est créé");
    await utilisateur.click(screen.getByRole("button", { name: "Ouvrir la vérification e-mail" }));
    const reouverte = screen.getByRole("dialog", { name: "Vérifier ton adresse e-mail" });
    expect(reouverte).toBeDefined();
    expect(within(reouverte).getByRole("status").textContent).toContain("a été acceptée par le service d’envoi");
    await utilisateur.click(screen.getByRole("link", { name: "Retour à la connexion" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/connexion"));
    expect(screen.queryByRole("dialog", { name: "Vérifier ton adresse e-mail" })).toBeNull();
  });

  test("affiche le résultat accepté sans quitter la page d’inscription", async () => {
    vi.mocked(inscription).mockResolvedValue({ pseudo: "Lyra", emailVerificationSent: true });
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="inscription" />);

    await accepterLeReglement(utilisateur);
    await utilisateur.type(screen.getByLabelText("Pseudo"), "Lyra");
    await utilisateur.type(screen.getByLabelText("Adresse email"), "lyra@example.com");
    await utilisateur.type(screen.getByLabelText("Mot de passe"), "Motdepasse123!");
    await utilisateur.type(screen.getByLabelText("Confirmer le mot de passe"), "Motdepasse123!");
    await utilisateur.click(screen.getByRole("button", { name: "Je crée mon compte" }));

    const verification = await screen.findByRole("dialog", { name: "Vérifier ton adresse e-mail" });
    expect(verification).toBeDefined();
    expect(within(verification).getByRole("status").textContent).toContain("a été acceptée par le service d’envoi");
    expect(push).not.toHaveBeenCalled();
  });

  test("le champ mot de passe demande un nouveau mot de passe au gestionnaire", async () => {
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="inscription" />);

    await accepterLeReglement(utilisateur);
    const champ = screen.getByLabelText("Mot de passe");
    expect(champ.getAttribute("autocomplete")).toBe("new-password");
    expect(champ.getAttribute("minlength")).toBe("12");
    expect(champ.getAttribute("pattern")).toBe("(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{12,}");
  });

  test("affiche le règlement dans un modal et révèle le formulaire après acceptation", async () => {
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="inscription" />);

    expect(screen.getByRole("dialog", { name: "Règlement du jeu" })).toBeDefined();
    const dialog = screen.getByRole("dialog", { name: "Règlement du jeu" });
    const scrollport = dialog.querySelector(".skuup-auth-rules-scroll");
    expect(scrollport).not.toBeNull();
    expect(within(scrollport as HTMLElement).getByRole("heading", { level: 3, name: "Article 1. Objet et durée" })).toBeDefined();
    expect(screen.getAllByText("Article 1. Objet et durée").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: /Article 12\. Réclamations et droit applicable/ })).toBeDefined();
    expect(screen.queryByRole("button", { name: /article précédent|article suivant/i })).toBeNull();
    const acceptation = screen.getByRole("checkbox", { name: "J’ai lu et j’accepte le règlement du jeu." });
    const continuer = screen.getByRole("button", { name: "J’accepte le règlement et je continue" });
    expect(continuer.hasAttribute("disabled")).toBe(true);
    expect(screen.queryByLabelText("Adresse email")).toBeNull();

    await utilisateur.click(acceptation);
    expect(continuer.hasAttribute("disabled")).toBe(true);
    await utilisateur.click(screen.getByRole("checkbox", { name: "J’atteste sur l’honneur avoir 18 ans révolus et résider en France métropolitaine ou dans un département ou territoire français d’outre-mer." }));
    expect(continuer.hasAttribute("disabled")).toBe(false);
    await utilisateur.click(continuer);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText("Adresse email")).toBeDefined();
  });

  test("refuse, ferme ou échappe du modal sans révéler le formulaire", async () => {
    const utilisateur = userEvent.setup();
    const ferme = render(<FormulaireAuth mode="inscription" />);

    const closeButton = screen.getByRole("button", { name: "Fermer le règlement" });
    expect(nextImageSource(closeButton.querySelector<HTMLImageElement>("img"))).toBe("/assets/dashboard/icons/close.png");
    await utilisateur.click(closeButton);

    expect(push).toHaveBeenCalledWith("/");
    expect(screen.queryByLabelText("Adresse email")).toBeNull();
    ferme.unmount();

    vi.clearAllMocks();
    const refuse = render(<FormulaireAuth mode="inscription" />);
    await utilisateur.click(screen.getByRole("button", { name: "Refuser et retourner à la vitrine" }));
    expect(push).toHaveBeenCalledWith("/");
    expect(screen.queryByLabelText("Adresse email")).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeNull();
    refuse.unmount();

    vi.clearAllMocks();
    render(<FormulaireAuth mode="inscription" />);
    const dialog = screen.getByRole("dialog", { name: "Règlement du jeu" });
    expect(document.activeElement).toBe(screen.getByRole("checkbox", { name: "J’ai lu et j’accepte le règlement du jeu." }));
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(push).toHaveBeenCalledWith("/");
    expect(screen.queryByLabelText("Adresse email")).toBeNull();
  });

  test("rend les états PNG des contraintes de mot de passe", async () => {
    const utilisateur = userEvent.setup();
    const { container } = render(<FormulaireAuth mode="inscription" />);

    await accepterLeReglement(utilisateur);
    expect(imagesForSource(container, "/assets/dashboard/icons/clock.png")).toHaveLength(5);
    await utilisateur.type(screen.getByLabelText("Mot de passe"), "Motdepasse123!");
    expect(imagesForSource(container, "/assets/dashboard/icons/check-status.png")).toHaveLength(5);
    expect(screen.queryByText("Mot de passe conforme")).toBeNull();
    expect(screen.getByText(/12 caractères minimum/)).toBeDefined();
  });

  test("refuse l'inscription si les mots de passe ne correspondent pas", async () => {
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="inscription" />);

    await accepterLeReglement(utilisateur);
    await utilisateur.type(screen.getByLabelText("Pseudo"), "Lyra");
    await utilisateur.type(screen.getByLabelText("Adresse email"), "lyra@example.com");
    await utilisateur.type(screen.getByLabelText("Mot de passe"), "Motdepasse123!");
    await utilisateur.type(screen.getByLabelText("Confirmer le mot de passe"), "Motdepasse456!");
    await utilisateur.click(screen.getByRole("button", { name: "Je crée mon compte" }));

    expect((await screen.findByRole("alertdialog")).textContent).toContain(
      "Les mots de passe ne correspondent pas.",
    );
    expect(inscription).not.toHaveBeenCalled();
  });

  test("affiche les cinq contraintes en français et bloque un mot de passe incomplet", async () => {
    const utilisateur = userEvent.setup();
    render(<FormulaireAuth mode="inscription" />);

    await accepterLeReglement(utilisateur);
    expect(screen.getByText(/Un symbole/)).toBeDefined();
    await utilisateur.type(screen.getByLabelText("Pseudo"), "Lyra");
    await utilisateur.type(screen.getByLabelText("Adresse email"), "lyra@example.com");
    await utilisateur.type(screen.getByLabelText("Mot de passe"), "Motdepasse123");
    await utilisateur.type(screen.getByLabelText("Confirmer le mot de passe"), "Motdepasse123");
    fireEvent.submit(screen.getByRole("button", { name: "Je crée mon compte" }).closest("form")!);

    expect((await screen.findByRole("alertdialog")).textContent).toContain("contraintes");
    expect(inscription).not.toHaveBeenCalled();
  });

  test("affiche les contraintes en anglais", async () => {
    const stockage = { getItem: () => "en", setItem: () => undefined };
    Object.defineProperty(window, "localStorage", { configurable: true, value: stockage });
    const utilisateur = userEvent.setup();
    render(<LanguageProvider><FormulaireAuth mode="inscription" /></LanguageProvider>);
    await accepterLeReglementAnglais(utilisateur);
    expect((await screen.findAllByText(/At least 12 characters/)).length).toBeGreaterThan(0);
    expect(await screen.findByText(/One symbol/)).toBeDefined();
  });

  test("localise la modale de réinitialisation en anglais", async () => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: () => "en", setItem: () => undefined },
    });
    (window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__ = "fixture-reset-token";
    render(<LanguageProvider><FormulaireAuth mode="connexion" /></LanguageProvider>);

    expect(await screen.findByRole("dialog", { name: "Choose a new password" })).toBeTruthy();
    expect(await screen.findByLabelText("New password")).toBeTruthy();
  });

  test("localise en anglais un jeton de réinitialisation expiré retourné en 404", async () => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: () => "en", setItem: () => undefined },
    });
    (window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__ = "fixture-not-found-token";
    vi.mocked(confirmerReinitialisationMotDePasse).mockRejectedValue(new ErreurApi("Not found.", 404));
    render(<LanguageProvider><FormulaireAuth mode="connexion" /></LanguageProvider>);

    expect(await screen.findByRole("dialog", { name: "Choose a new password" })).toBeTruthy();
    await userEvent.type(screen.getByLabelText("New password"), "SecurePassword123!");
    await userEvent.type(screen.getByLabelText("Confirm password"), "SecurePassword123!");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByText("This link is invalid or has expired. Request a new link.")).toBeTruthy();
    expect(confirmerReinitialisationMotDePasse).toHaveBeenCalledTimes(1);
  });
});
