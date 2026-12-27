"use client";

import Link from "next/link";
import { useState } from "react";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { ReglementVitrineModal } from "@/components/legal/ReglementVitrineModal";
import { ConfidentialiteModalLink } from "@/components/legal/ConfidentialiteModalLink";
import { traductions, useLanguage } from "./LanguageProvider";

export function LocalizedHomeCta() {
  const [reglementOuvert, setReglementOuvert] = useState(false);
  const { langue } = useLanguage();
  const labels = traductions[langue];
  const t = labels.home;
  return <><section id="engagement" className="rounded-3xl border border-fuchsia-400/30 bg-gradient-to-r from-violet-700/70 to-fuchsia-600/70 px-6 py-8 text-left sm:px-12"><div className="mx-auto flex max-w-5xl flex-col items-start justify-start gap-6 text-left md:flex-row md:items-center md:justify-between"><div><h2 className="text-2xl font-bold">{t.ctaTitle}</h2><p className="mt-2 text-white/70">{t.ctaDescription}</p></div><Link href="/connexion" className="skuup-button whitespace-nowrap">{t.ctaButton} <SkkupIcon name="arrow" size={18} /></Link></div></section><footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-6 py-8 text-sm text-white/55"><Link href="/faq">{labels.faq}</Link><ConfidentialiteModalLink label={labels.privacy} /><Link href="/conditions-generales" data-modal-return-focus="conditions-generales">{langue === "en" ? "Terms of Use" : "Conditions générales d’utilisation"}</Link><button type="button" className="hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-300" onClick={() => setReglementOuvert(true)}>{labels.rulesLabel}</button><a href="mailto:contact@skkup.fr">{labels.contact}</a></footer><ReglementVitrineModal open={reglementOuvert} onClose={() => setReglementOuvert(false)} /></>;
}
