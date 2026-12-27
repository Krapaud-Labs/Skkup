import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ConditionsGeneralesPublicContent } from "./ConditionsGeneralesPublicContent";

vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));
vi.mock("@/components/navigation/EnteteVitrine", () => ({ EnteteVitrine: () => <header>Navigation Skkup</header> }));

test("publie le texte français versionné des CGU et relie le règlement", () => {
  render(<ConditionsGeneralesPublicContent />);

  expect(screen.getByRole("heading", { level: 1, name: "Conditions générales d’utilisation" })).toBeDefined();
  expect(screen.getByRole("heading", { level: 3, name: "13. Réclamations et recours" })).toBeDefined();
  const firstArticle = screen.getByRole("heading", { level: 3, name: "1. Objet, gratuité et financement du service" });
  expect(firstArticle.getAttribute("aria-label")).toBe("1. Objet, gratuité et financement du service");
  expect(firstArticle.querySelector(".skuup-legal-article-number")?.textContent).toBe("1.");
  expect(firstArticle.querySelector(".skuup-legal-article-label")?.textContent).toBe("Objet, gratuité et financement du service");
  expect(screen.getByRole("link", { name: "Ouvrir cette version conservée dans une page séparée" }).getAttribute("href")).toBe("/conditions-generales/2026-12-26");
  expect(screen.queryByRole("iframe")).toBeNull();
  expect(screen.getByRole("link", { name: "Règlement des récompenses" }).getAttribute("href")).toBe("/reglement");
  expect(screen.getByText("Le texte publié est l’original français daté du 26 décembre 2026.")).toBeDefined();
});
