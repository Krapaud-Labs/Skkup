import { beforeEach, describe, expect, test, vi } from "vitest";

const { fetchAuthentifie } = vi.hoisted(() => ({ fetchAuthentifie: vi.fn() }));
vi.mock("./auth", () => ({ fetchAuthentifie }));

import { recupererStatistiquesCompte } from "./dashboard";

describe("résumé cumulatif du compte", () => {
  beforeEach(() => vi.clearAllMocks());

  test("lit les agrégats du compte authentifié depuis l’endpoint dédié", async () => {
    const resultat = {
      validatedWatchSeconds: 3600,
      validatedWatchSessions: 12,
      bestStreak: 18,
      raffleTickets: 9,
      scratchCardsTotal: 4,
      scratchCardsScratched: 3,
      purchases: 2,
      referrals: 1,
    };
    fetchAuthentifie.mockResolvedValue(resultat);

    await expect(recupererStatistiquesCompte()).resolves.toEqual(resultat);
    expect(fetchAuthentifie).toHaveBeenCalledWith("/me/account-summary");
  });
});
