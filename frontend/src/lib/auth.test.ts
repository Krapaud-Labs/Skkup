import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ErreurApi } from "./api";
import { confirmerAdresseEmail, confirmerReinitialisationMotDePasse, connexion, demanderReinitialisationMotDePasse, deconnexion, fetchAuthentifie, inscription, renvoyerVerificationEmail } from "./auth";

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

    expect(localStorageSimule.setItem).not.toHaveBeenCalled();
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
      accepteReglement: true,
    });

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/register");
    expect(JSON.parse(options.body)).toEqual({
      email: "lyra@example.com",
      motDePasse: "motdepasse123",
      pseudo: "Lyra",
      accepteReglement: true,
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
});

describe("parcours email", () => {
  test("demande de réinitialisation neutre poste l'adresse sans stockage de jeton", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ message: "Si un compte correspond à cette adresse, la demande sera traitée." }, 202));
    await demanderReinitialisationMotDePasse("user@example.com");
    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/password-reset/request");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ email: "user@example.com" });
    expect(options.credentials).toBeUndefined();
    expect(localStorageSimule.setItem).not.toHaveBeenCalled();
    expect(sessionStorageSimule.setItem).not.toHaveBeenCalled();
  });

  test("confirme le nouveau mot de passe et l'adresse avec les jetons du lien", async () => {
    fetchSimule.mockResolvedValue(new Response(null, { status: 204 }));
    await confirmerReinitialisationMotDePasse({ token: "r".repeat(64), nouveauMotDePasse: "SecurePassword123!" });
    await confirmerAdresseEmail("v".repeat(64));
    expect(fetchSimule.mock.calls[0][0]).toContain("/auth/password-reset/confirm");
    expect(JSON.parse(fetchSimule.mock.calls[0][1].body)).toEqual({ token: "r".repeat(64), nouveauMotDePasse: "SecurePassword123!" });
    expect(fetchSimule.mock.calls[1][0]).toContain("/auth/email-verification/confirm");
    expect(JSON.parse(fetchSimule.mock.calls[1][1].body)).toEqual({ token: "v".repeat(64) });
    expect(fetchSimule.mock.calls.slice(0, 2).every(([, options]) => options.credentials === undefined)).toBe(true);
  });

  test("renvoie une vérification par la session courante sans corps", async () => {
    fetchSimule.mockResolvedValue(reponseJson({ message: "La demande a été traitée." }, 202));
    await renvoyerVerificationEmail();
    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toContain("/auth/email-verification/resend");
    expect(options.method).toBe("POST");
    expect(options.body).toBeUndefined();
    expect(options.credentials).toBe("include");
  });
});
