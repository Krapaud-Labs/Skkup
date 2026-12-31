"use client";

import Link from "next/link";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { useLanguage } from "./LanguageProvider";
import { lireContenuPublic, type ContenuPublic } from "@/lib/api";
import { useEffect, useState } from "react";
import { faqParDefaut, fusionnerFaq } from "@/content/faq";

const contenu = {
  fr: { kicker: "Besoin d’un repère ?", title: "Questions fréquentes", intro: "Tout ce qu’il faut savoir sur ton compte, tes points et les tirages Skkup.", back: "Retour à l’accueil" },
  en: { kicker: "Need a quick answer?", title: "Frequently asked questions", intro: "Everything you need to know about your account, points and Skkup draws.", back: "Back to home" },
} as const;

export function FaqContent({ initialContent = null, presentation = "page" }: { initialContent?: ContenuPublic | null; presentation?: "page" | "dialog" }) {
  const { langue } = useLanguage();
  const t = contenu[langue];
  const [managed, setManaged] = useState<ContenuPublic | null>(initialContent);
  useEffect(() => {
    let annule = false;
    void lireContenuPublic("FAQ", "faq", langue)
      .then((resultat) => { if (!annule) setManaged(resultat); })
      .catch(() => { if (!annule) setManaged(null); });
    return () => { annule = true; };
  }, [langue]);
  const questions = managed?.faq?.flatMap((item) => item.question && item.answer ? [[item.question, item.answer] as [string, string]] : []) ?? [];
  const questionsAffichees = questions.length > 0 ? fusionnerFaq(langue, questions) : faqParDefaut[langue];
  if (presentation === "dialog") {
    return <section aria-labelledby="faq-page-title" className="skuup-faq-page skuup-faq-page--dialog">
      <header className="skuup-faq-dialog-header flex shrink-0 items-center gap-4 border-b border-violet-300/25 px-6 py-5 pr-16 sm:px-8">
        <SkkupIcon name="activity" size={38} aria-hidden="true" />
        <div><p className="skuup-kicker">{t.kicker}</p><h2 id="faq-page-title" className="text-xl font-bold sm:text-2xl">{managed?.title || t.title}</h2></div>
      </header>
      <p className="skuup-faq-dialog-intro shrink-0 px-6 pt-5 text-base leading-7 text-white/65 sm:px-8 sm:text-lg sm:leading-8">{managed?.intro || t.intro}</p>
      <div className="skuup-faq-questions skuup-violet-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 sm:px-8">
        <div className="grid gap-4">{questionsAffichees.map(([question, answer], index) => <article key={question} aria-labelledby={`faq-question-${index}`} className="skuup-faq-card"><h2 id={`faq-question-${index}`}>{question}</h2><p>{answer}</p></article>)}</div>
      </div>
      <footer className="skuup-faq-dialog-footer flex shrink-0 border-t border-violet-300/25 px-6 py-4 sm:px-8">
        <Link href="/" className="skuup-button skuup-button-outline">{t.back}</Link>
      </footer>
    </section>;
  }
  return <section aria-labelledby="faq-page-title" className="skuup-faq-page mx-auto max-w-4xl px-6 pb-20 pt-14"><p className="skuup-kicker">{t.kicker}</p><h1 id="faq-page-title" className="skuup-section-title mt-3 flex items-center gap-3 text-4xl sm:text-6xl"><SkkupIcon name="activity" size={44} />{managed?.title || t.title}</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-white/65">{managed?.intro || t.intro}</p><div className="skuup-faq-questions mt-8 grid gap-4">{questionsAffichees.map(([question, answer], index) => <article key={question} aria-labelledby={`faq-question-${index}`} className="skuup-faq-card"><h2 id={`faq-question-${index}`}>{question}</h2><p>{answer}</p></article>)}</div><Link href="/" className="skuup-button skuup-button-outline mt-5">{t.back}</Link></section>;
}
