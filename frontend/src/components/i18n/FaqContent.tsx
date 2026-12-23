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

export function FaqContent({ initialContent = null }: { initialContent?: ContenuPublic | null }) {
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
  return <section aria-labelledby="faq-page-title" className="skuup-faq-page mx-auto max-w-4xl px-6 pb-20 pt-14"><p className="skuup-kicker">{t.kicker}</p><h1 id="faq-page-title" className="skuup-section-title mt-3 flex items-center gap-3 text-4xl sm:text-6xl"><SkkupIcon name="activity" size={44} />{managed?.title || t.title}</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-white/65">{managed?.intro || t.intro}</p><div className="skuup-faq-questions mt-8 grid gap-4">{questionsAffichees.map(([question, answer], index) => <article key={question} aria-labelledby={`faq-question-${index}`} className="skuup-faq-card"><h2 id={`faq-question-${index}`}>{question}</h2><p>{answer}</p></article>)}</div><Link href="/" className="skuup-button skuup-button-outline mt-5">{t.back}</Link></section>;
}
