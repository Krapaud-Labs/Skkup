"use client";

import legalDocuments from "@/content/legal-documents-2026-12-26.json";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export type LegalDocumentKind = keyof typeof legalDocuments.documents;

type LegalDocumentBlock =
  | { type: "group"; text: string }
  | { type: "article"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "table"; rows: string[][] };

const documents = legalDocuments.documents as Record<LegalDocumentKind, {
  title: string;
  blocks: LegalDocumentBlock[];
}>;

export const LEGAL_DOCUMENT_VERSION_DATE = legalDocuments.versionDate;

const PARAGRAPH_TARGET_LENGTH = 380;
const SENTENCE_BOUNDARY = /(?<!Mr)(?<!M)[.!?][»”"]?(?=\s+[A-ZÀ-Þ0-9«“])/gu;

export function splitLegalParagraphs(text: string): string[] {
  if (!text) return [text];

  const sentences: string[] = [];
  let start = 0;
  for (const boundary of text.matchAll(SENTENCE_BOUNDARY)) {
    const end = boundary.index! + boundary[0].length;
    sentences.push(text.slice(start, end));
    start = end;
  }
  sentences.push(text.slice(start));

  const paragraphs: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const combinedLength = current.trim().length + sentence.trim().length;
    if (current.trim() && combinedLength > PARAGRAPH_TARGET_LENGTH) {
      paragraphs.push(current);
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current || paragraphs.length === 0) paragraphs.push(current);
  return paragraphs;
}

function parseNumberedHeading(text: string) {
  return text.match(/^(\d+)\.\s+(.+)$/u);
}

export function LegalSectionHeading({ text, className = "", showNumber = true }: { text: string; className?: string; showNumber?: boolean }) {
  const titleParts = parseNumberedHeading(text);
  const accessibleTitle = titleParts && !showNumber ? titleParts[2] : text;
  return (
    <h2 aria-label={accessibleTitle} className={`skuup-reglement-heading skuup-legal-section-heading ${className}`}>
      {titleParts ? <>{showNumber && <span className="skuup-legal-heading-number" aria-hidden="true">{titleParts[1]}</span>}<span>{titleParts[2]}</span></> : text}
    </h2>
  );
}

export function LegalArticleHeading({ text, className = "", showNumber = true }: { text: string; className?: string; showNumber?: boolean }) {
  const titleParts = parseNumberedHeading(text);
  const accessibleTitle = titleParts && !showNumber ? titleParts[2] : text;
  return (
    <h3 aria-label={accessibleTitle} className={`skuup-reglement-subheading skuup-legal-article-heading ${className}`}>
      {titleParts ? <>{showNumber && <span className="skuup-legal-article-number" aria-hidden="true">{titleParts[1]}</span>}<span className="skuup-legal-article-label">{titleParts[2]}</span></> : text}
    </h3>
  );
}

export function LegalDocumentContent({
  document,
  className = "",
  showVersion = true,
  showHeadingNumbers = true,
}: {
  document: LegalDocumentKind;
  className?: string;
  showVersion?: boolean;
  showHeadingNumbers?: boolean;
}) {
  const item = documents[document];
  const { langue } = useLanguage();

  return (
    <article lang="fr" aria-label={item.title} className={`skuup-legal-document-content ${className}`}>
      {showVersion && <header className="skuup-legal-document-version">
        <p>{langue === "en" ? "Original language: French" : "Langue source : français"}</p>
        <p>{langue === "en" ? "Version dated 26 December 2026" : "Version du 26 décembre 2026"}</p>
      </header>}
      <div className="skuup-legal-document-body">
        {item.blocks.map((block, index) => {
          if (block.type === "group") {
            return <LegalSectionHeading key={`group-${index}`} text={block.text} showNumber={showHeadingNumbers} />;
          }
          if (block.type === "article") {
            return <LegalArticleHeading key={`article-${index}`} text={block.text} showNumber={showHeadingNumbers} />;
          }
          if (block.type === "paragraph") {
            const paragraphs = document === "cgu" || document === "reglement"
              ? splitLegalParagraphs(block.text)
              : [block.text];
            return paragraphs.map((text, paragraphIndex) => (
              <p key={`paragraph-${index}-${paragraphIndex}`} className="skuup-reglement-paragraph skuup-legal-paragraph">{text}</p>
            ));
          }

          const [headings, ...rows] = block.rows;
          return (
            <div className="skuup-legal-table-scroll" key={`table-${index}`} role="region" aria-label="Tableau du règlement" tabIndex={0}>
              <table>
                <thead>
                  <tr>{headings.map((cell, cellIndex) => <th key={`${cell}-${cellIndex}`} scope="col">{cell}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={`row-${rowIndex}`}>
                      {row.map((cell, cellIndex) => cellIndex === 0
                        ? <th key={`${cell}-${cellIndex}`} scope="row">{cell}</th>
                        : <td key={`${cell}-${cellIndex}`}>{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </article>
  );
}
