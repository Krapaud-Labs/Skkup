import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import legalDocuments from "@/content/legal-documents-2026-12-26.json";
import { splitLegalParagraphs } from "@/components/legal/LegalDocumentContent";

type TextBlock = { type: "group" | "article" | "paragraph"; text: string } | { type: "table"; rows: string[][] };
type SourceDocument = { title: string; blocks: TextBlock[] };
const documents = legalDocuments.documents as Record<"reglement" | "cgu", SourceDocument>;

function normalizedDocumentText(document: SourceDocument) {
  return document.blocks
    .flatMap((block) => block.type === "table" ? block.rows.flat() : [block.text])
    .join(" ")
    .replace(/\s+/gu, " ")
    .trim();
}

describe("textes légaux versionnés", () => {
  test("conserve la langue source et l’ordre intégral des articles", () => {
    expect(legalDocuments.versionDate).toBe("2026-12-26");
    expect(legalDocuments.sourceLanguage).toBe("fr");
    expect(documents.reglement.blocks.filter((block) => block.type === "table")).toHaveLength(2);
    expect(documents.cgu.blocks.filter((block) => block.type === "table")).toHaveLength(0);
    expect(documents.reglement.blocks.filter((block) => block.type === "article").map((block) => block.type === "article" ? block.text.match(/^\d+/u)?.[0] : "")).toEqual(Array.from({ length: 16 }, (_, index) => String(index + 1)));
    expect(documents.cgu.blocks.filter((block) => block.type === "article").map((block) => block.type === "article" ? block.text.match(/^\d+/u)?.[0] : "")).toEqual(Array.from({ length: 13 }, (_, index) => String(index + 1)));
  });

  test("garde une empreinte stable du texte normalisé extrait des sources", () => {
    const reglementHash = createHash("sha256").update(normalizedDocumentText(documents.reglement), "utf8").digest("hex");
    const cguHash = createHash("sha256").update(normalizedDocumentText(documents.cgu), "utf8").digest("hex");

    expect(reglementHash).toBe("cab0aeddc2740f1f25dab02c63819c25ee51d6c5165c38c703708a9b29e4884f");
    expect(cguHash).toBe("d597f45941e2800645cd58eec6b1c8d4104b05564f3550eb4bcd437958dd4b44");
  });

  test("segmente visuellement les longs blocs CGU sans perdre de texte et respecte les abréviations", () => {
    const sourceParagraphs = documents.cgu.blocks.flatMap((block) => block.type === "paragraph" ? [block.text] : []);
    const displayParagraphs = sourceParagraphs.flatMap((paragraph) => splitLegalParagraphs(paragraph));
    const abbreviationExample = `Mr. PARIS Thomas organise cette opération. ${"Cette phrase reste distincte et décrit les modalités applicables. ".repeat(8)}`;

    expect(displayParagraphs.join("")).toBe(sourceParagraphs.join(""));
    expect(displayParagraphs.length).toBeGreaterThan(sourceParagraphs.length);
    expect(splitLegalParagraphs(abbreviationExample)[0]).toContain("Mr. PARIS Thomas organise cette opération.");
    expect(splitLegalParagraphs(abbreviationExample).join("")).toBe(abbreviationExample);
  });

  test("aère les paragraphes du règlement sans modifier son texte ni ses blocs structurés", () => {
    const sourceParagraphs = documents.reglement.blocks.flatMap((block) => block.type === "paragraph" ? [block.text] : []);
    const displayParagraphs = sourceParagraphs.flatMap((paragraph) => splitLegalParagraphs(paragraph));

    expect(displayParagraphs.join("")).toBe(sourceParagraphs.join(""));
    expect(displayParagraphs.length).toBeGreaterThan(sourceParagraphs.length);
    expect(displayParagraphs.every((paragraph) => paragraph.length > 0)).toBe(true);
    expect(documents.reglement.blocks.filter((block) => block.type === "group")).toHaveLength(4);
    expect(documents.reglement.blocks.filter((block) => block.type === "article")).toHaveLength(16);
    expect(documents.reglement.blocks.filter((block) => block.type === "table")).toHaveLength(2);
  });
});
