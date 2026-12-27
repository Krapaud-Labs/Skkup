"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";

export function ReglementVitrineDocument({ className = "", scrollable = true }: { className?: string; scrollable?: boolean }) {
  return <div className={`skuup-vitrine-rules-content skuup-violet-scrollbar w-full text-left ${scrollable ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "min-h-full flex-1"} rounded-2xl bg-violet-950/25 px-6 py-6 sm:px-9 sm:py-8 ${className}`}>
    <LegalDocumentContent document="reglement" />
  </div>;
}

export function ReglementVitrineModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { langue } = useLanguage();
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("keydown", closeOnEscape); document.body.style.overflow = previousOverflow; };
  }, [open, onClose]);
  if (!open) return null;
  const title = "Règlement des récompenses";
  return createPortal(<div className="skuup-public-modal-backdrop skuup-public-rules-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="vitrine-reglement-title" className="skuup-public-modal skuup-public-document-modal rounded-3xl">
      <header className="flex shrink-0 items-center gap-4 border-b border-violet-300/25 px-6 py-5 pr-16 sm:px-8">
        <SkkupIcon name="rules" size={38} aria-hidden="true" />
        <div><p className="skuup-kicker">{langue === "en" ? "Official document" : "Document officiel"}</p><h2 id="vitrine-reglement-title" className="text-xl font-bold sm:text-2xl">{title}</h2></div>
        <button type="button" autoFocus aria-label={langue === "en" ? "Close rules" : "Fermer le règlement"} onClick={onClose} className="skuup-public-modal-close"><SkkupIcon name="close" size={18} /></button>
      </header>
      <div className="skuup-vitrine-rules-content skuup-violet-scrollbar min-h-0 flex-1 overflow-y-auto px-6 py-5 text-left sm:px-8"><LegalDocumentContent document="reglement" /></div>
      <footer className="shrink-0 border-t border-violet-300/25 px-6 py-4 text-right sm:px-8"><button type="button" onClick={onClose} className="skuup-button skuup-button-outline">{langue === "en" ? "Close" : "Fermer"}</button></footer>
    </section>
  </div>, document.body);
}
