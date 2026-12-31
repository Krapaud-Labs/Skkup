"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { FaqContent } from "@/components/i18n/FaqContent";
import { ConfidentialiteContent } from "@/components/legal/ConfidentialiteContent";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { ReglementVitrineModal } from "@/components/legal/ReglementVitrineModal";
import { PublicRouteModal } from "@/components/navigation/PublicRouteModal";
import { SkkupIcon } from "@/components/ui/SkkupIcon";

const MODAL_QUERY_VALUES = new Set(["faq", "confidentialite", "reglement", "conditions-generales"]);

export function DirectHomeModal() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { langue } = useLanguage();
  const modal = searchParams.get("modal");
  const closeModal = useCallback(() => {
    const shouldRestoreTermsTrigger = modal === "conditions-generales";
    const returnFocusTarget = shouldRestoreTermsTrigger
      ? document.querySelector<HTMLElement>('[data-modal-return-focus="conditions-generales"]')
      : null;
    router.replace("/", { scroll: false });
    if (!shouldRestoreTermsTrigger) return;
    window.requestAnimationFrame(() => {
      const currentTarget = returnFocusTarget?.isConnected
        ? returnFocusTarget
        : document.querySelector<HTMLElement>('[data-modal-return-focus="conditions-generales"]');
      currentTarget?.focus({ preventScroll: true });
    });
  }, [modal, router]);

  if (!modal || !MODAL_QUERY_VALUES.has(modal)) return null;
  if (modal === "reglement") return <ReglementVitrineModal open onClose={closeModal} />;
  if (modal === "faq") return <PublicRouteModal title="FAQ" className="skuup-public-document-modal skuup-faq-dialog" onClose={closeModal}><FaqContent presentation="dialog" /></PublicRouteModal>;
  if (modal === "confidentialite") return <PublicRouteModal title={langue === "en" ? "Privacy policy" : "Politique de confidentialité"} className="skuup-privacy-dialog" onClose={closeModal}><ConfidentialiteContent presentation="dialog" /></PublicRouteModal>;

  const cguTitle = langue === "en" ? "Terms of Use" : "Conditions générales d’utilisation";
  return <PublicRouteModal title={cguTitle} className="skuup-public-document-modal" lockBackgroundPosition onClose={closeModal}>
    <header className="flex shrink-0 items-center gap-4 border-b border-violet-300/25 px-6 py-5 pr-16 sm:px-8">
      <SkkupIcon name="rules" size={38} aria-hidden="true" />
      <div><p className="skuup-kicker">{langue === "en" ? "Official document" : "Document officiel"}</p><h2 className="text-xl font-bold sm:text-2xl">{cguTitle}</h2></div>
    </header>
    <div className="skuup-violet-scrollbar min-h-0 flex-1 overflow-y-auto px-6 py-5 text-left sm:px-8">
      <LegalDocumentContent document="cgu" showVersion={false} />
    </div>
  </PublicRouteModal>;
}
