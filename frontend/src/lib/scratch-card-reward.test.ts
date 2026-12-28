import { describe, expect, it } from "vitest";
import type { CarteAGratter } from "@/lib/dashboard";
import { dispositionIllustrationCarteParPalier, libelleGainCarte } from "@/lib/scratch-card-reward";

const carte = (gainType: string | null, gainMontant: number | null): CarteAGratter => ({
  id: "scratch-card-1",
  userId: "user-1",
  streakPalier: 7,
  grattee: true,
  gainType,
  gainMontant,
  createdAt: "2026-12-09T00:00:00.000Z",
  gratteeAt: "2026-12-09T00:01:00.000Z",
});

describe("libelleGainCarte", () => {
  it("annonce un gain Classic de nouvelle carte à gratter", () => {
    expect(libelleGainCarte(carte("scratch_card", 1), false)).toBe("Carte à gratter");
    expect(libelleGainCarte(carte("scratch_card", 1), true)).toBe("Scratch card");
  });

  it("garde le libellé de ticket de tirage pour le gain Premium", () => {
    expect(libelleGainCarte({ ...carte("ticket", 1), streakPalier: 14 }, false)).toBe("Ticket de tirage");
    expect(libelleGainCarte({ ...carte("ticket", 1), streakPalier: 14 }, true)).toBe("Draw ticket");
  });
});

describe("dispositionIllustrationCarteParPalier", () => {
  it("limite le libellé Premium à sa plaque sans modifier la zone Classic", () => {
    expect(dispositionIllustrationCarteParPalier(14).reveal.maxWidth).toBe("27%");
    expect(dispositionIllustrationCarteParPalier(14).reveal.fontSize).toBe("clamp(.85rem, 2.8vw, 1.35rem)");
    expect(dispositionIllustrationCarteParPalier(7).reveal.maxWidth).toBe("78%");
    expect(dispositionIllustrationCarteParPalier(7).reveal.fontSize).toBe("clamp(1.15rem, 4.7vw, 2.1rem)");
  });
});
