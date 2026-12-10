/**
 * Service worker de l'extension : câblage entre les API du navigateur et
 * l'orchestrateur de session, qui porte toute la logique.
 *
 * L'état de suivi est rangé dans `storage.session` et non dans
 * `storage.local` : il n'a aucune raison de survivre à la fermeture du
 * navigateur, et ce stockage n'est pas écrit sur disque. Le jeton
 * d'appariement, lui, doit survivre aux redémarrages et vit donc dans
 * `storage.local`.
 */

import type { Runtime } from "webextension-polyfill";
import { navigateur } from "../commun/navigateur";
import { ALARME_HEARTBEAT, ALARME_PRESENCE } from "../commun/config";
import {
  envoyerHeartbeat,
  fermerSession,
  ouvrirSession,
} from "../commun/endpoints";
import type { MessageExtension } from "../commun/messages";
import { estMessageExtension } from "../commun/messages";
import { creerDepotJeton } from "../commun/stockage-jeton";
import type { StockageLocal } from "../commun/stockage-jeton";
import {
  ETAT_INITIAL,
  creerOrchestrateur,
  type EtatOrchestrateur,
} from "./orchestrateur";

// ─── Dépôts ──────────────────────────────────────────────────────────────────

const depotJeton = creerDepotJeton(
  navigateur.storage.local as unknown as StockageLocal,
);

const CLE_ETAT = "suivi";

const depotEtat = {
  async lire(): Promise<EtatOrchestrateur> {
    const stocke = await navigateur.storage.session.get(CLE_ETAT);
    // Un service worker relancé retrouve un stockage vide au premier
    // démarrage du navigateur : on repart d'un état neutre.
    return (stocke[CLE_ETAT] as EtatOrchestrateur | undefined) ?? ETAT_INITIAL;
  },
  async ecrire(etat: EtatOrchestrateur): Promise<void> {
    await navigateur.storage.session.set({ [CLE_ETAT]: etat });
  },
};

// ─── Orchestrateur ───────────────────────────────────────────────────────────

const orchestrateur = creerOrchestrateur({
  depot: depotEtat,
  lireJeton: async () => (await depotJeton.lire())?.jeton ?? null,
  ouvrirSession: (jeton, page) =>
    ouvrirSession(jeton, page.plateforme, page.identifiantChaine),
  envoyerHeartbeat: (jeton, sessionId, position) =>
    envoyerHeartbeat(jeton, sessionId, position, true),
  fermerSession,
});

let timerExpirationPresence: ReturnType<typeof setTimeout> | null = null;
let echeanceTimerPresence: number | null = null;
let fileEvenements = Promise.resolve();

function enSerie<T>(tache: () => Promise<T>): Promise<T> {
  const resultat = fileEvenements.then(tache, tache);
  fileEvenements = resultat.then(() => undefined, () => undefined);
  return resultat;
}

async function notifierPopup(): Promise<void> {
  await navigateur.runtime.sendMessage({ type: "rafraichir-popup" }).catch(() => undefined);
}

async function ouvrirPopupPresence(): Promise<void> {
  await navigateur.action.setBadgeText({ text: "!" });
  await navigateur.action.setBadgeBackgroundColor({ color: "#d97706" });
  await navigateur.action.setTitle({ title: "Skkup : confirme ta présence" });

  // `chrome.action.openPopup()` est disponible depuis Chrome 127. Sur les
  // versions antérieures et si Chrome refuse l'ouverture, le badge reste un
  // signal visible et l'utilisateur peut ouvrir la popup lui-même.
  try {
    const actionChrome = globalThis.chrome?.action as typeof chrome.action & {
      openPopup?: () => Promise<void>;
    } | undefined;
    if (actionChrome?.openPopup) {
      await actionChrome.openPopup();
    }
  } catch {
    // L'API peut refuser une ouverture automatique; le badge est le fallback.
  }
  await notifierPopup();
}

async function synchroniserAlarmePresence(): Promise<void> {
  const etat = await depotEtat.lire();
  if (
    etat.sessionId !== null &&
    etat.enLecture &&
    !etat.presenceRequise &&
    !etat.presenceEnPause &&
    typeof etat.prochainControlePresenceMs === "number"
  ) {
    await navigateur.alarms.create(ALARME_PRESENCE, {
      when: etat.prochainControlePresenceMs,
    });
  } else {
    await navigateur.alarms.clear(ALARME_PRESENCE);
  }
}

function synchroniserTimerExpiration(echeance: number | null): void {
  if (echeance === echeanceTimerPresence) return;
  if (timerExpirationPresence !== null) clearTimeout(timerExpirationPresence);
  timerExpirationPresence = null;
  echeanceTimerPresence = echeance;
  if (echeance === null) return;

  timerExpirationPresence = setTimeout(() => {
    timerExpirationPresence = null;
    echeanceTimerPresence = null;
    void enSerie(traiterControlePresence);
  }, Math.max(0, echeance - Date.now()));
}

async function traiterControlePresence(): Promise<void> {
  const avant = await depotEtat.lire();
  const resultat = await orchestrateur.verifierPresence();
  const apres = await depotEtat.lire();
  synchroniserTimerExpiration(
    apres.presenceRequise ? apres.echeancePresenceMs : null,
  );
  await synchroniserAlarmePresence();
  if (resultat === "question" && !avant.presenceRequise) {
    await ouvrirPopupPresence();
  } else if (resultat === "pause") {
    await navigateur.action.setBadgeText({ text: "!" });
    await navigateur.action.setBadgeBackgroundColor({ color: "#b91c1c" });
    await navigateur.action.setTitle({ title: "Skkup : progression en pause" });
    await notifierPopup();
  }
}

async function finaliserEvenementPresence(presenceEtaitRequise: boolean): Promise<void> {
  const etat = await depotEtat.lire();
  synchroniserTimerExpiration(
    etat.presenceRequise ? etat.echeancePresenceMs : null,
  );
  await synchroniserAlarmePresence();
  if (etat.presenceRequise && !presenceEtaitRequise) {
    await ouvrirPopupPresence();
  } else if (etat.presenceEnPause) {
    await navigateur.action.setBadgeText({ text: "!" });
    await navigateur.action.setBadgeBackgroundColor({ color: "#b91c1c" });
    await navigateur.action.setTitle({ title: "Skkup : progression en pause" });
    await notifierPopup();
  } else if (!etat.presenceRequise) {
    await navigateur.action.setBadgeText({ text: "" });
    await navigateur.action.setTitle({ title: "Skkup" });
  }
}

// ─── Messages ────────────────────────────────────────────────────────────────

navigateur.runtime.onMessage.addListener(
  (message: unknown, expediteur: Runtime.MessageSender) => enSerie(async () => {
    // Deux filtres avant toute action : l'émetteur doit être un contexte
    // de cette extension (script de contenu ou popup), et le message doit
    // avoir la forme attendue. Le script de contenu vit dans des pages
    // tierces et en tire une partie du contenu du message : rien de ce qui
    // arrive ici n'est traité comme fiable sur parole.
    if (expediteur?.id !== navigateur.runtime.id) {
      return undefined;
    }
    if (!estMessageExtension(message)) {
      return undefined;
    }
    const recu: MessageExtension = message;
    switch (recu.type) {
      case "etat-lecture": {
        const avant = await depotEtat.lire();
        await orchestrateur.signalerEtatLecture(recu);
        await finaliserEvenementPresence(avant.presenceRequise);
        return undefined;
      }
      case "fin-page": {
        await orchestrateur.terminerPage();
        await finaliserEvenementPresence(false);
        return undefined;
      }
      case "appariement-modifie":
        // Un nouvel appariement (ou un désappariement) rend la session en
        // cours inexploitable : on repart de zéro plutôt que de continuer
        // à battre pour un jeton qui n'est plus celui de l'utilisateur.
        await orchestrateur.terminerPage();
        await finaliserEvenementPresence(false);
        return undefined;
      case "confirmer-presence": {
        const confirmee = await orchestrateur.confirmerPresence();
        await finaliserEvenementPresence(true);
        if (confirmee) {
          await navigateur.action.setBadgeText({ text: "" });
          await navigateur.action.setTitle({ title: "Skkup" });
        }
        return confirmee;
      }
      case "reprendre-suivi": {
        const reprise = await orchestrateur.reprendreSuivi();
        await finaliserEvenementPresence(false);
        if (reprise) {
          await navigateur.action.setBadgeText({ text: "" });
          await navigateur.action.setTitle({ title: "Skkup" });
        }
        return reprise;
      }
      case "rafraichir-popup":
        return undefined;
      case "etat-extension":
        return depotJeton
          .lire()
          .then((appariement) =>
            orchestrateur.etatPourPopup(
              appariement?.pseudo ?? null,
              recu.langue ?? "fr",
            ),
          );
      default:
        return undefined;
    }
  }),
);

// ─── Chien de garde ──────────────────────────────────────────────────────────

// Un onglet fermé brutalement n'envoie pas toujours son `pagehide` : sans
// ce réveil périodique, la session resterait ouverte côté serveur.
navigateur.alarms.create(ALARME_HEARTBEAT, { periodInMinutes: 1 });

navigateur.alarms.onAlarm.addListener((alarme) => {
  void enSerie(async () => {
    if (alarme.name === ALARME_HEARTBEAT) {
      await orchestrateur.verifierSilence();
      await traiterControlePresence();
    } else if (alarme.name === ALARME_PRESENCE) {
      await traiterControlePresence();
    }
  });
});

// Chrome peut effacer les alarmes à la fermeture du navigateur. Les alarmes
// sont donc reconstruites depuis storage.session à chaque réveil du worker.
void enSerie(async () => {
  await navigateur.alarms.create(ALARME_HEARTBEAT, { periodInMinutes: 1 });
  const etat = await depotEtat.lire();
  synchroniserTimerExpiration(
    etat.presenceRequise ? etat.echeancePresenceMs : null,
  );
  await synchroniserAlarmePresence();
  if (etat.presenceRequise) await ouvrirPopupPresence();
});
