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

function parseNumberedHeading(text: string) {
  return text.match(/^(\d+)\.\s+(.+)$/u);
}

export function LegalSectionHeading({ text, className = "" }: { text: string; className?: string }) {
  const titleParts = parseNumberedHeading(text);
  return (
    <h2 aria-label={text} className={`skuup-reglement-heading skuup-legal-section-heading ${className}`}>
      {titleParts ? <><span className="skuup-legal-heading-number" aria-hidden="true">{titleParts[1]}</span><span>{titleParts[2]}</span></> : text}
    </h2>
  );
}

export function LegalArticleHeading({ text, className = "" }: { text: string; className?: string }) {
  const titleParts = parseNumberedHeading(text);
  return (
    <h3 aria-label={text} className={`skuup-reglement-subheading skuup-legal-article-heading ${className}`}>
      {titleParts ? <><span className="skuup-legal-article-number" aria-hidden="true">{titleParts[1]}</span><span className="skuup-legal-article-label">{titleParts[2]}</span></> : text}
    </h3>
  );
}

export function LegalDocumentContent({
  document,
  className = "",
  showVersion = true,
}: {
  document: LegalDocumentKind;
  className?: string;
  showVersion?: boolean;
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
            return <LegalSectionHeading key={`group-${index}`} text={block.text} />;
          }
          if (block.type === "article") {
            return <LegalArticleHeading key={`article-${index}`} text={block.text} />;
          }
          if (block.type === "paragraph") {
            return <p key={`paragraph-${index}`} className="skuup-reglement-paragraph skuup-legal-paragraph">{block.text}</p>;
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
