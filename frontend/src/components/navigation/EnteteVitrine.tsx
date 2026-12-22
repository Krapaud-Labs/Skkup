"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { recupererSession } from "@/lib/auth";
import type { Profil } from "@/lib/dashboard";
import { traductions, useLanguage } from "@/components/i18n/LanguageProvider";
import { MenuCompteDashboard } from "@/components/dashboard/MenuCompteDashboard";

interface EnteteVitrineProps {
  actionHref: string;
  actionLabel: string;
  variant?: "default" | "home" | "public";
  accountPseudoSize?: "default" | "auth";
}

/** Header public partagé par la vitrine et les parcours d'authentification. */
export function EnteteVitrine({
  actionHref,
  actionLabel,
  variant = "default",
  accountPseudoSize = "default",
}: EnteteVitrineProps) {
  const [profil, setProfil] = useState<Profil | null>(null);
  const { langue } = useLanguage();
  const t = traductions[langue];
  const afficherNavigation = variant === "home" || variant === "public";
  const dashboardHref = profil ? "/dashboard" : "/connexion";
  const boutiqueHref = profil ? "/dashboard/boutique" : "/connexion";

  useEffect(() => {
    let annule = false;
    recupererSession()
      .then((session) => {
        if (!annule) setProfil(session.profil);
      })
      .catch(() => {
        if (!annule) setProfil(null);
      });
    return () => {
      annule = true;
    };
  }, []);

  return (
    <header className={`skuup-public-header${variant === "home" ? " skuup-public-header--home" : ""}${afficherNavigation ? " skuup-public-header--with-nav" : ""} mx-auto grid w-full grid-cols-[auto_1fr] flex-wrap items-center gap-4 px-6 py-5`}>
      <Link href="/" className="skuup-logo" aria-label="Accueil Skkup">
        <Image
          src="/assets/brand/logos/skkup-wordmark-transparent.png"
          alt="Skkup"
          width={190}
          height={70}
          priority
        />
      </Link>
      {afficherNavigation && <nav className="skuup-public-nav" aria-label={langue === "fr" ? "Navigation principale" : "Main navigation"}>
        <Link href={dashboardHref}>{t.dashboard}</Link><span aria-hidden="true" />
        <Link href="/faq">{t.faq}</Link><span aria-hidden="true" />
        <Link href="/partenaires">{t.partners}</Link><span aria-hidden="true" />
        <Link href={boutiqueHref}>{t.shop}</Link>
      </nav>}
      <div className="flex items-center justify-end gap-3">
        {profil ? <MenuCompteDashboard profil={profil} pseudoSize={accountPseudoSize} onLogout={() => setProfil(null)} /> : (
          <Link href={actionHref} className="skuup-button skuup-button-small">
            {langue === "en" && actionLabel === "S'inscrire"
              ? t.signup
              : actionLabel}
          </Link>
        )}
      </div>
    </header>
  );
}
