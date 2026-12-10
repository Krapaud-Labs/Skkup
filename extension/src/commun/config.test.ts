import { describe, expect, it } from "vitest";
import {
  ALARME_PRESENCE,
  CONTROLE_PRESENCE_DELAI_MS,
  CONTROLE_PRESENCE_PERIODE_MS,
  validerOrigineApi,
} from "./config";

describe("cadence du contrôle de présence", () => {
  it("utilise une période de 30 minutes et un délai de 15 secondes", () => {
    expect(CONTROLE_PRESENCE_PERIODE_MS).toBe(1_800_000);
    expect(CONTROLE_PRESENCE_DELAI_MS).toBe(15_000);
    expect(ALARME_PRESENCE).toBe("skuup:presence");
  });
});

describe("validerOrigineApi", () => {
  it("accepte HTTPS en production", () => {
    expect(validerOrigineApi("https://api.skkup.fr/v1")).toBe("https://api.skkup.fr");
  });

  it("n'accepte HTTP qu'en local", () => {
    expect(validerOrigineApi("http://localhost:3001")).toBe("http://localhost:3001");
    expect(() => validerOrigineApi("http://api.skkup.fr")).toThrow();
  });

  it("refuse les identifiants et fragments dans l'URL", () => {
    expect(() => validerOrigineApi("https://user:pass@api.skkup.fr")).toThrow();
    expect(() => validerOrigineApi("https://api.skkup.fr/#secret")).toThrow();
  });
});
