import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { ReglementPublicContent } from "./ReglementPublicContent";

const { lireContenuPublic, langueCourante } = vi.hoisted(() => ({
  lireContenuPublic: vi.fn(),
  langueCourante: { value: "fr" as "fr" | "en" },
}));

vi.mock("@/lib/api", () => ({ lireContenuPublic }));
vi.mock("@/components/navigation/EnteteVitrine", () => ({ EnteteVitrine: () => <header>Navigation Skkup</header> }));
vi.mock("@/components/i18n/LanguageProvider", async () => {
  const actual = await vi.importActual<typeof import("@/components/i18n/LanguageProvider")>("@/components/i18n/LanguageProvider");
  return { ...actual, useLanguage: () => ({ langue: langueCourante.value }) };
});

beforeEach(() => {
  vi.clearAllMocks();
  langueCourante.value = "fr";
});

test("la page publique rend le texte source exact et daté du règlement", () => {
  render(<ReglementPublicContent />);

  expect(screen.getByRole("region", { name: "Règlement des récompenses" })).toBeDefined();
  expect(screen.getByRole("heading", { name: "16. Acceptation et preuve" })).toBeDefined();
  expect(screen.getByRole("link", { name: "Ouvrir cette version conservée dans une page séparée" }).getAttribute("href")).toBe("/reglement/2026-12-26");
  expect(screen.queryByRole("iframe")).toBeNull();
  expect(screen.getByRole("link", { name: "Conditions générales" }).getAttribute("href")).toBe("/conditions-generales");
  expect(lireContenuPublic).not.toHaveBeenCalled();
});

test("l’interface anglaise identifie le texte français faisant foi sans le traduire", () => {
  langueCourante.value = "en";
  render(<ReglementPublicContent />);

  expect(screen.getByRole("region", { name: "Règlement des récompenses" })).toBeDefined();
  expect(screen.getByRole("heading", { name: "1. Qui peut participer ?" })).toBeDefined();
  expect(screen.getByText("Original language: French")).toBeDefined();
  expect(screen.getByRole("link", { name: "Open this preserved version in a separate page" }).getAttribute("href")).toBe("/reglement/2026-12-26");
});
