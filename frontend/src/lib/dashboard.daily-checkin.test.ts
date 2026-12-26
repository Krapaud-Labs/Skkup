import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { fetchAuthentifie } = vi.hoisted(() => ({ fetchAuthentifie: vi.fn() }));
vi.mock("./auth", () => ({ fetchAuthentifie }));

import { enregistrerVisiteQuotidienne } from "./dashboard";

const reponse = {
  streakActuel: 1,
  streakMax: 1,
  soldePoints: 120,
  pointsCredites: 0,
  cartesDebloquees: [{ id: "scratch-1", streakPalier: 1 }],
};

function simulerFuseauNavigateur(timeZone: string) {
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
    locale: "fr-FR",
    calendar: "gregory",
    numberingSystem: "latn",
    timeZone,
  } as ReturnType<Intl.DateTimeFormat["resolvedOptions"]>);
}

describe("check-in quotidien et fuseau local", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchAuthentifie.mockResolvedValue(reponse);
  });

  afterEach(() => vi.restoreAllMocks());

  test("transmet le fuseau IANA détecté par le navigateur au premier check-in", async () => {
    simulerFuseauNavigateur("Pacific/Tahiti");

    await expect(enregistrerVisiteQuotidienne()).resolves.toEqual(reponse);
    expect(fetchAuthentifie).toHaveBeenCalledWith("/me/daily-checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timeZone: "Pacific/Tahiti" }),
    });
  });

  test.each(["", "Invalid/Zone"])(
    "utilise Europe/Paris si le navigateur renvoie le fuseau invalide %s",
    async (timeZone) => {
      simulerFuseauNavigateur(timeZone);

      await enregistrerVisiteQuotidienne();

      expect(fetchAuthentifie).toHaveBeenCalledWith("/me/daily-checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeZone: "Europe/Paris" }),
      });
    },
  );
});
