import { describe, expect, it } from "vitest";
import type { CarteAGratter } from "@/lib/dashboard";
import { libelleGainCarte } from "@/lib/scratch-card-reward";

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
