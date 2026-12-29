import { requeteApi } from "./api";
import type { Profil } from "./dashboard";

/**
 * Authentification email/mot de passe : appels à /auth/*.
 *
 * La session est portée par un cookie `httpOnly` posé par le backend à la
 * réponse de /auth/login et /auth/register : le jeton n'est jamais exposé
 * au JavaScript de la page, et le client n'a donc rien à stocker ni à
 * relire. La seule contrainte côté frontend est d'émettre les requêtes
 * avec `credentials: "include"`, sans quoi le cookie ne part pas et le
 * backend répond 401.
 *
 * Contrat : docs/04-api-contract.md, section Authentification.
 */

// ─── Types du contrat ────────────────────────────────────────────────────────

export interface IdentifiantsConnexion {
  email: string;
  motDePasse: string;
}

export interface IdentifiantsInscription extends IdentifiantsConnexion {
  pseudo: string;
  accepteCgu: true;
  accepteReglement: true;
  attesteMajoriteResidence: true;
  codeParrainage?: string;
}

/** Corps renvoyé par /auth/login et /auth/register : jamais de jeton. */
export interface ReponseAuth {
  pseudo: string;
  codeParrainage?: string;
  /** true signifie que le transport a accepté la demande, pas que le mail a été remis. */
  emailVerificationSent?: boolean;
}

export interface ReponseRenvoiVerificationEmail {
  message: string;
  emailSent: boolean;
}

export interface ReponseCodeParrainage {
  codeParrainage: string;
}

export interface ReponseSession {
  authentifie: boolean;
  profil: Profil | null;
}

export interface ChangementMotDePasse {
  ancienMotDePasse: string;
  nouveauMotDePasse: string;
}

export interface DemandeChangementEmail {
  newEmail: string;
  currentPassword: string;
}

export interface DemandeReinitialisationMotDePasse {
  email: string;
}

export interface ConfirmationReinitialisationMotDePasse {
  token: string;
  nouveauMotDePasse: string;
}

export class RequeteAuthentifieeAnnulee extends Error {
  constructor() {
    super("La requête authentifiée a été annulée pendant la fermeture de session.");
    this.name = "RequeteAuthentifieeAnnulee";
  }
}

let fermetureSessionEnCours = false;
let resultatFermetureSession: Promise<boolean> | null = null;
const requetesSessionEnCours = new Set<AbortController>();

function attendreFermetureSession<T>(chemin: string, options: RequestInit): Promise<T> {
  if (!resultatFermetureSession) return Promise.reject(new RequeteAuthentifieeAnnulee());
  const methode = (options.method ?? "GET").toUpperCase();
  const lectureRejouable = methode === "GET" || methode === "HEAD";
  return resultatFermetureSession.then((deconnexionReussie) => {
    if (deconnexionReussie || !lectureRejouable) throw new RequeteAuthentifieeAnnulee();
    return fetchAuthentifie<T>(chemin, options);
  });
}

// ─── Requêtes authentifiées ──────────────────────────────────────────────────

/**
 * Même signature que requeteApi, en joignant le cookie de session.
 *
 * `credentials: "include"` n'est pas activé globalement dans requeteApi :
 * les endpoints publics (tirages) n'ont aucune
 * raison de recevoir la session. Passer par ce point d'entrée unique
 * évite d'oublier l'option là où elle est indispensable.
 */
export function fetchAuthentifie<T>(
  chemin: string,
  options: RequestInit = {},
): Promise<T> {
  if (fermetureSessionEnCours) return attendreFermetureSession<T>(chemin, options);

  const methode = (options.method ?? "GET").toUpperCase();
  const lectureAnnulable = methode === "GET" || methode === "HEAD";
  if (!lectureAnnulable) {
    // Une mutation déjà envoyée peut avoir produit un effet métier côté serveur.
    // Ne pas l'aborter et ne jamais la rejouer automatiquement.
    return requeteApi<T>(chemin, {
      ...options,
      credentials: "include",
    });
  }

  const controleur = new AbortController();
  requetesSessionEnCours.add(controleur);
  return requeteApi<T>(chemin, {
    ...options,
    credentials: "include",
    signal: controleur.signal,
  })
    .catch((erreur: unknown) => {
      if (controleur.signal.aborted) return attendreFermetureSession<T>(chemin, options);
      throw erreur;
    })
    .finally(() => requetesSessionEnCours.delete(controleur));
}

// ─── Endpoints d'authentification ────────────────────────────────────────────

function authentifier(
  chemin: "/auth/login" | "/auth/register",
  identifiants: IdentifiantsConnexion | IdentifiantsInscription,
): Promise<ReponseAuth> {
  return requeteApi<ReponseAuth>(chemin, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(identifiants),
  }).then((reponse) => {
    fermetureSessionEnCours = false;
    return reponse;
  });
}

export function connexion(
  identifiants: IdentifiantsConnexion,
): Promise<ReponseAuth> {
  return authentifier("/auth/login", identifiants);
}

export function inscription(
  identifiants: IdentifiantsInscription,
): Promise<ReponseAuth> {
  return authentifier("/auth/register", identifiants);
}

/** Récupère le code de parrainage personnel du compte connecté. */
export function recupererCodeParrainage(): Promise<ReponseCodeParrainage> {
  return fetchAuthentifie<ReponseCodeParrainage>("/auth/referral-code");
}

/** État de session anonyme ou authentifiée, sans réponse 401 pour l'anonyme. */
export function recupererSession(): Promise<ReponseSession> {
  if (fermetureSessionEnCours) {
    return attendreFermetureSession<ReponseSession>("/auth/session", {});
  }
  return fetchAuthentifie<ReponseSession>("/auth/session");
}

/** Change le mot de passe et révoque les accès existants côté serveur. */
export function changerMotDePasse(
  donnees: ChangementMotDePasse,
): Promise<void> {
  return fetchAuthentifie<void>('/auth/password', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(donnees),
  });
}

/** Demande le changement d'adresse; l'adresse courante reste active jusqu'à confirmation. */
export function demanderChangementEmail(donnees: DemandeChangementEmail): Promise<void> {
  return fetchAuthentifie<void>("/auth/email-change/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(donnees),
  });
}

/** Applique la nouvelle adresse uniquement après réception du lien par e-mail. */
export function confirmerChangementEmail(token: string): Promise<void> {
  return requeteApi<void>("/auth/email-change/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
}

/** Renvoie le lien de confirmation à l'adresse en attente. */
export function renvoyerConfirmationChangementEmail(): Promise<void> {
  return fetchAuthentifie<void>("/auth/email-change/resend", { method: "POST" });
}

/** Annule la demande d'adresse en attente sans changer l'adresse courante. */
export function annulerChangementEmail(): Promise<void> {
  return fetchAuthentifie<void>("/auth/email-change/cancel", { method: "DELETE" });
}

/** Supprime le compte viewer connecté et efface sa session côté serveur. */
export function supprimerCompte(): Promise<void> {
  return fetchAuthentifie<void>("/auth/account", { method: "DELETE" });
}

/**
 * Efface le cookie de session côté serveur : un cookie `httpOnly` ne peut
 * pas être supprimé par le script de la page. L'appel réussit toujours,
 * même si la session est déjà expirée.
 */
export function deconnexion(): Promise<void> {
  if (fermetureSessionEnCours) return Promise.resolve();
  fermetureSessionEnCours = true;
  let terminerFermeture!: (deconnexionReussie: boolean) => void;
  resultatFermetureSession = new Promise<boolean>((resolve) => { terminerFermeture = resolve; });
  for (const controleur of requetesSessionEnCours) controleur.abort();
  requetesSessionEnCours.clear();

  return requeteApi<void>("/auth/logout", {
    method: "POST",
    credentials: "include",
  }).then(() => {
    terminerFermeture(true);
  }).catch((erreur: unknown) => {
    fermetureSessionEnCours = false;
    terminerFermeture(false);
    throw erreur;
  });
}

/** Demande un lien de récupération, sans révéler si l'adresse existe. */
export function demanderReinitialisationMotDePasse(email: string): Promise<void> {
  return requeteApi<void>("/auth/password-reset/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email } satisfies DemandeReinitialisationMotDePasse),
  });
}

/** Confirme le nouveau mot de passe avec le jeton à usage unique du message. */
export function confirmerReinitialisationMotDePasse(
  donnees: ConfirmationReinitialisationMotDePasse,
): Promise<void> {
  return requeteApi<void>("/auth/password-reset/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(donnees),
  });
}

/** Confirme l'adresse avec un jeton reçu dans le fragment de l'URL. */
export function confirmerAdresseEmail(token: string): Promise<void> {
  return requeteApi<void>("/auth/email-verification/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
}

/** Renvoie le lien d'activation à la session actuellement connectée. */
export function renvoyerVerificationEmail(): Promise<ReponseRenvoiVerificationEmail> {
  return fetchAuthentifie<ReponseRenvoiVerificationEmail>("/auth/email-verification/resend", {
    method: "POST",
  });
}
