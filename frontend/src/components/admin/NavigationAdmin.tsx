"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const liens = [
  { href: "/admin#overview", key: "overview", icon: "home" },
  { href: "/admin/raffles", key: "raffles", icon: "draws" },
  { href: "/admin/shop", key: "shop", icon: "storeBag" },
  { href: "/admin/announcements", key: "announcements", icon: "megaphone" },
  { href: "/admin/moderation", key: "moderation", icon: "flag" },
  { href: "/admin/users", key: "users", icon: "userGroup" },
  { href: "/admin/partners", key: "partners", icon: "giftVoucher" },
] as const;

const labels = {
  fr: { overview: "Vue d’ensemble", raffles: "Tirages", shop: "Boutique", announcements: "Annonces", moderation: "Signalements", users: "Utilisateurs", partners: "Partenaires", navigation: "Navigation administration" },
  en: { overview: "Overview", raffles: "Draws", shop: "Shop", announcements: "Announcements", moderation: "Reports", users: "Users", partners: "Partners", navigation: "Administration navigation" },
} as const;

/** Navigation dédiée à l’administration, séparée du parcours viewer. */
export function NavigationAdmin() {
  const { langue } = useLanguage();
  const pathname = usePathname();
  const t = labels[langue];

  return (
    <div className="skuup-dashboard-actions">
      <nav className="skuup-premium-dashboard-nav-group" aria-label={t.navigation}>
        <div className="skuup-dashboard-sidebar-links">
        {liens.map((lien) => {
          const [hrefPath, hrefHash] = lien.href.split("#");
          const actif = hrefHash === "overview"
            ? pathname === "/admin"
            : pathname === hrefPath;
          return (
            <Link key={lien.href} href={lien.href} prefetch={false} className={`skuup-dashboard-action skuup-premium-dashboard-nav-link group${actif ? " skuup-dashboard-action-active skuup-premium-dashboard-nav-active" : ""}`} aria-current={actif ? "page" : undefined}>
              <span className="skuup-dashboard-action-icon">
                <SkkupIcon name={lien.icon} size={25} sizes="1.55rem" />
              </span>
              <span className="flex-1"><strong className={/^\S+$/u.test(t[lien.key]) ? "skuup-dashboard-nav-label-single-word" : undefined}>{t[lien.key]}</strong></span>
            </Link>
          );
        })}
        </div>
      </nav>
    </div>
  );
}
