import type { Metadata } from "next";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { FaqContent } from "@/components/i18n/FaqContent";
import { lireContenuPublic, type ContenuPublic } from "@/lib/api";

export const metadata: Metadata = {
  title: "FAQ | Skkup",
  description: "Les réponses aux questions fréquentes sur Skkup, le visionnage libre et les tirages.",
  alternates: { canonical: "/faq" },
  openGraph: { url: "/faq" },
};

const questions = [
  ["Qu’est-ce que Skkup ?", "Skkup permet de suivre tes visionnages éligibles avec l’extension et d’utiliser les points obtenus pour les cartes et participations, selon le règlement."],
  ["Comment sont validés les points ?", "L’extension Skkup observe ton visionnage actif sur Twitch et Kick et transmet uniquement les signaux nécessaires. La collecte de points sur YouTube est temporairement suspendue."],
  ["Dois-je acheter quelque chose ?", "Non. La participation est gratuite et aucun achat n’est nécessaire pour utiliser le service."],
  ["Où voir les lots et les tirages ?", "Les lots, tirages et résultats publiés se consultent dans les espaces dédiés de Skkup."],
];

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  let managed: ContenuPublic | null = null;
  try {
    managed = await lireContenuPublic("FAQ", "faq", "fr");
  } catch {
    managed = null;
  }
  const managedQuestions = managed?.faq?.flatMap((item) => item.question && item.answer ? [[item.question, item.answer] as [string, string]] : []) ?? [];
  const structuredQuestions = managedQuestions.length > 0 ? managedQuestions : questions;
  const structuredData = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: structuredQuestions.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) };
  return <main className="skuup-vitrine min-h-screen"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><EnteteVitrine actionHref="/inscription" actionLabel="S'inscrire" /><FaqContent initialContent={managed} /></main>;
}
