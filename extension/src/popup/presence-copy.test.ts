import { describe, expect, it } from "vitest";
import { copierPresence } from "./presence-copy";

describe("copierPresence", () => {
  it("garde le défi actif distinct en français", () => {
    expect(copierPresence("fr", "presence-requise")).toEqual({
      titre: "Confirme ta présence",
      badge: "15 secondes",
      message: "Confirme ta présence dans les 15 secondes pour continuer le suivi.",
      action: "confirmer",
      libelleAction: "Je suis là",
    });
  });

  it("remplace le compte à rebours par un état expiré et conserve la reprise en français", () => {
    expect(copierPresence("fr", "progression-en-pause")).toEqual({
      titre: "Suivi en pause",
      badge: "Défi expiré",
      message: "Le délai de confirmation est écoulé. Reprends le suivi quand tu es prêt.",
      action: "reprendre",
      libelleAction: "Reprendre la progression",
    });
  });

  it("garde le défi actif distinct en anglais", () => {
    expect(copierPresence("en", "presence-requise")).toMatchObject({
      titre: "Confirm your presence",
      badge: "15 seconds",
      action: "confirmer",
      libelleAction: "I'm here",
    });
  });

  it("indique l'expiration et conserve la reprise en anglais", () => {
    expect(copierPresence("en", "progression-en-pause")).toEqual({
      titre: "Tracking paused",
      badge: "Check expired",
      message: "The confirmation window expired. Resume tracking when you're ready.",
      action: "reprendre",
      libelleAction: "Resume progress",
    });
  });
});
