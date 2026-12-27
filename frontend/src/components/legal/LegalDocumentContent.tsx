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

export function LegalDocumentContent({
  document,
  className = "",
}: {
  document: LegalDocumentKind;
  className?: string;
}) {
  const item = documents[document];
  const { langue } = useLanguage();
  const versionPath = `/${document === "cgu" ? "conditions-generales" : "reglement"}/2026-12-26`;

  return (
    <article lang="fr" aria-label={item.title} className={`skuup-legal-document-content ${className}`}>
      <header className="skuup-legal-document-version">
        <p>{langue === "en" ? "Original language: French" : "Langue source : français"}</p>
        <p>{langue === "en" ? "Version dated 26 December 2026" : "Version du 26 décembre 2026"}</p>
        <a href={versionPath} target="_blank" rel="noreferrer">
          {langue === "en" ? "Open this preserved version in a separate page" : "Ouvrir cette version conservée dans une page séparée"}
        </a>
      </header>
      <div className="skuup-legal-document-body">
        {item.blocks.map((block, index) => {
          if (block.type === "group") {
            return <h2 key={`group-${index}`} className="skuup-reglement-heading skuup-legal-section-heading">{block.text}</h2>;
          }
          if (block.type === "article") {
            const titleParts = block.text.match(/^(\d+)\.\s+(.+)$/u);
            return (
              <h3
                key={`article-${index}`}
                aria-label={block.text}
                className="skuup-reglement-subheading skuup-legal-article-heading"
              >
                {titleParts ? (
                  <>
                    <span className="skuup-legal-article-number" aria-hidden="true">{titleParts[1]}.</span>
                    <span className="skuup-legal-article-label">{titleParts[2]}</span>
                  </>
                ) : block.text}
              </h3>
            );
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
