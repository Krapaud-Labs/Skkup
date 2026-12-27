"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { lockDocumentScrollPosition } from "@/components/navigation/lockDocumentScroll";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ReglementVitrineDocument({ className = "", scrollable = true }: { className?: string; scrollable?: boolean }) {
  return <div className={`skuup-vitrine-rules-content skuup-violet-scrollbar w-full text-left ${scrollable ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "min-h-full flex-1"} rounded-2xl bg-violet-950/25 px-6 py-6 sm:px-9 sm:py-8 ${className}`}>
    <LegalDocumentContent document="reglement" showVersion={false} />
  </div>;
}

export function ReglementVitrineModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { langue } = useLanguage();
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const unlockDocumentScroll = lockDocumentScrollPosition();
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusableItems = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!focusableItems.length) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const firstItem = focusableItems[0];
      const lastItem = focusableItems[focusableItems.length - 1];
      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === firstItem || !dialogRef.current.contains(activeElement))) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && (activeElement === lastItem || !dialogRef.current.contains(activeElement))) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unlockDocumentScroll();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  const title = "Règlement des récompenses";
  return createPortal(<div className="skuup-public-modal-backdrop skuup-public-rules-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="vitrine-reglement-title" tabIndex={-1} className="skuup-public-modal skuup-public-document-modal rounded-3xl">
      <header className="flex shrink-0 items-center gap-4 border-b border-violet-300/25 px-6 py-5 pr-16 sm:px-8">
        <SkkupIcon name="rules" size={38} aria-hidden="true" />
        <div><p className="skuup-kicker">{langue === "en" ? "Official document" : "Document officiel"}</p><h2 id="vitrine-reglement-title" className="text-xl font-bold sm:text-2xl">{title}</h2></div>
        <button ref={closeRef} type="button" aria-label={langue === "en" ? "Close rules" : "Fermer le règlement"} onClick={onClose} className="skuup-public-modal-close"><SkkupIcon name="close" size={18} /></button>
      </header>
      <div className="skuup-vitrine-rules-content skuup-violet-scrollbar min-h-0 flex-1 overflow-y-auto px-6 py-5 text-left sm:px-8"><LegalDocumentContent document="reglement" showVersion={false} /></div>
      <footer className="shrink-0 border-t border-violet-300/25 px-6 py-4 text-right sm:px-8"><button type="button" onClick={onClose} className="skuup-button skuup-button-outline">{langue === "en" ? "Close" : "Fermer"}</button></footer>
    </section>
  </div>, document.body);
}
