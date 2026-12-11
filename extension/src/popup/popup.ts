/**
 * Popup de l'extension : association du compte et état du suivi.
 *
 * Le jeton reçu est écrit directement dans `storage.local` par le dépôt
 * dédié : il ne transite ni par le DOM, ni par une variable globale, et
 * n'est jamais réaffiché. La popup ne fait que deux choses avec lui :
 * l'enregistrer à l'association, et le supprimer à la dissociation.
 */

import { apparier } from "../commun/endpoints";
import { ErreurApi } from "../commun/api";
import { navigateur } from "../commun/navigateur";
import type { ReponseEtatExtension } from "../commun/messages";
import type { ProgressionVisionnage } from "../commun/endpoints";
import { creerDepotJeton } from "../commun/stockage-jeton";
import type { StockageLocal } from "../commun/stockage-jeton";
import { codeComplet, formaterCodeSaisi } from "./code-appariement";
import { calculerPourcentageProgression } from "./progression";
import { choisirLangueInterface } from "./langue";

const depotJeton = creerDepotJeton(
  navigateur.storage.local as unknown as StockageLocal,
);

// ─── Éléments ────────────────────────────────────────────────────────────────

function element<T extends HTMLElement>(id: string): T {
  const trouve = document.getElementById(id);
  if (trouve === null) {
    throw new Error(`Élément introuvable dans la popup : ${id}`);
  }
  return trouve as T;
}

const sectionAppariement = element<HTMLElement>("section-appariement");
const sectionSuivi = element<HTMLElement>("section-suivi");
const liveCard = element<HTMLElement>("live-card");
const messagePointsYoutube = element<HTMLElement>("message-points-youtube");
const formulaire = element<HTMLFormElement>("formulaire-appariement");
const champCode = element<HTMLInputElement>("champ-code");
const boutonAssocier = element<HTMLButtonElement>("bouton-associer");
const boutonDissocier = element<HTMLButtonElement>("bouton-dissocier");
const pseudo = element<HTMLElement>("pseudo");
const pastille = element<HTMLElement>("pastille");
const libelleStatut = element<HTMLElement>("libelle-statut");
const chaine = element<HTMLElement>("chaine");
const message = element<HTMLElement>("message");
const accroche = element<HTMLElement>("accroche");
const texteAppariement = element<HTMLElement>("texte-appariement");
const etiquetteCode = element<HTMLElement>("etiquette-code");
const libelleAssocier = element<HTMLElement>("libelle-associer");
const aideCode = element<HTMLElement>("aide-code");
const texteConnecte = element<HTMLElement>("texte-connecte");
const libelleDissocier = element<HTMLElement>("libelle-dissocier");
const titreAppariement = element<HTMLElement>("titre-appariement");
const surTitreAppariement = element<HTMLElement>("sur-titre-appariement");
const libelleLive = element<HTMLElement>("libelle-live");
const carteProgression = element<HTMLElement>("carte-progression");
const titreProgression = element<HTMLElement>("titre-progression");
const progressionValeur = element<HTMLElement>("progression-valeur");
const progressionPiste = element<HTMLElement>("progression-piste");
const progressionRemplissage = element<HTMLElement>("progression-remplissage");
const progressionDetail = element<HTMLElement>("progression-detail");
const cartePresence = element<HTMLElement>("carte-presence");
const textePresence = element<HTMLElement>("texte-presence");
const titrePresence = element<HTMLElement>("titre-presence");
const delaiPresence = element<HTMLElement>("delai-presence");
const boutonConfirmerPresence = element<HTMLButtonElement>("bouton-confirmer-presence");
const boutonReprendreSuivi = element<HTMLButtonElement>("bouton-reprendre-suivi");

type Langue = "fr" | "en";
type Libelles = {
  appariement: string;
  accroche: string;
  texteAppariement: string;
  etiquetteCode: string;
  associer: string;
  connecte: string;
  dissocier: string;
  chaine: string;
  codeInvalide: string;
  association: string;
  associationReussie: (pseudo: string) => string;
  associationErreur: string;
  dissociation: string;
  surTitre: string;
  live: string;
  progression: string;
  validiteCode: string;
  visionnageValide: (visionnage: string, restant: string) => string;
  prochainCredit: (points: number) => string;
  plafondAtteint: string;
  pointsYoutubeSuspendus: string;
  presenceRequise: string;
  titrePresence: string;
  delaiPresence: string;
  progressionEnPause: string;
  confirmerPresence: string;
  reprendreSuivi: string;
  statuts: Record<ReponseEtatExtension["etat"], string>;
};
const libelles: Record<Langue, Libelles> = {
  fr: {
    appariement: "Associer l'extension",
    accroche: "Ton temps de visionnage compte.",
    texteAppariement: "Depuis ton compte sur le site, génère un code d'association puis recopie-le ici. Il reste valable 5 minutes.",
    etiquetteCode: "Code d'association", associer: "Associer mon compte",
    connecte: "Connecté en tant que", dissocier: "Dissocier cet appareil",
    chaine: "Chaîne suivie :", codeInvalide: "Le code compte 12 caractères.",
    association: "Association en cours…", associationReussie: (pseudo) => `Compte associé : ${pseudo}.`,
    associationErreur: "Association impossible. Réessaie.",
    dissociation: "Appareil dissocié. Le jeton reste valable côté serveur jusqu'à son expiration.",
    surTitre: "Ton compte", live: "Suivi du direct",
    progression: "Progression vers le prochain crédit de points",
    validiteCode: "Code valable 5 minutes",
    visionnageValide: (visionnage, restant) => `${visionnage} validées · ${restant} avant le prochain palier`,
    prochainCredit: (points) => `Prochain crédit estimé : +${points} points`,
    plafondAtteint: "Plafond de points du jour atteint.",
    pointsYoutubeSuspendus: "La collecte de points sur YouTube est temporairement suspendue en raison des règles YouTube sur les récompenses de visionnage.",
    presenceRequise: "Confirme ta présence dans les 15 secondes pour continuer le suivi.",
    titrePresence: "Confirme ta présence",
    delaiPresence: "15 secondes",
    progressionEnPause: "Le suivi des points est en pause. Reprends-le explicitement quand tu es prêt.",
    confirmerPresence: "Je suis là",
    reprendreSuivi: "Reprendre la progression",
    statuts: { inactif: "Aucun direct détecté", "non-apparie": "Compte non associé", "en-lecture": "Visionnage en cours", "en-pause": "Lecture en pause", "presence-requise": "Présence à confirmer", "progression-en-pause": "Progression en pause", erreur: "Suivi interrompu" },
  },
  en: {
    appariement: "Pair extension",
    accroche: "Your watch time counts.",
    texteAppariement: "From your account on the website, generate a pairing code and enter it here. It remains valid for 5 minutes.",
    etiquetteCode: "Pairing code", associer: "Pair my account",
    connecte: "Connected as", dissocier: "Unpair this device",
    chaine: "Channel followed:", codeInvalide: "The code must contain 12 characters.",
    association: "Pairing in progress…", associationReussie: (pseudo) => `Account paired: ${pseudo}.`,
    associationErreur: "Pairing failed. Please try again.",
    dissociation: "Device unpaired. The token remains valid on the server until it expires.",
    surTitre: "Your account", live: "Live tracking",
    progression: "Progress toward the next points credit",
    validiteCode: "Code valid for 5 minutes",
    visionnageValide: (visionnage, restant) => `${visionnage} validated · ${restant} until the next milestone`,
    prochainCredit: (points) => `Next estimated credit: +${points} points`,
    plafondAtteint: "Daily points cap reached.",
    pointsYoutubeSuspendus: "Points collection on YouTube is temporarily paused due to YouTube rules on viewing rewards.",
    presenceRequise: "Confirm you are present within 15 seconds to keep tracking.",
    titrePresence: "Confirm your presence",
    delaiPresence: "15 seconds",
    progressionEnPause: "Points tracking is paused. Resume it explicitly when you are ready.",
    confirmerPresence: "I'm here",
    reprendreSuivi: "Resume progress",
    statuts: { inactif: "No live stream detected", "non-apparie": "Account not paired", "en-lecture": "Watching in progress", "en-pause": "Playback paused", "presence-requise": "Presence check", "progression-en-pause": "Progress paused", erreur: "Tracking interrupted" },
  },
};
let langueActive: Langue = "fr";
let dernierEtat: ReponseEtatExtension | null = null;
function appliquerLangue(langue: Langue): void {
  langueActive = langue;
  const textes = libelles[langue];
  titreAppariement.textContent = textes.appariement;
  surTitreAppariement.textContent = textes.surTitre;
  libelleLive.textContent = textes.live;
  titreProgression.textContent = textes.progression;
  accroche.textContent = textes.accroche;
  texteAppariement.textContent = textes.texteAppariement;
  etiquetteCode.textContent = textes.etiquetteCode;
  libelleAssocier.textContent = textes.associer;
  aideCode.textContent = textes.validiteCode;
  texteConnecte.firstChild!.textContent = `${textes.connecte} `;
  libelleDissocier.textContent = textes.dissocier;
  document.documentElement.lang = langue;
  progressionPiste.setAttribute("aria-label", textes.progression);
  if (dernierEtat !== null) {
    rendre(dernierEtat, false);
    if (dernierEtat.messageErreur !== null) void rafraichir();
  }
}
appliquerLangue(
  choisirLangueInterface(
    navigator.languages?.length > 0 ? navigator.languages : [navigator.language],
  ),
);

// ─── Rendu ───────────────────────────────────────────────────────────────────

const PASTILLES_STATUT: Record<ReponseEtatExtension["etat"], string> = {
  inactif: "", "non-apparie": "probleme", "en-lecture": "active", "en-pause": "attente", "presence-requise": "attente", "progression-en-pause": "probleme", erreur: "probleme",
};

function afficherMessage(texte: string, variante: "" | "erreur" | "succes"): void {
  message.textContent = texte;
  message.className = variante === "" ? "message" : `message ${variante}`;
}

function rendre(etat: ReponseEtatExtension, afficherErreur = true): void {
  dernierEtat = etat;
  const apparie = etat.pseudo !== null;
  sectionAppariement.hidden = apparie;
  sectionSuivi.hidden = !apparie;
  messagePointsYoutube.hidden = !etat.pointsYouTubeSuspendus;
  messagePointsYoutube.textContent = etat.pointsYouTubeSuspendus
    ? libelles[langueActive].pointsYoutubeSuspendus
    : "";
  if (!apparie) {
    return;
  }

  pseudo.textContent = etat.pseudo;
  const libelle = libelles[langueActive].statuts[etat.etat];
  libelleStatut.textContent = libelle;
  pastille.className = `repere-etat ${PASTILLES_STATUT[etat.etat]}`.trim();
  libelleStatut.className = `badge-statut ${PASTILLES_STATUT[etat.etat]}`.trim();
  cartePresence.hidden = etat.etat !== "presence-requise" && etat.etat !== "progression-en-pause";
  boutonConfirmerPresence.hidden = etat.etat !== "presence-requise";
  boutonReprendreSuivi.hidden = etat.etat !== "progression-en-pause";
  textePresence.textContent = etat.etat === "presence-requise"
    ? libelles[langueActive].presenceRequise
    : etat.etat === "progression-en-pause"
      ? libelles[langueActive].progressionEnPause
      : "";
  titrePresence.textContent = libelles[langueActive].titrePresence;
  delaiPresence.textContent = libelles[langueActive].delaiPresence;
  boutonConfirmerPresence.textContent = libelles[langueActive].confirmerPresence;
  boutonReprendreSuivi.textContent = libelles[langueActive].reprendreSuivi;

  chaine.hidden = etat.chaine === null;
  liveCard.hidden = etat.chaine === null;
  chaine.textContent = etat.chaine === null ? "" : `${libelles[langueActive].chaine} ${etat.chaine}`;

  rendreProgression(
    etat.pointsYouTubeSuspendus ? null : etat.progressionVisionnage ?? null,
  );

  if (afficherErreur && etat.messageErreur !== null) {
    afficherMessage(etat.messageErreur, "erreur");
  }
}

/** Seules les durées calculées côté serveur alimentent cette barre. */
function rendreProgression(
  progression: ProgressionVisionnage | null,
): void {
  carteProgression.hidden = progression === null;
  if (progression === null) return;

  const plafondAtteint = progression.statut === "PLAFOND_ATTEINT";
  const secondesRestantes = progression.secondesAvantProchainPalier ?? 0;
  const pourcentage = calculerPourcentageProgression(progression);
  progressionRemplissage.style.width = `${pourcentage}%`;
  progressionPiste.setAttribute("aria-valuemin", "0");
  progressionPiste.setAttribute("aria-valuemax", "100");
  progressionPiste.setAttribute("aria-valuenow", `${Math.round(pourcentage)}`);

  const formaterDuree = (secondes: number): string => {
    const minutes = Math.floor(Math.max(0, secondes) / 60);
    const heures = Math.floor(minutes / 60);
    const minutesRestantes = minutes % 60;
    if (heures > 0) return `${heures} h ${minutesRestantes} min`;
    return `${minutes} min`;
  };

  progressionValeur.textContent = plafondAtteint
    ? "100 %"
    : `${Math.round(pourcentage)} %`;
  progressionDetail.textContent = plafondAtteint
    ? libelles[langueActive].plafondAtteint
    : `${libelles[langueActive].visionnageValide(
        formaterDuree(progression.secondesValideesJour),
        formaterDuree(secondesRestantes),
      )} · ${libelles[langueActive].prochainCredit(progression.pointsProchainCredit)}`;
}

/**
 * Le service worker connaît l'état de suivi ; s'il ne répond pas (il
 * vient d'être arrêté, ou aucune page de direct n'est ouverte), on se
 * rabat sur le seul fait d'être associé ou non.
 */
async function rafraichir(): Promise<void> {
  try {
    const etat = (await navigateur.runtime.sendMessage({
      type: "etat-extension",
      langue: langueActive,
    })) as ReponseEtatExtension | undefined;
    if (etat) {
      rendre(etat);
      return;
    }
  } catch {
    // Service worker indisponible : repli ci-dessous.
  }
  const appariement = await depotJeton.lire();
  rendre({
    etat: appariement === null ? "non-apparie" : "inactif",
    pseudo: appariement?.pseudo ?? null,
    chaine: null,
    messageErreur: null,
  });
}

// ─── Interactions ────────────────────────────────────────────────────────────

champCode.addEventListener("input", () => {
  champCode.value = formaterCodeSaisi(champCode.value);
});

formulaire.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  const code = champCode.value;
  if (!codeComplet(code)) {
    afficherMessage(libelles[langueActive].codeInvalide, "erreur");
    champCode.focus();
    return;
  }

  boutonAssocier.disabled = true;
  afficherMessage(libelles[langueActive].association, "");

  void apparier(code)
    .then(async (reponse) => {
      await depotJeton.enregistrer({
        jeton: reponse.jetonExtension,
        expireAt: reponse.expireAt,
        pseudo: reponse.pseudo,
      });
      // Le service worker doit repartir sur une base neutre : la session
      // éventuellement ouverte l'était pour un autre jeton.
      await navigateur.runtime
        .sendMessage({ type: "appariement-modifie" })
        .catch(() => undefined);
      champCode.value = "";
      afficherMessage(libelles[langueActive].associationReussie(reponse.pseudo), "succes");
      await rafraichir();
    })
    .catch((exception: unknown) => {
      afficherMessage(
        exception instanceof ErreurApi
          ? exception.message
          : libelles[langueActive].associationErreur,
        "erreur",
      );
    })
    .finally(() => {
      boutonAssocier.disabled = false;
    });
});

boutonDissocier.addEventListener("click", () => {
  void (async () => {
    await depotJeton.effacer();
    await navigateur.runtime
      .sendMessage({ type: "appariement-modifie" })
      .catch(() => undefined);
    afficherMessage(
      libelles[langueActive].dissociation,
      "",
    );
    await rafraichir();
  })();
});

boutonConfirmerPresence.addEventListener("click", () => {
  void (async () => {
    const confirmee = await navigateur.runtime.sendMessage({ type: "confirmer-presence" });
    if (!confirmee) {
      afficherMessage(libelles[langueActive].progressionEnPause, "erreur");
    }
    await rafraichir();
  })();
});

boutonReprendreSuivi.addEventListener("click", () => {
  void (async () => {
    const reprise = await navigateur.runtime.sendMessage({ type: "reprendre-suivi" });
    if (!reprise) {
      afficherMessage(
        langueActive === "fr"
          ? "La reprise n’a pas abouti. Vérifie la connexion et réessaie."
          : "Could not resume tracking. Check your connection and try again.",
        "erreur",
      );
    }
    await rafraichir();
  })();
});

navigateur.runtime.onMessage.addListener((messageRecu: unknown) => {
  if (
    typeof messageRecu === "object" && messageRecu !== null &&
    (messageRecu as { type?: unknown }).type === "rafraichir-popup"
  ) {
    void rafraichir();
  }
});

void rafraichir();
