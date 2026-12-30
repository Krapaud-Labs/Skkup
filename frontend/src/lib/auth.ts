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
let fermetureSessionAmbigue = false;
let resultatFermetureSession: Promise<boolean> | null = null;
const requetesSessionEnCours = new Set<AbortController>();
let idFermetureSession: string | null = null;
const CLE_ETAT_SESSION_INTER_ONGLETS = "skkup:session:logout-state";
const DELAI_MAX_FERMETURE_SESSION_MS = 60_000;
let minuteurFermetureSession: ReturnType<typeof setTimeout> | null = null;
const fermeturesExpirees = new Set<string>();

type MessageSessionInterOnglets =
  | { type: "logout-start"; id: string }
  | { type: "logout-finish"; id: string; sessionClosed: boolean }
  | { type: "session-opened" };

function creerCanalSessionInterOnglets(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  try {
    return new BroadcastChannel("skkup:session");
  } catch {
    return null;
  }
}

const canalSessionInterOnglets = creerCanalSessionInterOnglets();

interface EtatSessionInterOnglets {
  etat: "pending" | "closed" | "open";
  id: string;
  startedAt?: number;
}

function lireEtatSessionInterOnglets(): EtatSessionInterOnglets | null {
  if (typeof window === "undefined") return null;
  try {
    const valeur: unknown = JSON.parse(window.localStorage.getItem(CLE_ETAT_SESSION_INTER_ONGLETS) ?? "null");
    if (typeof valeur !== "object" || valeur === null) return null;
    const etat = valeur as Partial<EtatSessionInterOnglets>;
    return (etat.etat === "pending" || etat.etat === "closed" || etat.etat === "open") && typeof etat.id === "string"
      ? {
          etat: etat.etat,
          id: etat.id,
          ...(etat.etat === "pending" && typeof etat.startedAt === "number" && Number.isFinite(etat.startedAt)
            ? { startedAt: etat.startedAt }
            : {}),
        }
      : null;
  } catch {
    return null;
  }
}

function enregistrerEtatSessionInterOnglets(etat: EtatSessionInterOnglets): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CLE_ETAT_SESSION_INTER_ONGLETS, JSON.stringify(etat));
  } catch {
    // Le canal de diffusion continue de synchroniser les onglets ouverts.
  }
}

function commencerFermetureSession(id: string, startedAt = Date.now()): void {
  if (minuteurFermetureSession !== null) clearTimeout(minuteurFermetureSession);
  fermetureSessionEnCours = true;
  fermetureSessionAmbigue = false;
  idFermetureSession = id;
  resultatFermetureSession = new Promise<boolean>((resolve) => {
    terminerFermetureSession = resolve;
  });
  for (const controleur of requetesSessionEnCours) controleur.abort();
  requetesSessionEnCours.clear();
  const horodatageDemarrage = Number.isFinite(startedAt) ? Math.min(startedAt, Date.now()) : Date.now();
  const delaiRestant = Math.max(0, DELAI_MAX_FERMETURE_SESSION_MS - (Date.now() - horodatageDemarrage));
  minuteurFermetureSession = setTimeout(() => {
    if (idFermetureSession !== id) return;
    fermeturesExpirees.add(id);
    if (fermeturesExpirees.size > 16) {
      const plusAncienId = fermeturesExpirees.values().next().value;
      if (plusAncienId) fermeturesExpirees.delete(plusAncienId);
    }
    const etat = lireEtatSessionInterOnglets();
    if (etat?.etat === "pending" && etat.id === id) {
      enregistrerEtatSessionInterOnglets({ etat: "closed", id });
    }
    minuteurFermetureSession = null;
    terminerFermetureSessionPour(id, true);
    fermetureSessionAmbigue = true;
  }, delaiRestant);
}

let terminerFermetureSession: ((success: boolean) => void) | null = null;

function terminerFermetureSessionPour(id: string, success: boolean): void {
  if (idFermetureSession !== id) {
    if (!fermeturesExpirees.has(id)) return;
    fermeturesExpirees.delete(id);
    if (success) {
      fermerSessionLocalement(id);
    }
    return;
  }
  if (minuteurFermetureSession !== null) clearTimeout(minuteurFermetureSession);
  minuteurFermetureSession = null;
  if (!success) fermetureSessionEnCours = false;
  fermetureSessionAmbigue = false;
  idFermetureSession = null;
  terminerFermetureSession?.(success);
  terminerFermetureSession = null;
}

function fermerSessionLocalement(id: string): void {
  if (idFermetureSession !== null && idFermetureSession !== id) {
    terminerFermetureSessionPour(idFermetureSession, true);
  }
  if (!fermetureSessionEnCours) commencerFermetureSession(id);
  if (idFermetureSession === id) terminerFermetureSessionPour(id, true);
  enregistrerEtatSessionInterOnglets({ etat: "closed", id });
}

function synchroniserFermetureDepuisStockage(): void {
  const etat = lireEtatSessionInterOnglets();
  if (!etat) return;
  if (etat.etat === "pending" && !fermetureSessionEnCours) {
    commencerFermetureSession(etat.id);
  } else if (etat.etat === "closed" && !fermetureSessionEnCours) {
    commencerFermetureSession(etat.id);
    terminerFermetureSessionPour(etat.id, true);
  } else if (etat.etat === "open" && fermetureSessionEnCours) {
    if (idFermetureSession !== null) terminerFermetureSessionPour(idFermetureSession, false);
    else {
      fermetureSessionEnCours = false;
      resultatFermetureSession = Promise.resolve(false);
    }
  }
}

canalSessionInterOnglets?.addEventListener("message", (event: MessageEvent<unknown>) => {
  const message = event.data as Partial<MessageSessionInterOnglets> | null;
  if (!message || typeof message !== "object") return;
  if (message.type === "logout-start" && typeof message.id === "string" && !fermetureSessionEnCours) {
    commencerFermetureSession(message.id);
  } else if (message.type === "logout-finish" && typeof message.id === "string" && typeof message.sessionClosed === "boolean") {
    terminerFermetureSessionPour(message.id, message.sessionClosed);
  } else if (message.type === "session-opened") {
    if (idFermetureSession !== null) terminerFermetureSessionPour(idFermetureSession, false);
    else if (fermetureSessionEnCours) {
      fermetureSessionEnCours = false;
      fermetureSessionAmbigue = false;
      resultatFermetureSession = Promise.resolve(false);
    }
  }
});

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== CLE_ETAT_SESSION_INTER_ONGLETS) return;
    const etat = lireEtatSessionInterOnglets();
    if (!etat) return;
    if (etat.etat === "pending" && !fermetureSessionEnCours) commencerFermetureSession(etat.id, etat.startedAt ?? Date.now());
    else if (etat.etat === "closed") {
      if (!fermetureSessionEnCours) commencerFermetureSession(etat.id);
      terminerFermetureSessionPour(etat.id, true);
    } else if (etat.etat === "open" && fermetureSessionEnCours) {
      if (idFermetureSession !== null) terminerFermetureSessionPour(idFermetureSession, false);
      else {
        fermetureSessionEnCours = false;
        fermetureSessionAmbigue = false;
        resultatFermetureSession = Promise.resolve(false);
      }
    }
  });
}

function diffuserSession(message: MessageSessionInterOnglets): void {
  try {
    canalSessionInterOnglets?.postMessage(message);
  } catch {
    // Le canal peut être indisponible dans un contexte navigateur isolé.
    // Le verrou local reste actif pour l’onglet qui a lancé l’action.
  }
}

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
  synchroniserFermetureDepuisStockage();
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

async function authentifier(
  chemin: "/auth/login" | "/auth/register",
  identifiants: IdentifiantsConnexion | IdentifiantsInscription,
): Promise<ReponseAuth> {
  synchroniserFermetureDepuisStockage();
  if (fermetureSessionEnCours && resultatFermetureSession) await resultatFermetureSession;
  const reponse = await requeteApi<ReponseAuth>(chemin, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(identifiants),
  });
  fermetureSessionEnCours = false;
  fermetureSessionAmbigue = false;
  enregistrerEtatSessionInterOnglets({ etat: "open", id: `${Date.now()}` });
  idFermetureSession = null;
  terminerFermetureSession?.(false);
  terminerFermetureSession = null;
  diffuserSession({ type: "session-opened" });
  return reponse;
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
  if (idFermetureSession !== null || (fermetureSessionEnCours && !fermetureSessionAmbigue)) return Promise.resolve();
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const startedAt = Date.now();
  commencerFermetureSession(id, startedAt);
  enregistrerEtatSessionInterOnglets({ etat: "pending", id, startedAt });
  diffuserSession({ type: "logout-start", id });

  return requeteApi<void>("/auth/logout", {
    method: "POST",
    credentials: "include",
  }).then(() => {
    fermerSessionLocalement(id);
    diffuserSession({ type: "logout-finish", id, sessionClosed: true });
  }).catch((erreur: unknown) => {
    // Le contrôleur serveur efface aussi le cookie lorsqu’il renvoie une erreur.
    // Une erreur réseau est ambiguë de la même façon: le serveur a pu terminer
    // le logout sans que sa réponse atteigne ce navigateur.
    fermerSessionLocalement(id);
    fermetureSessionAmbigue = true;
    diffuserSession({ type: "logout-finish", id, sessionClosed: true });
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
