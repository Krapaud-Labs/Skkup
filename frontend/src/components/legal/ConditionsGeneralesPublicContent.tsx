"use client";

import Link from "next/link";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";

export function ConditionsGeneralesPublicContent() {
  const { langue } = useLanguage();
  const anglais = langue === "en";
  return <main className="skuup-vitrine skuup-public-rules min-h-screen">
    <EnteteVitrine actionHref="/inscription" actionLabel={anglais ? "Create an account" : "S’inscrire"} />
    <header className="mx-auto max-w-6xl px-6 pb-8 pt-14">
      <p className="skuup-kicker">{anglais ? "Official document" : "Document officiel"}</p>
      <h1 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">Conditions générales d’utilisation</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-white/70">{anglais ? "The published legal text is the French original dated 26 December 2026." : "Le texte publié est l’original français daté du 26 décembre 2026."}</p>
    </header>
    <section aria-label={anglais ? "French Terms of Use document" : "Document français des Conditions générales d’utilisation"} className="skuup-reglement-card mx-auto flex min-h-[65vh] max-w-5xl flex-col">
      <LegalDocumentContent document="cgu" />
    </section>
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-6 py-8 text-sm text-white/55">
      <Link href="/reglement">{anglais ? "Rewards Rules" : "Règlement des récompenses"}</Link>
      <Link href="/faq">FAQ</Link>
    </footer>
  </main>;
}
