"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BoutonCTA } from "@/components/ui/BoutonCTA";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { ErreurApi } from "@/lib/api";
import {
  genererCodeAppariement,
  listerAppareilsApparies,
  revoquerAppareil,
  type AppareilApparie,
  type CodeAppariement as Code,
} from "@/lib/extension";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import {
  EVENEMENT_APPARIEMENTS_MIS_A_JOUR,
} from "@/lib/temps-reel";
import { traductions, useLanguage } from "@/components/i18n/LanguageProvider";
import { useViewerDataFreshness } from "@/components/dashboard/useViewerDataFreshness";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";

const EVENEMENTS_RAFRAICHISSEMENT_EXTENSION = [EVENEMENT_APPARIEMENTS_MIS_A_JOUR] as const;

/**
 * Génération du code à recopier dans l'extension.
 *
 * Le code ne vit que 5 minutes et n'est jamais réaffichable : il n'est
 * donc ni mémorisé ailleurs que dans l'état de ce composant, ni
 * réutilisé après un rechargement de page. Le compte à rebours affiché
 * n'est qu'un confort : c'est le serveur qui refuse un code périmé.
 */

// ─── Compte à rebours ────────────────────────────────────────────────────────

function secondesRestantes(expireAt: string): number {
  return Math.max(0, Math.ceil((Date.parse(expireAt) - Date.now()) / 1000));
}

function formaterDuree(secondes: number): string {
  const minutes = Math.floor(secondes / 60);
  const reste = secondes % 60;
  return `${minutes}:${String(reste).padStart(2, "0")}`;
}

type ExtensionTranslations = (typeof traductions)[keyof typeof traductions]["extension"];

function libelleStatut(statut: AppareilApparie["statut"], t: ExtensionTranslations): string {
  return statut === "ACTIF"
    ? t.statusActive
    : statut === "EXPIRE"
      ? t.statusExpired
      : t.statusRevoked;
}

// ─── Composant ───────────────────────────────────────────────────────────────

export function CodeAppariement({ onFreshnessChange, devicesOpen, onDevicesOpenChange }: { onFreshnessChange?: (fresh: boolean) => void; devicesOpen?: boolean; onDevicesOpenChange?: (open: boolean) => void } = {}) {
  const router = useRouter();
  const { langue } = useLanguage();
  const t = traductions[langue].extension;
  const [localDevicesOpen, setLocalDevicesOpen] = useState(false);
  const isDevicesOpen = devicesOpen ?? localDevicesOpen;
  const setDevicesOpen = useCallback((open: boolean) => {
    setLocalDevicesOpen(open);
    onDevicesOpenChange?.(open);
  }, [onDevicesOpenChange]);

  const [code, setCode] = useState<Code | null>(null);
  const [restant, setRestant] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [appareils, setAppareils] = useState<AppareilApparie[]>([]);
  const [chargementAppareils, setChargementAppareils] = useState(true);
  const [erreurAppareils, setErreurAppareils] = useState<string | null>(null);
  const [authRequise, setAuthRequise] = useState(false);
  const [appareilEnCours, setAppareilEnCours] = useState<string | null>(null);
  const requeteAppareils = useRef(0);

  const chargerAppareils = useCallback(async () => {
    const idRequete = ++requeteAppareils.current;
    try {
      const resultat = await listerAppareilsApparies();
      if (idRequete !== requeteAppareils.current) return false;
        setAppareils(resultat.appareils);
        setAuthRequise(false);
      setErreurAppareils(null);
      onFreshnessChange?.(true);
      return true;
    } catch (exception: unknown) {
      if (idRequete !== requeteAppareils.current) return false;
        if (exception instanceof ErreurApi && exception.statut === 401) {
          setAuthRequise(true);
          setAppareils([]);
          onFreshnessChange?.(false);
          return false;
        }
        setErreurAppareils(
          exception instanceof ErreurApi
            ? exception.message
            : t.apiDevicesError,
        );
      publierNotificationDashboard(langue === "en" ? "Paired devices" : "Appareils associés", exception instanceof ErreurApi ? exception.message : t.apiDevicesError, "error");
      onFreshnessChange?.(false);
      return false;
    } finally {
      setChargementAppareils(false);
    }
  }, [langue, onFreshnessChange, t]);

  const { refreshNow } = useViewerDataFreshness(
    chargerAppareils,
    { socketEvents: EVENEMENTS_RAFRAICHISSEMENT_EXTENSION },
  );

  // Le code affiché sert de cible au focus après génération, pour que la
  // lecture d'écran annonce le code sans que l'usager ait à le chercher.
  const zoneCode = useRef<HTMLParagraphElement | null>(null);
  const devicesTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isDevicesOpen) return;
    const panel = document.getElementById("extension-paired-devices");
    const trigger = devicesTriggerRef.current;
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const getFocusable = () => [...(panel?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? [])].filter((element) => element.getAttribute("aria-hidden") !== "true");
    const initial = getFocusable()[0];
    (initial ?? panel)?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDevicesOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const controls = getFocusable();
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) {
        event.preventDefault();
        panel?.focus({ preventScroll: true });
      } else if (event.shiftKey && (document.activeElement === first || !panel?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (document.activeElement === last || !panel?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [isDevicesOpen, setDevicesOpen]);

  useEffect(() => {
    if (code === null) {
      return;
    }
    // Le compte à rebours est amorcé à la réception du code : seul son
    // rafraîchissement seconde par seconde relève de cet effet.
    const minuterie = window.setInterval(() => {
      setRestant(secondesRestantes(code.expireAt));
    }, 1000);
    return () => window.clearInterval(minuterie);
  }, [code]);

  const revoquer = async (appareil: AppareilApparie) => {
    setAppareilEnCours(appareil.id);
    setErreurAppareils(null);
    try {
      await revoquerAppareil(appareil.id);
      setAppareils((anciens) =>
        anciens.filter((item) => item.id !== appareil.id),
      );
      publierNotificationDashboard(langue === "en" ? "Paired devices" : "Appareils associés", langue === "en" ? "Device disconnected." : "Appareil déconnecté.");
    } catch (exception: unknown) {
      if (exception instanceof ErreurApi && exception.statut === 401) {
        router.push("/connexion");
        return;
      }
      setErreurAppareils(
        exception instanceof ErreurApi
          ? exception.message
            : t.apiRevokeError,
      );
      publierNotificationDashboard(langue === "en" ? "Paired devices" : "Appareils associés", exception instanceof ErreurApi ? exception.message : t.apiRevokeError, "error");
    } finally {
      setAppareilEnCours(null);
    }
  };

  const generer = useCallback(() => {
    setEnCours(true);
    setErreur(null);
    genererCodeAppariement()
      .then((resultat) => {
        setCode(resultat);
        setRestant(secondesRestantes(resultat.expireAt));
        zoneCode.current?.focus();
        publierNotificationDashboard(langue === "en" ? "Extension" : "Extension", langue === "en" ? "A pairing code is ready." : "Un code d’association est prêt.");
      })
      .catch((exception: unknown) => {
        // Le backend est seul juge de l'accès : une 401 signifie que la
        // session est absente ou expirée.
        if (exception instanceof ErreurApi && exception.statut === 401) {
          router.push("/connexion");
          return;
        }
        setErreur(
          exception instanceof ErreurApi
            ? exception.message
            : t.apiCodeError,
        );
        publierNotificationDashboard(langue === "en" ? "Extension" : "Extension", exception instanceof ErreurApi ? exception.message : t.apiCodeError, "error");
      })
      .finally(() => setEnCours(false));
  }, [langue, router, t]);

  const expire = code !== null && restant === 0;
  const appareilsCourants = appareils.filter((appareil) => appareil.statut === "ACTIF");
  const appareilsVides =
    !authRequise &&
    !chargementAppareils &&
    erreurAppareils === null &&
    appareilsCourants.length === 0;

  return (
    <div className="grid items-stretch gap-5 xl:grid-cols-2" data-testid="extension-pairing-grid">
      <CarteGlow className="flex h-full flex-col gap-4" data-testid="extension-pairing-panel">
          <h2 className="text-xl font-bold text-foreground">{t.pairingTitle}</h2>
        <p className="skuup-extension-pairing-description text-sm text-foreground-muted">
          {t.pairingDescription}
        </p>
        <button ref={devicesTriggerRef} type="button" className="skuup-extension-devices-link" aria-expanded={isDevicesOpen} aria-controls="extension-paired-devices" onClick={() => setDevicesOpen(true)}>
          {langue === "en" ? "Manage paired browsers" : "Gérer les navigateurs associés"}
        </button>

        <div className="flex min-h-[5.5rem] flex-col justify-center rounded-xl border border-accent-violet-light/40 bg-background/60 p-4 text-center" data-testid="extension-pairing-code-slot">
          {code !== null ? (
            <>
              <p
                ref={zoneCode}
                tabIndex={-1}
                className="font-mono text-2xl font-bold tracking-[0.25em] text-foreground"
              >
                {code.code}
              </p>
              <p
                className="mt-2 text-xs text-foreground-muted"
                aria-live="polite"
              >
                {expire
                  ? t.expiredCode
                  : t.remainingCode(formaterDuree(restant))}
              </p>
            </>
          ) : (
            <p className="text-sm text-foreground-muted" aria-live="polite">
              {t.codePlaceholder}
            </p>
          )}
        </div>

        {erreur !== null && (
          <p
            role="alert"
            className="rounded-2xl border border-red-400/50 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {erreur}
          </p>
        )}

        <BoutonCTA
          type="button"
          onClick={generer}
          disabled={enCours}
          aria-describedby="extension-pairing-limit"
          className="skuup-button skuup-button-primary w-full sm:w-auto"
        >
          <SkkupIcon name="key" size={30} aria-hidden="true" />
          {enCours
            ? t.generatingCode
            : code === null
              ? t.generateCode
              : t.generateAnotherCode}
        </BoutonCTA>

        <p id="extension-pairing-limit" className="skuup-extension-pairing-limit text-center text-xs text-foreground-muted">
          {t.pairingLimit}
        </p>
      </CarteGlow>

      {isDevicesOpen && <div className="skuup-extension-devices-backdrop" aria-hidden="true" />}
      <CarteGlow id="extension-paired-devices" tabIndex={isDevicesOpen ? -1 : undefined} className="skuup-extension-devices-panel flex h-full flex-col gap-4" role={isDevicesOpen ? "dialog" : undefined} aria-modal={isDevicesOpen ? true : undefined} aria-labelledby="extension-pairings-title" data-testid="extension-devices-panel" data-open={isDevicesOpen ? "true" : "false"}>
        <button type="button" className="skuup-extension-devices-close" aria-label={langue === "en" ? "Close paired devices" : "Fermer les appareils associés"} onClick={() => setDevicesOpen(false)}>{langue === "en" ? "Close" : "Fermer"}</button>
        <div>
          <h2 id="extension-pairings-title" className="text-xl font-bold text-foreground">
            {t.pairedDevicesTitle}
          </h2>
          <p className="text-sm text-foreground-muted">
            {t.pairedDevicesDescription}
          </p>
        </div>
        {authRequise && (
          <div className="rounded-2xl border border-accent-cyan/30 bg-accent-cyan/10 px-4 py-3 text-sm text-foreground-muted" role="status">
            <p>{t.authRequired}</p>
            <Link className="mt-3 inline-flex font-semibold text-accent-cyan underline-offset-4 hover:underline" href="/connexion">
              {t.signIn}
            </Link>
          </div>
        )}
        {chargementAppareils && (
          <p className="text-sm text-foreground-muted" role="status">
            {t.loadingDevices}
          </p>
        )}
        {appareilsVides && (
          <p className="rounded-2xl border border-dashed border-accent-violet-light/40 px-4 py-5 text-center text-sm text-foreground-muted">
            {t.noPairedDevices}
          </p>
        )}
        <ul id="extension-pairings-list" className="grid gap-3" aria-labelledby="extension-pairings-title">
          {appareilsCourants.map((appareil) => {
            return (
              <li
                key={appareil.id}
                className="grid justify-items-center gap-3 rounded-2xl border border-accent-violet-light/20 bg-background/50 p-3"
              >
                <div className="flex w-full min-w-0 items-center justify-center gap-3 text-center">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-300"
                  >
                    <SkkupIcon name="extension" size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {t.pairedDevice}
                    </p>
                    <p className="text-xs text-foreground-muted">
                      {t.pairedSince}{" "}
                      {new Date(appareil.pairedAt).toLocaleDateString(langue === "en" ? "en-GB" : "fr-FR")}{" "}
                      · {libelleStatut(appareil.statut, t)}
                    </p>
                  </div>
                </div>
                <BoutonCTA
                  type="button"
                  variante="secondaire"
                  className="shrink-0 px-3 py-2 text-xs"
                  onClick={() => revoquer(appareil)}
                  disabled={appareilEnCours === appareil.id}
                >
                  {appareilEnCours === appareil.id
                    ? t.revokingDevice
                    : t.revokeDevice}
                </BoutonCTA>
              </li>
            );
          })}
        </ul>
        <div className="flex justify-center">
          <BoutonCTA
            type="button"
            variante="secondaire"
            className="px-3 py-2 text-xs"
            onClick={() => void refreshNow()}
          >
            {t.refreshDevices}
          </BoutonCTA>
        </div>
      </CarteGlow>
    </div>
  );
}
