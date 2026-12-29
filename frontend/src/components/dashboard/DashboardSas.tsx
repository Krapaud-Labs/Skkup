"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ErreurApi } from "@/lib/api";
import { RequeteAuthentifieeAnnulee } from "@/lib/auth";
import { recupererProfil, type Profil } from "@/lib/dashboard";
import Link from "next/link";
import Image from "next/image";
import { NavigationDashboard } from "@/components/dashboard/NavigationDashboard";
import { DashboardFrame } from "@/components/dashboard/DashboardFrame";
import { TopbarDashboard } from "@/components/dashboard/TopbarDashboard";
import { ViewerHeaderStatsProvider } from "@/components/dashboard/ViewerHeaderStats";
import { traductions, useLanguage } from "@/components/i18n/LanguageProvider";
import { EtatChargementDashboard } from "./EtatChargementDashboard";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";

interface DashboardSasProps {
  children: ReactNode;
}

/** Sas applicatif : shell partagé, navigation utilisateur portée par le menu du pseudo. */
export function DashboardSas({ children }: DashboardSasProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [profil, setProfil] = useState<Profil | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const { langue } = useLanguage();
  const langueCourante = useRef(langue);
  useEffect(() => { langueCourante.current = langue; }, [langue]);
  const t = traductions[langue];
  const titresViewer: Record<string, string> = langue === "en"
    ? {
        "/dashboard": "Your progress space",
        "/dashboard/recompenses": "Rewards",
        "/dashboard/boutique": "Shop",
        "/dashboard/tirages": "Draws",
        "/dashboard/reglement": "Rules",
        "/dashboard/extension": "Extension",
        "/dashboard/compte": "My account",
      }
    : {
        "/dashboard": "Ton espace de progression",
        "/dashboard/recompenses": "Récompenses",
        "/dashboard/boutique": "Boutique",
        "/dashboard/tirages": "Tirages",
        "/dashboard/reglement": "Règlement",
        "/dashboard/extension": "Extension",
        "/dashboard/compte": "Mon compte",
      };
  const titreViewer = titresViewer[pathname] ?? titresViewer["/dashboard"];

  const chargerProfil = useCallback(() => {
    setChargement(true);
    setErreur(null);
    return recupererProfil()
      .then((profilRecu) => setProfil(profilRecu))
      .catch((exception: unknown) => {
        if (exception instanceof RequeteAuthentifieeAnnulee) return;
        if (exception instanceof ErreurApi && exception.statut === 401) {
          router.replace("/");
          return;
        }
        const message = langueCourante.current === "en"
          ? "Unable to load your Skkup space."
          : "Impossible de charger ton espace Skkup.";
        setErreur(message);
        publierNotificationDashboard(langueCourante.current === "en" ? "Dashboard error" : "Erreur du tableau de bord", message, "error");
      })
      .finally(() => setChargement(false));
  }, [router]);

  useEffect(() => {
    queueMicrotask(() => void chargerProfil());
  }, [chargerProfil]);

  if (!profil) {
    return (
      <>
        <div
          className="skuup-shell skuup-app-shell min-h-screen w-full"
          aria-busy="true"
        >
          <div className="mx-auto flex min-h-[24rem] w-full max-w-6xl items-center px-6 py-16">
            <div className="w-full">
              {!erreur && <EtatChargementDashboard
                titre={langue === "en" ? "Loading your Skkup space" : "Chargement de ton espace Skkup"}
                description={langue === "en" ? "Preparing your points, rewards and activity." : "Préparation de tes points, récompenses et activités."}
              />}
              {erreur && (
                <button
                  className="skuup-button skuup-button-outline"
                  type="button"
                  onClick={() => void chargerProfil()}
                  disabled={chargement}
                >
                  {t.content.retry}
                </button>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="skuup-shell skuup-app-shell min-h-screen w-full">
      <ViewerHeaderStatsProvider key={profil.id} profil={profil}>
        <DashboardFrame
          navigationLabel={t.dashboardNav}
          mainLabel={t.dashboard}
          mainLive="polite"
          brand={
            <Link
              href="/"
              className="skuup-premium-dashboard-brand skuup-viewer-brand"
              aria-label={t.home.ariaTitle}
            >
              <Image
                src="/assets/brand/logos/skkup-wordmark-transparent.png"
                alt="Skkup"
                width={2072}
                height={759}
                priority
                className="skuup-dashboard-brand-image"
                sizes="(max-width: 560px) 10rem, (max-width: 900px) 6rem, 12rem"
              />
            </Link>
          }
          navigation={<NavigationDashboard profil={profil} />}
          topbar={<TopbarDashboard profil={profil} title={titreViewer} />}
        >
          {children}
        </DashboardFrame>
      </ViewerHeaderStatsProvider>
      </div>
    </>
  );
}
