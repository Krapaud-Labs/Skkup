"use client";

import { useEffect, useState } from "react";
import { EnteteVitrine } from "@/components/navigation/EnteteVitrine";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { listerPartenairesPublics, type PartenairePublic } from "@/lib/api";

const labels = {
  fr: { title: "Nos partenaires", intro: "Les partenaires qui accompagnent Skkup.", loading: "Chargement des partenaires…", empty: "Aucun partenaire n’est publié pour le moment.", error: "Les partenaires sont momentanément indisponibles.", contact: "Vous souhaitez devenir partenaire ?", contactLink: "Écrivez-nous" },
  en: { title: "Our partners", intro: "The partners who support Skkup.", loading: "Loading partners…", empty: "No partners have been published yet.", error: "Partners are temporarily unavailable.", contact: "Interested in becoming a partner?", contactLink: "Contact us" },
} as const;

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
      {loading ? <p className="skuup-partners-public-state" role="status">{t.loading}</p> : failed ? <p className="skuup-partners-public-state" role="alert">{t.error}</p> : partners.length === 0 ? <div className="skuup-partners-public-empty"><p>{t.empty}</p><p>{t.contact} <a href="mailto:contact@skkup.fr">{t.contactLink}</a></p></div> : <ul className="skuup-partners-public-list">{partners.map((partner) => <li key={partner.id} className="skuup-partners-public-card">{partner.logoUrl && <img src={partner.logoUrl} alt="" loading="lazy" />}<h2>{partner.nom}</h2></li>)}</ul>}
    </section>
  </main>;
}
