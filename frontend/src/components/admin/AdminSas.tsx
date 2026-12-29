"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ErreurApi } from "@/lib/api";
import { RequeteAuthentifieeAnnulee } from "@/lib/auth";
import { recupererProfil, type Profil } from "@/lib/dashboard";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";

const AdminProfilContext = createContext<Profil | null>(null);

export function useAdminProfil() {
  return useContext(AdminProfilContext);
}

export function AdminSas({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [profil, setProfil] = useState<Profil | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const { langue } = useLanguage();

  const chargerProfil = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    let dernierErreur: unknown;
    for (let tentative = 0; tentative < 3; tentative += 1) {
      try {
        const profilRecu = await recupererProfil();
        if (profilRecu.role !== "ADMIN") {
          setChargement(false);
          router.replace("/dashboard");
          return;
        }
        setChargement(false);
        setProfil(profilRecu);
        return;
      } catch (exception: unknown) {
        if (exception instanceof RequeteAuthentifieeAnnulee) {
          setChargement(false);
          return;
        }
        dernierErreur = exception;
        if (exception instanceof ErreurApi && exception.statut === 401) {
          router.replace("/connexion");
          return;
        }
        if (tentative < 2) await new Promise((resolve) => window.setTimeout(resolve, 250 * (tentative + 1)));
      }
    }
    if (dernierErreur) {
      const message = langue === "en" ? "Unable to load the administration space." : "Impossible de charger l’espace administrateur.";
      setErreur(message);
      publierNotificationDashboard(langue === "en" ? "Administration error" : "Erreur d’administration", message, "error");
    }
    setChargement(false);
  }, [langue, router]);

  useEffect(() => {
    queueMicrotask(() => void chargerProfil());
  }, [chargerProfil]);

  return (
    <div
      className="skuup-shell skuup-app-shell min-h-screen w-full"
      aria-busy={!profil ? "true" : undefined}
    >
      {profil ? (
        <AdminProfilContext.Provider value={profil}>
          {children}
        </AdminProfilContext.Provider>
      ) : (
        <div className="mx-auto flex min-h-[24rem] w-full max-w-6xl flex-col items-center justify-center gap-3 px-6 py-16">
          <h1 className="skuup-dashboard-page-title flex items-center gap-3">
            <Image src="/assets/brand/marks/skkup-s-favicon.png" alt="" aria-hidden="true" width={40} height={40} className="size-10 shrink-0 object-contain" />
            {langue === "en" ? "Skkup administration" : "Administration Skkup"}
          </h1>
          {!erreur && <p role="status" className="text-sm text-foreground-muted">{langue === "en" ? "Loading the administration space…" : "Chargement de l’espace administrateur…"}</p>}
          {erreur && <button className="skuup-button skuup-button-outline" type="button" onClick={() => void chargerProfil()} disabled={chargement}>{langue === "en" ? "Try again" : "Réessayer"}</button>}
        </div>
      )}
    </div>
  );
}
