"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deconnexion } from "@/lib/auth";
import type { Profil } from "@/lib/dashboard";
import { traductions, useLanguage } from "@/components/i18n/LanguageProvider";

interface MenuCompteDashboardProps {
  profil: Profil | null;
  pseudoSize?: "default" | "auth";
  onLogout?: () => void;
}

/** Menu du compte accessible depuis l'en-tête du sas Dashboard. */
export function MenuCompteDashboard({ profil, pseudoSize = "default", onLogout }: MenuCompteDashboardProps) {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const dernierDeclencheurRef = useRef<HTMLButtonElement | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [erreurDeconnexion, setErreurDeconnexion] = useState(false);
  const { langue } = useLanguage();
  const t = traductions[langue];

  useEffect(() => {
    if (!ouvert) return;
    const premierControle = menuRef.current?.querySelector<HTMLElement>(
      '[role="menuitem"]',
    );
    premierControle?.focus();
  }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;

    function fermerSiExterieur(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOuvert(false);
    }

    function fermerAvecEchap(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOuvert(false);
        requestAnimationFrame(() => dernierDeclencheurRef.current?.focus());
      }
      if (event.key === "Tab") {
        const controles = Array.from(menuRef.current?.querySelectorAll<HTMLElement>(
          '[role="menuitem"]',
        ) ?? []);
        if (!controles.length) return;
        const premier = controles[0];
        const dernier = controles[controles.length - 1];
        if (event.shiftKey && document.activeElement === premier) { event.preventDefault(); dernier.focus(); }
        else if (!event.shiftKey && document.activeElement === dernier) { event.preventDefault(); premier.focus(); }
      }
    }

    document.addEventListener("pointerdown", fermerSiExterieur);
    document.addEventListener("keydown", fermerAvecEchap);
    return () => {
      document.removeEventListener("pointerdown", fermerSiExterieur);
      document.removeEventListener("keydown", fermerAvecEchap);
    };
  }, [ouvert]);

  async function gererDeconnexion() {
    setDeconnexionEnCours(true);
    setErreurDeconnexion(false);
    try {
      await deconnexion();
      onLogout?.();
      router.push("/");
      router.refresh();
    } catch {
      setErreurDeconnexion(true);
    } finally {
      setDeconnexionEnCours(false);
    }
  }

  const pseudo = profil?.pseudo ?? "Compte";

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          className={`skuup-account-trigger${pseudoSize === "auth" ? " skuup-account-trigger--auth" : ""}`}
          aria-haspopup="menu"
          aria-expanded={ouvert}
          aria-label={profil ? `${langue === "en" ? "Open" : "Ouvrir"} ${langue === "en" ? "the menu for" : "le menu de"} ${profil.pseudo}` : langue === "en" ? "Open account menu" : "Ouvrir le menu du compte"}
          onClick={(event) => {
            dernierDeclencheurRef.current = event.currentTarget;
            setOuvert((etat) => !etat);
          }}
        >
          <span className="skuup-account-label">{pseudo}</span>
        </button>

        {ouvert && (
          <div className="skuup-account-menu" role="menu" aria-label={`${langue === "en" ? "Account actions" : "Actions du compte"} ${pseudo}`}>
            <p className="px-3 pt-2 text-xs uppercase tracking-[.14em] text-white/45">{langue === "en" ? "Signed in as" : "Connecté en tant que"}</p>
            <p className="truncate px-3 pb-2 pt-1 text-sm text-white/75">{profil?.email ?? (langue === "en" ? "Loading..." : "Chargement...")}</p>
            <div className="skuup-account-menu-divider" />
            <Link href="/dashboard" role="menuitem" onClick={() => setOuvert(false)}>
              {t.dashboard}
            </Link>
            <Link href="/dashboard/compte" role="menuitem" onClick={() => setOuvert(false)}>
              {langue === "en" ? "My account" : "Mon compte"}
            </Link>
            {profil?.role === "ADMIN" && (
              <Link href="/admin" role="menuitem" onClick={() => setOuvert(false)}>
                {langue === "en" ? "Administration" : "Administration"}
              </Link>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => void gererDeconnexion()}
              disabled={deconnexionEnCours}
            >
              {deconnexionEnCours ? (langue === "en" ? "Logging out..." : "Déconnexion...") : t.logout}
            </button>
            {erreurDeconnexion && (
              <p role="alert" className="px-3 py-2 text-sm text-red-300">
                {langue === "en"
                  ? "Unable to log out. Please try again."
                  : "La déconnexion a échoué. Réessaie."}
              </p>
            )}
          </div>
        )}
      </div>

    </>
  );
}
