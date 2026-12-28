import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { LocalizedReglementDocument } from "./LocalizedReglementDocument";

vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));

test("le dashboard Viewer affiche les deux textes HTML canoniques versionnés", () => {
  render(<LocalizedReglementDocument />);

  expect(screen.getByRole("heading", { name: "Règlement des récompenses" })).toBeDefined();
  expect(screen.getByRole("heading", { name: "Qui peut participer ?" })).toBeDefined();
  expect(screen.queryByRole("heading", { name: "1. Qui peut participer ?" })).toBeNull();
  expect(screen.getByText(/après 30 jours/)).toBeDefined();
  expect(screen.queryByRole("iframe")).toBeNull();
  expect(screen.queryByRole("link", { name: /version conservée dans une page séparée/i })).toBeNull();
  const documents = screen.getByRole("navigation", { name: "Documents légaux" });
  const rulesButton = within(documents).getByRole("button", { name: "Règlement des récompenses" });
  const termsButton = within(documents).getByRole("button", { name: "Conditions générales d’utilisation" });
  expect(rulesButton.getAttribute("aria-current")).toBe("page");
  fireEvent.click(termsButton);
  expect(termsButton.getAttribute("aria-current")).toBe("page");
  expect(rulesButton.getAttribute("aria-current")).toBeNull();
  expect(screen.getByRole("heading", { name: "Réclamations et recours" })).toBeDefined();
  expect(screen.queryByRole("heading", { name: "13. Réclamations et recours" })).toBeNull();
  expect(screen.getByText(/l’article 1 du règlement/)).toBeDefined();
  expect(screen.queryByRole("link", { name: /version conservée dans une page séparée/i })).toBeNull();
});
