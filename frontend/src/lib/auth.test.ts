import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ErreurApi } from "./api";
import {
  confirmerAdresseEmail,
  confirmerReinitialisationMotDePasse,
  connexion,
  confirmerChangementEmail,
  demanderChangementEmail,
  demanderReinitialisationMotDePasse,
  deconnexion,
  fetchAuthentifie,
  inscription,
  RequeteAuthentifieeAnnulee,
  renvoyerVerificationEmail,
  renvoyerConfirmationChangementEmail,
  annulerChangementEmail,
} from "./auth";

/**
 * La session étant portée par un cookie httpOnly, ces tests vérifient
 * surtout deux invariants : chaque appel doit joindre le cookie
 * (`credentials: "include"`, sans quoi le backend répond 401), et rien
 * ne doit être écrit dans le stockage local du navigateur.
 */

function reponseJson(corps: unknown, statut = 200): Response {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchSimule: ReturnType<typeof vi.fn>;
let localStorageSimule: Pick<Storage, "clear" | "setItem"> & { length: number };
let sessionStorageSimule: Pick<Storage, "clear" | "setItem"> & { length: number };

beforeEach(() => {
  fetchSimule = vi.fn();
  localStorageSimule = { clear: vi.fn(), setItem: vi.fn(), length: 0 };
  sessionStorageSimule = { clear: vi.fn(), setItem: vi.fn(), length: 0 };
  vi.stubGlobal("fetch", fetchSimule);
  vi.stubGlobal("localStorage", localStorageSimule);
  vi.stubGlobal("sessionStorage", sessionStorageSimule);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("connexion", () => {
  test("appelle POST /auth/login avec le cookie de session", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ pseudo: "Lyra" }));

    const reponse = await connexion({
      email: "lyra@example.com",
      motDePasse: "motdepasse123",
    });

    expect(reponse).toEqual({ pseudo: "Lyra" });
    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/login");
    expect(options.method).toBe("POST");
    expect(options.credentials).toBe("include");
  });

  test("ne stocke aucun jeton côté client", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ pseudo: "Lyra" }));

    await connexion({ email: "lyra@example.com", motDePasse: "motdepasse123" });

    expect(localStorageSimule.setItem).toHaveBeenCalledWith(
      "skkup:session:logout-state",
      expect.stringContaining("\"etat\":\"open\""),
    );
    expect(localStorageSimule.setItem).toHaveBeenCalledTimes(1);
    expect(sessionStorageSimule.setItem).not.toHaveBeenCalled();
  });

  test("propage le message d'erreur renvoyé par le backend", async () => {
    fetchSimule.mockResolvedValue(
      reponseJson({ message: "Identifiants invalides." }, 401),
    );

    await expect(
      connexion({ email: "lyra@example.com", motDePasse: "mauvais" }),
    ).rejects.toMatchObject({
      name: "ErreurApi",
      statut: 401,
      message: "Identifiants invalides.",
    });
  });

  test("agrège les messages de validation renvoyés en tableau", async () => {
    fetchSimule.mockResolvedValue(
      reponseJson({ message: ["email must be an email"] }, 400),
    );

    await expect(
      connexion({ email: "pas-un-email", motDePasse: "motdepasse123" }),
    ).rejects.toThrow("email must be an email");
  });
});

describe("inscription", () => {
  test("transmet le pseudo en plus des identifiants", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ pseudo: "Lyra" }, 201));

    await inscription({
      email: "lyra@example.com",
      motDePasse: "motdepasse123",
      pseudo: "Lyra",
      accepteCgu: true,
      accepteReglement: true,
      attesteMajoriteResidence: true,
    });

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/register");
    expect(JSON.parse(options.body)).toEqual({
      email: "lyra@example.com",
      motDePasse: "motdepasse123",
      pseudo: "Lyra",
      accepteCgu: true,
      accepteReglement: true,
      attesteMajoriteResidence: true,
    });
    expect(options.credentials).toBe("include");
  });
});

describe("deconnexion", () => {
  test("appelle POST /auth/logout et accepte une réponse sans corps", async () => {
    fetchSimule.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(deconnexion()).resolves.toBeUndefined();

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/logout");
    expect(options.method).toBe("POST");
    expect(options.credentials).toBe("include");

    fetchSimule.mockResolvedValue(reponseJson({ pseudo: "Lyra" }));
    await connexion({ email: "lyra@example.com", motDePasse: "motdepasse123" });
  });

  test("annule les requêtes protégées en cours et signale les nouveaux appels après un logout réussi", async () => {
    let terminerLogout!: (reponse: Response) => void;
    let signalProfil: AbortSignal | undefined;
    fetchSimule.mockImplementation((url: string, options: RequestInit = {}) => {
      if (url.includes("/auth/logout")) {
        return new Promise<Response>((resolve) => { terminerLogout = resolve; });
      }
      signalProfil = options.signal ?? undefined;
      return new Promise<Response>((_resolve, rejeter) => {
        signalProfil?.addEventListener("abort", () => rejeter(new DOMException("Aborted", "AbortError")), { once: true });
      });
    });

    const profilEnCours = fetchAuthentifie("/me");
    const fermeture = deconnexion();
    expect(signalProfil?.aborted).toBe(true);

    const cartesPendantFermeture = fetchAuthentifie("/me/scratch-cards");
    expect(fetchSimule).toHaveBeenCalledTimes(2);

    terminerLogout(new Response(null, { status: 204 }));
    await expect(fermeture).resolves.toBeUndefined();
    await expect(profilEnCours).rejects.toBeInstanceOf(RequeteAuthentifieeAnnulee);
    await expect(cartesPendantFermeture).rejects.toBeInstanceOf(RequeteAuthentifieeAnnulee);

    fetchSimule.mockResolvedValueOnce(reponseJson({ pseudo: "Lyra" }));
    await connexion({ email: "lyra@example.com", motDePasse: "motdepasse123" });
    expect(fetchSimule).toHaveBeenCalledTimes(3);
  });

  test("ne coupe pas une mutation déjà envoyée pendant le logout", async () => {
    let terminerMutation!: (reponse: Response) => void;
    let terminerLogout!: (reponse: Response) => void;
    let optionsMutation: RequestInit | undefined;
    fetchSimule.mockImplementation((url: string, options: RequestInit = {}) => {
      if (url.includes("/auth/logout")) {
        return new Promise<Response>((resolve) => { terminerLogout = resolve; });
      }
      optionsMutation = options;
      return new Promise<Response>((resolve) => { terminerMutation = resolve; });
    });

    const mutationEnCours = fetchAuthentifie<void>("/me/daily-checkin", { method: "POST" });
    const fermeture = deconnexion();

    expect(optionsMutation?.signal).toBeUndefined();
    terminerMutation(new Response(null, { status: 204 }));
    await expect(mutationEnCours).resolves.toBeUndefined();

    terminerLogout(new Response(null, { status: 204 }));
    await expect(fermeture).resolves.toBeUndefined();

    fetchSimule.mockResolvedValueOnce(reponseJson({ pseudo: "Lyra" }));
    await connexion({ email: "lyra@example.com", motDePasse: "motdepasse123" });
  });

  test("ne rejoue pas les lectures après une erreur logout HTTP et laisse l’erreur visible", async () => {
    let signalProfil: AbortSignal | undefined;
    let appelsProfil = 0;
    fetchSimule.mockImplementation((url: string, options: RequestInit = {}) => {
      if (url.includes("/auth/logout")) {
        return Promise.resolve(reponseJson({ message: "Logout failed." }, 500));
      }
      appelsProfil += 1;
      if (appelsProfil === 1) {
        signalProfil = options.signal ?? undefined;
        return new Promise<Response>((_resolve, rejeter) => {
          signalProfil?.addEventListener("abort", () => rejeter(new DOMException("Aborted", "AbortError")), { once: true });
        });
      }
      return Promise.resolve(reponseJson({ id: "viewer-1", pseudo: "Lyra" }));
    });

    const profilEnCours = fetchAuthentifie<{ id: string; pseudo: string }>("/me");
    await expect(deconnexion()).rejects.toMatchObject({ statut: 500 });

    expect(signalProfil?.aborted).toBe(true);
    await expect(profilEnCours).rejects.toBeInstanceOf(RequeteAuthentifieeAnnulee);
    await expect(fetchAuthentifie("/me/scratch-cards")).rejects.toBeInstanceOf(RequeteAuthentifieeAnnulee);
    expect(appelsProfil).toBe(1);
    fetchSimule.mockResolvedValueOnce(reponseJson({ pseudo: "Lyra" }));
    await expect(connexion({ email: "lyra@example.com", motDePasse: "motdepasse123" })).resolves.toMatchObject({ pseudo: "Lyra" });
  });

  test("permet un nouvel essai logout après un résultat ambigu", async () => {
    let tentativesLogout = 0;
    fetchSimule.mockImplementation((url: string) => {
      if (!url.includes("/auth/logout")) return Promise.resolve(reponseJson({ pseudo: "Lyra" }));
      tentativesLogout += 1;
      return tentativesLogout === 1
        ? Promise.reject(new TypeError("NetworkError"))
        : Promise.resolve(new Response(null, { status: 204 }));
    });

    await expect(deconnexion()).rejects.toMatchObject({
      message: "Impossible de joindre le serveur. Vérifie ta connexion.",
    });
    await expect(deconnexion()).resolves.toBeUndefined();
    expect(tentativesLogout).toBe(2);
    await expect(connexion({ email: "lyra@example.com", motDePasse: "motdepasse123" })).resolves.toMatchObject({ pseudo: "Lyra" });
  });
});

describe("parcours e-mail public", () => {
  test("demande une récupération avec l'adresse sans joindre de jeton client", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ message: "Si un compte correspond à cette adresse, la demande sera traitée." }, 202));

    await demanderReinitialisationMotDePasse("lyra@example.com");

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/password-reset/request");
    expect(JSON.parse(options.body)).toEqual({ email: "lyra@example.com" });
  });

  test("confirme le nouveau mot de passe avec le jeton à usage unique", async () => {
    fetchSimule.mockResolvedValue(new Response(null, { status: 204 }));

    await confirmerReinitialisationMotDePasse({ token: "opaque-token", nouveauMotDePasse: "NouveauMotDePasse123!" });

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/password-reset/confirm");
    expect(JSON.parse(options.body)).toEqual({ token: "opaque-token", nouveauMotDePasse: "NouveauMotDePasse123!" });
  });

  test("confirme une adresse sans conserver le token dans le client API", async () => {
    fetchSimule.mockResolvedValue(new Response(null, { status: 204 }));

    await confirmerAdresseEmail("opaque-token");

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/email-verification/confirm");
    expect(JSON.parse(options.body)).toEqual({ token: "opaque-token" });
  });

  test("renvoie une vérification avec la session connectée", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ message: "La demande a été traitée.", emailSent: true }, 202));

    await expect(renvoyerVerificationEmail()).resolves.toEqual({ message: "La demande a été traitée.", emailSent: true });

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/email-verification/resend");
    expect(options.method).toBe("POST");
    expect(options.credentials).toBe("include");
  });

});

describe("changement d'adresse e-mail authentifié", () => {
  test("confirme le nouveau mail avec le jeton reçu par e-mail", async () => {
    fetchSimule.mockResolvedValue(new Response(null, { status: 204 }));

    await confirmerChangementEmail("opaque-token");

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/email-change/confirm");
    expect(options.method).toBe("POST");
    expect(options.credentials).toBeUndefined();
    expect(JSON.parse(options.body)).toEqual({ token: "opaque-token" });
  });

  test("demande le changement avec l'adresse candidate et le mot de passe courant", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ message: "Confirmation envoyée." }, 202));

    await demanderChangementEmail({ newEmail: "nouveau@example.com", currentPassword: "MotDePasseActuel1" });

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/email-change/request");
    expect(options.method).toBe("POST");
    expect(options.credentials).toBe("include");
    expect(JSON.parse(options.body)).toEqual({ newEmail: "nouveau@example.com", currentPassword: "MotDePasseActuel1" });
  });

  test("renvoie le lien et annule la demande avec les verbes définis par le contrat", async () => {
    fetchSimule.mockResolvedValue(new Response(null, { status: 204 }));
    await renvoyerConfirmationChangementEmail();
    await annulerChangementEmail();

    expect(fetchSimule.mock.calls[0][0]).toContain("/auth/email-change/resend");
    expect(fetchSimule.mock.calls[0][1].method).toBe("POST");
    expect(fetchSimule.mock.calls[1][0]).toContain("/auth/email-change/cancel");
    expect(fetchSimule.mock.calls[1][1].method).toBe("DELETE");
    expect(fetchSimule.mock.calls.every(([, options]) => options.credentials === "include")).toBe(true);
  });
});

describe("fetchAuthentifie", () => {
  test("joint le cookie de session sans écraser les options fournies", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ soldePoints: 42 }));

    await fetchAuthentifie("/me", { headers: { "X-Test": "1" } });

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/me");
    expect(options.credentials).toBe("include");
    expect(options.headers).toEqual({ "X-Test": "1" });
  });

  test("signale une erreur réseau sans exposer de détail technique", async () => {
    fetchSimule.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(fetchAuthentifie("/me")).rejects.toBeInstanceOf(ErreurApi);
  });

  test("conserve un vrai 401 lorsque la session expire hors logout", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ message: "Session expirée." }, 401));

    await expect(fetchAuthentifie("/me")).rejects.toMatchObject({
      name: "ErreurApi",
      statut: 401,
      message: "Session expirée.",
    });
  });
});
