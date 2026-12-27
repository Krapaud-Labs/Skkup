import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { LocalizedReglementDocument } from "./LocalizedReglementDocument";

vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));

test("le dashboard Viewer affiche les deux textes HTML canoniques versionnés", () => {
  render(<LocalizedReglementDocument />);

  expect(screen.getByRole("heading", { name: "Règlement des récompenses" })).toBeDefined();
  expect(screen.getByRole("heading", { name: "1. Qui peut participer ?" })).toBeDefined();
  expect(screen.queryByRole("iframe")).toBeNull();
  expect(screen.getByRole("link", { name: "Ouvrir cette version conservée dans une page séparée" }).getAttribute("href")).toBe("/reglement/2026-12-26");
  fireEvent.click(screen.getByRole("button", { name: "Conditions générales d’utilisation" }));
  expect(screen.getByRole("heading", { name: "13. Réclamations et recours" })).toBeDefined();
  expect(screen.getByRole("link", { name: "Ouvrir cette version conservée dans une page séparée" }).getAttribute("href")).toBe("/conditions-generales/2026-12-26");
});
