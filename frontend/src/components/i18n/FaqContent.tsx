"use client";

import Link from "next/link";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { useLanguage } from "./LanguageProvider";
import { lireContenuPublic, type ContenuPublic } from "@/lib/api";
import { useEffect, useState } from "react";

const contenu = {
  fr: { kicker: "Besoin d’un repère ?", title: "Questions fréquentes", intro: "Tout ce qu’il faut savoir sur ton compte, tes points et les tirages Skkup.", back: "Retour à l’accueil", questions: [["Qu’est-ce que Skkup ?", "Skkup permet de suivre tes visionnages éligibles avec l’extension et d’utiliser les points obtenus pour les cartes et participations, selon le règlement."], ["Comment sont validés les points ?", "L’extension Skkup observe le visionnage actif sur les plateformes prises en charge. Les points validés figurent dans l’historique de ton compte."], ["Dois-je acheter quelque chose ?", "Non. La participation est gratuite et aucun achat n’est nécessaire pour utiliser le service."], ["Où voir les lots et les tirages ?", "Les lots, tirages et résultats publiés se consultent dans les espaces dédiés de Skkup."]] },
  en: { kicker: "Need a quick answer?", title: "Frequently asked questions", intro: "Everything you need to know about your account, points and Skkup draws.", back: "Back to home", questions: [["What is Skkup?", "Skkup tracks eligible viewing through its extension and lets you use the points earned for scratch cards and draw entries, according to the rules."], ["How are points validated?", "The Skkup extension observes active viewing on supported platforms. Validated points appear in your account history."], ["Do I need to buy anything?", "No. Participation is free and no purchase is required to use the service."], ["Where can I see prizes and draws?", "Prizes, draws and published results are available in Skkup’s dedicated sections."]] },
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
  const questionsAffichees = questions.length > 0 ? questions : t.questions;
  return <section aria-labelledby="faq-page-title" className="skuup-faq-page mx-auto max-w-4xl px-6 pb-20 pt-14"><p className="skuup-kicker">{t.kicker}</p><h1 id="faq-page-title" className="skuup-section-title mt-3 flex items-center gap-3 text-4xl sm:text-6xl"><SkkupIcon name="activity" size={44} />{managed?.title || t.title}</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-white/65">{managed?.intro || t.intro}</p><div className="skuup-faq-questions mt-8 grid gap-4">{questionsAffichees.map(([question, answer], index) => <article key={question} aria-labelledby={`faq-question-${index}`} className="skuup-faq-card"><h2 id={`faq-question-${index}`}>{question}</h2><p>{answer}</p></article>)}</div><Link href="/" className="skuup-button skuup-button-outline mt-5">{t.back}</Link></section>;
}
