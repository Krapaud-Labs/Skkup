import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { FaqContent } from "./FaqContent";
import { imagesForSource } from "@/test-utils/next-image";

vi.mock("@/components/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ langue: "fr" }),
}));
vi.mock("@/lib/api", () => ({
  lireContenuPublic: vi.fn().mockResolvedValue({ faq: [{ question: "Question CMS stable", answer: "Réponse CMS stable" }] }),
}));

beforeEach(() => vi.clearAllMocks());

test("relie la section FAQ et chaque réponse à son titre", async () => {
  render(<FaqContent />);

  const section = screen.getByRole("region", { name: "Questions fréquentes" });
  expect(section.getAttribute("aria-labelledby")).toBe("faq-page-title");
  expect(imagesForSource(section, "/assets/dashboard/icons/activity.png")).toHaveLength(1);
  expect(screen.getAllByRole("article")).toHaveLength(7);
  expect(screen.getByText(/règles applicables aux services API YouTube/i)).toBeTruthy();
  for (const article of screen.getAllByRole("article")) {
    const titreId = article.getAttribute("aria-labelledby");
    expect(titreId).toBeTruthy();
    expect(document.getElementById(titreId ?? "")?.tagName).toBe("H2");
  }
});

test("sépare la liste défilante du titre, de l’introduction et du retour de la FAQ modale", async () => {
  const { container } = render(<FaqContent presentation="dialog" />);

  const questions = container.querySelector(".skuup-faq-questions");
  const header = container.querySelector(".skuup-faq-dialog-header");
  const intro = container.querySelector(".skuup-faq-dialog-intro");
  const footer = container.querySelector(".skuup-faq-dialog-footer");
  expect(questions).toBeTruthy();
  expect(questions?.classList.contains("skuup-violet-scrollbar")).toBe(true);
  expect(header).toBeTruthy();
  expect(intro).toBeTruthy();
  expect(footer).toBeTruthy();
  expect(questions?.querySelectorAll("article")).toHaveLength(7);
  expect(questions?.contains(screen.getByRole("heading", { name: "Questions fréquentes" }))).toBe(false);
  expect(questions?.contains(screen.getByRole("link", { name: "Retour à l’accueil" }))).toBe(false);
  expect(header?.contains(screen.getByRole("heading", { name: "Questions fréquentes" }))).toBe(true);
  expect(footer?.contains(screen.getByRole("link", { name: "Retour à l’accueil" }))).toBe(true);

  const modalCss = readFileSync(resolve(process.cwd(), "src/app/faq/faq.css"), "utf8");
  expect(modalCss).toContain(".skuup-public-document-modal.skuup-faq-dialog { block-size: min(56rem,");
  expect(modalCss).toContain(".skuup-faq-dialog .skuup-faq-page--dialog { display: flex; block-size: 100%; min-block-size: 0; flex-direction: column; overflow: hidden;");
  expect(modalCss).toContain(".skuup-faq-dialog .skuup-faq-questions { overscroll-behavior-y: contain;");
  expect(modalCss).toContain("@media (max-width: 700px) and (max-height: 420px)");
  expect(modalCss).toContain(".skuup-faq-dialog .skuup-faq-questions { padding: .35rem .75rem; }");
});

test("complète une FAQ gérée partielle avec les questions FR par défaut", async () => {
  const { lireContenuPublic } = await import("@/lib/api");
  vi.mocked(lireContenuPublic).mockResolvedValueOnce({ faq: [{ question: "Question éditoriale", answer: "Réponse éditoriale" }] });
  render(<FaqContent initialContent={{ faq: [{ question: "Question éditoriale", answer: "Réponse éditoriale" }] }} />);
  expect(await screen.findByRole("heading", { name: "Question éditoriale" })).toBeTruthy();
  expect(screen.getByText(/règles applicables aux services API YouTube/i)).toBeTruthy();
  expect(screen.getAllByRole("article")).toHaveLength(8);
});
