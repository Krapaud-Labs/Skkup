import { describe, expect, test } from "vitest";
import { reglementMarkdown } from "./reglement";
import { reglementMarkdownEn } from "./reglement-en";

function articles(markdown: string) {
  return [...markdown.matchAll(/^## Article (\d+)\./gm)].map((match) => match[1]);
}

describe("bilingual game rules", () => {
  test("publishes the same twelve article sections in French and English", () => {
    expect(articles(reglementMarkdown)).toEqual(Array.from({ length: 12 }, (_, index) => String(index + 1)));
    expect(articles(reglementMarkdownEn)).toEqual(articles(reglementMarkdown));
    expect(reglementMarkdown).toContain("## Article 1. Objet et durée");
    expect(reglementMarkdownEn).toContain("## Article 1. Purpose and duration");
    expect(reglementMarkdown).not.toContain("## Article 1. Organisateur");
    expect(reglementMarkdownEn).not.toContain("## Article 1. Organiser");
  });

  test("keeps the French and English residence eligibility aligned with registration", () => {
    expect(reglementMarkdown).toContain("âgées de 18 ans minimum au moment de la participation");
    expect(reglementMarkdownEn).toContain("are at least 18 years old when they participate");
    expect(reglementMarkdown).toContain("résidant en France métropolitaine ou dans un département ou territoire français d’outre-mer");
    expect(reglementMarkdownEn).toContain("reside in metropolitan France or a French overseas department or territory");
    expect(reglementMarkdown).not.toContain("résidant de l’union européen uniquement");
    expect(reglementMarkdownEn).not.toContain("reside in the European Union only");
    expect(reglementMarkdown).toContain("applicables hors de France métropolitaine et des départements et territoires français d’outre-mer");
    expect(reglementMarkdownEn).toContain("applicable outside metropolitan France and French overseas departments and territories");
  });

  test("keeps the English document free of French article headings", () => {
    expect(reglementMarkdownEn).toContain("# Skkup game rules");
    expect(reglementMarkdownEn).not.toContain("# Règlement du jeu Skkup");
    expect(reglementMarkdownEn).toContain("appropriate human review");
  });

  test("separates the 24-month account data period from five-year rules availability", () => {
    expect(reglementMarkdown).toContain("après 24 mois sans activité connue");
    expect(reglementMarkdown).toContain("pendant 5 ans après le dernier tirage");
    expect(reglementMarkdownEn).toContain("after 24 months without known activity");
    expect(reglementMarkdownEn).toContain("for five years after the last draw");
    expect(reglementMarkdown).not.toContain("trois ans après la dernière connexion");
    expect(reglementMarkdownEn).not.toContain("within three years of the last login");
  });

  test("does not publish a winner username without separate optional consent", () => {
    expect(reglementMarkdown).toContain("Aucun pseudo de gagnant n'est publié par défaut");
    expect(reglementMarkdown).toContain("un consentement distinct, explicite et facultatif");
    expect(reglementMarkdownEn).toContain("No winner username is published by default");
    expect(reglementMarkdownEn).toContain("separate, explicit and optional consent");
  });
});
