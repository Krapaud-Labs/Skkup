"use client";

import { LocalizedPageIntro } from "@/components/i18n/LocalizedPageIntro";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import Link from "next/link";

export function ReglementPublicContent() {
  const { langue } = useLanguage();
  return <main className="skuup-vitrine skuup-public-rules min-h-screen">
    <EnteteVitrine actionHref="/inscription" actionLabel={langue === "en" ? "Create an account" : "S'inscrire"} />
    <header className="mx-auto max-w-6xl px-6 pb-8 pt-14">
      <LocalizedPageIntro page="rules" />
    </header>
    <section aria-label="Règlement des récompenses" className="skuup-reglement-card mx-auto flex min-h-[72vh] max-w-5xl flex-col">
      <LegalDocumentContent document="reglement" />
    </section>
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-6 py-8 text-sm text-white/55">
      <Link href="/faq">FAQ</Link>
      <Link href="/conditions-generales">{langue === "en" ? "Terms of use (French original)" : "Conditions générales"}</Link>
    </footer>
  </main>;
}
