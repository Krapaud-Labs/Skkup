export type LanguePresence = "fr" | "en";
export type EtatPresenceVisuel = "presence-requise" | "progression-en-pause";

export type CopiePresence = {
  titre: string;
  badge: string;
  message: string;
  action: "confirmer" | "reprendre";
  libelleAction: string;
};

const COPIES: Record<LanguePresence, Record<EtatPresenceVisuel, CopiePresence>> = {
  fr: {
    "presence-requise": {
      titre: "Confirme ta présence",
      badge: "15 secondes",
      message: "Confirme ta présence dans les 15 secondes pour continuer le suivi.",
      action: "confirmer",
      libelleAction: "Je suis là",
    },
    "progression-en-pause": {
      titre: "Suivi en pause",
      badge: "Défi expiré",
      message: "Le délai de confirmation est écoulé. Reprends le suivi quand tu es prêt.",
      action: "reprendre",
      libelleAction: "Reprendre la progression",
    },
  },
  en: {
    "presence-requise": {
      titre: "Confirm your presence",
      badge: "15 seconds",
      message: "Confirm you are present within 15 seconds to keep tracking.",
      action: "confirmer",
      libelleAction: "I'm here",
    },
    "progression-en-pause": {
      titre: "Tracking paused",
      badge: "Check expired",
      message: "The confirmation window expired. Resume tracking when you're ready.",
      action: "reprendre",
      libelleAction: "Resume progress",
    },
  },
};

export function copierPresence(
  langue: LanguePresence,
  etat: EtatPresenceVisuel,
): CopiePresence {
  return COPIES[langue][etat];
}
