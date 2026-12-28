"use client";

import { useState } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { LegalDocumentContent, type LegalDocumentKind } from "@/components/legal/LegalDocumentContent";
import legalDocuments from "@/content/legal-documents-2026-12-26.json";

const documents: Record<"fr" | "en", Record<LegalDocumentKind, string>> = {
  fr: { reglement: "Règlement des récompenses", cgu: "Conditions générales d’utilisation" },
  en: { reglement: "Rewards Rules", cgu: "Terms of Use" },
};

/** Documents légaux versionnés partagés par les parcours public et Viewer. */
export function LocalizedReglementDocument() {
  const { langue } = useLanguage();
  const [documentActif, setDocumentActif] = useState<LegalDocumentKind>("reglement");
  const document = legalDocuments.documents[documentActif].title;
  const anglais = langue === "en";

  return <div className="skuup-reglement-reader">
    <nav className="skuup-reglement-toc" aria-label={anglais ? "Legal documents" : "Documents légaux"}>
      <p className="skuup-kicker">{anglais ? "Official documents" : "Documents officiels"}</p>
      <p className="skuup-reglement-toc-description">{anglais ? "French originals, dated 26 December 2026" : "Versions françaises du 26 décembre 2026"}</p>
      <div className="skuup-reglement-article-list">
        {(["reglement", "cgu"] as const).map((kind) => <button key={kind} type="button" className={documentActif === kind ? "is-active" : ""} aria-current={documentActif === kind ? "page" : undefined} onClick={() => setDocumentActif(kind)}>
          <SkkupIcon name="rules" size={22} aria-hidden="true" />
          <span>{documents[langue][kind]}</span>
        </button>)}
      </div>
    </nav>
    <div className="skuup-reglement-article">
      <header className="skuup-reglement-document-heading"><SkkupIcon name="rules" size={44} /><h2>{document}</h2></header>
      <div className="skuup-reglement-article-content" tabIndex={0} aria-label={document}>
      <LegalDocumentContent document={documentActif} showHeadingNumbers={false} />
      </div>
      <footer className="skuup-reglement-pagination">
        <span>{anglais ? "French original, version dated 26 December 2026" : "Version française du 26 décembre 2026"}</span>
      </footer>
    </div>
  </div>;
}
