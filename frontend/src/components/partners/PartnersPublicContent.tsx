"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { listerPartenairesPublics, type PartenairePublic } from "@/lib/api";
import { SkkupIcon } from "@/components/ui/SkkupIcon";

const labels = {
  fr: { title: "Nos partenaires", intro: "Les partenaires qui accompagnent Skkup.", loading: "Chargement des partenaires…", empty: "Aucun partenaire n’est publié pour le moment.", error: "Les partenaires sont momentanément indisponibles.", contact: "Vous souhaitez devenir partenaire ?", contactLink: "Écrivez-nous", visit: "Visiter le site de", newTab: "nouvel onglet" },
  en: { title: "Our partners", intro: "The partners who support Skkup.", loading: "Loading partners…", empty: "No partners have been published yet.", error: "Partners are temporarily unavailable.", contact: "Interested in becoming a partner?", contactLink: "Contact us", visit: "Visit the website of", newTab: "new tab" },
} as const;

function safePartnerUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function PartnersPublicContent() {
  const { langue } = useLanguage();
  const t = labels[langue];
  const [partners, setPartners] = useState<PartenairePublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    listerPartenairesPublics().then((items) => { if (active) setPartners(items); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <main className="skuup-vitrine skuup-partners-public-page min-h-screen">
    <EnteteVitrine variant="home" actionHref="/connexion" actionLabel="Se connecter" />
    <section className="skuup-partners-public-content" aria-labelledby="partners-page-title">
      <header><h1 id="partners-page-title">{t.title}</h1><p>{t.intro}</p></header>
      {loading ? <p className="skuup-partners-public-state" role="status">{t.loading}</p> : failed ? <p className="skuup-partners-public-state" role="alert">{t.error}</p> : partners.length === 0 ? <div className="skuup-partners-public-empty"><p>{t.empty}</p><p>{t.contact} <a href="mailto:contact@skkup.fr">{t.contactLink}</a></p></div> : <ul className="skuup-partners-public-list">{partners.map((partner) => {
        const href = safePartnerUrl(partner.siteUrl);
        const visual = <span className="skuup-partners-public-visual" aria-hidden="true">{partner.logoUrl ? <Image src={partner.logoUrl} alt="" width={192} height={112} loading="lazy" unoptimized /> : <SkkupIcon name="userGroup" size={64} sizes="4rem" className="skuup-partner-fallback-icon" />}</span>;
        return <li key={partner.id} className="skuup-partners-public-card">
          {href ? <a className="skuup-partners-public-site" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${t.visit} ${partner.nom} (${t.newTab})`}>{visual}</a> : visual}
          <h2>{partner.nom}</h2>
        </li>;
      })}</ul>}
    </section>
  </main>;
}
