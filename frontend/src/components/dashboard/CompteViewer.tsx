"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { ChangerMotDePasse } from "@/components/auth/ChangerMotDePasse";
import { ErreurApi } from "@/lib/api";
import { recupererCodeParrainage } from "@/lib/auth";
import { recupererProfil, type Profil } from "@/lib/dashboard";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useViewerDataFreshness } from "./useViewerDataFreshness";
import { ViewerFreshnessStatus } from "./ViewerFreshnessStatus";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";

export function CompteViewer() {
  const { langue } = useLanguage();
  const anglais = langue === "en";
  const [profil, setProfil] = useState<Profil | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [freshness, setFreshness] = useState<boolean | null>(null);
  const [codeParrainage, setCodeParrainage] = useState<string | null>(null);
  const [codeChargement, setCodeChargement] = useState(true);
  const [codeErreur, setCodeErreur] = useState(false);
  const [notification, setNotification] = useState<{ message: string; erreur: boolean } | null>(null);
  const expirationNotification = useRef<number | null>(null);

  const notifier = useCallback((message: string, estErreur = false) => {
    if (expirationNotification.current !== null) window.clearTimeout(expirationNotification.current);
    setNotification({ message, erreur: estErreur });
    expirationNotification.current = window.setTimeout(() => {
      setNotification(null);
      expirationNotification.current = null;
    }, 4200);
  }, []);

  const chargerCodeParrainage = useCallback(async () => {
    setCodeChargement(true);
    setCodeErreur(false);
    try {
      const { codeParrainage: code } = await recupererCodeParrainage();
      setCodeParrainage(code);
    } catch {
      setCodeErreur(true);
      notifier(
        anglais
          ? "Your referral code could not be loaded. Please try again."
          : "Impossible de charger ton code de parrainage. Réessaie dans un instant.",
        true,
      );
    } finally {
      setCodeChargement(false);
    }
  }, [anglais, notifier]);

  useEffect(() => {
    document.title = anglais
      ? "My account | Dashboard | Skkup"
      : "Mon compte | Dashboard | Skkup";
  }, [anglais]);

  useEffect(() => {
    const timer = window.setTimeout(() => void chargerCodeParrainage(), 0);
    return () => window.clearTimeout(timer);
  }, [chargerCodeParrainage]);

  useEffect(() => () => {
    if (expirationNotification.current !== null) window.clearTimeout(expirationNotification.current);
  }, []);

  async function copierCodeParrainage() {
    if (!codeParrainage) return;
    try {
      await navigator.clipboard.writeText(codeParrainage);
      notifier(anglais ? "Referral code copied." : "Code de parrainage copié.");
    } catch {
      notifier(
        anglais
          ? "Could not copy the code. Check clipboard permissions and try again."
          : "Impossible de copier le code. Vérifie l’accès au presse-papiers et réessaie.",
        true,
      );
    }
  }

  const formaterDate = (date: string) => {
    const valeur = new Date(date);
    return Number.isNaN(valeur.getTime())
      ? anglais ? "Date unavailable" : "Date indisponible"
      : valeur.toLocaleDateString(anglais ? "en-US" : "fr-FR", { dateStyle: "long" });
  };

  const actualiserProfil = useCallback(async () => {
    try {
      const valeur = await recupererProfil();
      setProfil(valeur);
      setErreur(null);
      setChargement(false);
      setFreshness(true);
      return true;
    } catch (exception: unknown) {
      setFreshness(false);
      const message = exception instanceof ErreurApi
        ? exception.message
        : anglais ? "Your account is unavailable." : "Ton compte est indisponible.";
      setErreur(message);
      publierNotificationDashboard(anglais ? "Account" : "Compte", message, "error");
      setChargement(false);
      return false;
    }
  }, [anglais]);
  const { refreshNow } = useViewerDataFreshness(actualiserProfil);

  const reessayer = () => {
    setChargement(true);
    setErreur(null);
    void refreshNow();
  };

  return (
    <div className="skuup-viewer-page skuup-secondary-dashboard-page skuup-secondary-account">
      <ViewerFreshnessStatus fresh={freshness} english={anglais} />
      <header className="skuup-dashboard-page-header skuup-secondary-page-title">
        <h1 className="skuup-dashboard-page-title">{anglais ? "My account" : "Mon compte"}</h1>
      </header>
      {erreur && (
        <div className="skuup-viewer-error skuup-account-error">
          <button type="button" onClick={reessayer}>{anglais ? "Try again" : "Réessayer"}</button>
        </div>
      )}
      {profil && (
        <div className="skuup-account-layout">
          <CarteGlow tabIndex={0} className="skuup-account-profile-hero">
            <span className="skuup-account-avatar"><SkkupIcon name="userAvatar" size={56} /></span>
            <div>
              <h2>{anglais ? "Profile" : "Profil"}</h2>
              <p>{anglais ? "Manage your account information and security." : "Gérez vos informations de compte et votre sécurité."}</p>
              <small>{anglais ? "Username" : "Pseudo"}</small>
              <strong>{profil.pseudo}</strong>
            </div>
          </CarteGlow>
          <div className="skuup-account-detail-grid">
            <CarteGlow tabIndex={0} className="skuup-viewer-section skuup-account-details">
              <h2>{anglais ? "Account information" : "Informations du compte"}</h2>
              <p>{anglais ? "View your account details." : "Consultez les détails de votre compte."}</p>
              <dl className="skuup-account-facts">
                <div><SkkupIcon name="envelope" size={28} /><span><dt>{anglais ? "Email" : "E-mail"}</dt><dd>{profil.email}</dd></span></div>
                <div><SkkupIcon name="points" size={28} /><span><dt>{anglais ? "Points balance" : "Solde de points"}</dt><dd>{new Intl.NumberFormat(anglais ? "en-US" : "fr-FR", { maximumFractionDigits: 0, useGrouping: "always" }).format(profil.soldePoints)} pts</dd></span></div>
                <div><SkkupIcon name="calendar" size={28} /><span><dt>{anglais ? "Member since" : "Membre depuis"}</dt><dd>{formaterDate(profil.createdAt)}</dd></span></div>
              </dl>
              <section className="skuup-viewer-referral" aria-labelledby="referral-code-title">
                <p className="skuup-kicker">{anglais ? "Referral" : "Parrainage"}</p>
                <h3 id="referral-code-title">{anglais ? "Your personal code" : "Ton code personnel"}</h3>
                <p className="skuup-viewer-referral-description">
                  {anglais
                    ? "Share this optional code with someone creating a Skkup account. No bonus or points are awarded."
                    : "Partage ce code facultatif avec une personne qui crée un compte Skkup. Aucun bonus ni point n’est attribué."}
                </p>
                <div className="skuup-viewer-referral-actions">
                  <code className="skuup-viewer-referral-code" aria-live="polite">
                    {codeChargement ? anglais ? "Loading…" : "Chargement…" : codeParrainage ?? "—"}
                  </code>
                  {codeErreur ? (
                    <button className="skuup-button skuup-button-outline" type="button" onClick={() => void chargerCodeParrainage()}>
                      {anglais ? "Retry" : "Réessayer"}
                    </button>
                  ) : (
                    <button className="skuup-button skuup-button-outline" type="button" disabled={codeChargement || !codeParrainage} onClick={() => void copierCodeParrainage()}>
                      {anglais ? "Copy code" : "Copier le code"}
                    </button>
                  )}
                </div>
                {notification && (
                  <p className={`skuup-viewer-notification-toast${notification.erreur ? " is-error" : ""}`} role={notification.erreur ? "alert" : "status"} aria-live={notification.erreur ? "assertive" : "polite"}>
                    {notification.message}
                  </p>
                )}
              </section>
            </CarteGlow>
            <CarteGlow tabIndex={0} className="skuup-viewer-section skuup-account-activity-extension">
              <h2>{anglais ? "Activity and extension" : "Activité et extension"}</h2>
              <p>{anglais ? "Track your progress and manage the extension." : "Suivez votre progression et gérez l’extension."}</p>
              <div className="skuup-account-streak"><SkkupIcon name="analytics" size={34} /><span><strong>{anglais ? "Current streak" : "Série actuelle"}</strong><small>{profil.streakActuel} {anglais ? "days" : "jours"}</small></span></div>
              <div className="skuup-account-extension"><SkkupIcon name="extension" size={38} /><span><strong>{anglais ? "Manage the extension" : "Gérer l’extension"}</strong><small>{anglais ? "Configure and sync your Skkup extension." : "Configurez et synchronisez l’extension Skkup."}</small></span><Link className="skuup-button skuup-button-outline" href="/dashboard/extension">{anglais ? "Manage" : "Gérer"}</Link></div>
            </CarteGlow>
          </div>
          <section className="skuup-account-password" aria-labelledby="account-password-title">
            <div className="skuup-account-password-heading">
              <h2 id="account-password-title">{anglais ? "Change your password" : "Changer le mot de passe"}</h2>
              <p>{anglais ? "Update your account password." : "Mettez à jour le mot de passe de votre compte."}</p>
            </div>
            <span className="skuup-account-password-icon" aria-hidden="true"><SkkupIcon name="lock" size={78} /></span>
            <div className="skuup-account-password-form" tabIndex={0}><ChangerMotDePasse embedded /></div>
          </section>
        </div>
      )}
      {profil === null && chargement && !erreur && (
        <p role="status" className="skuup-viewer-state">{anglais ? "Loading account…" : "Chargement du compte…"}</p>
      )}
    </div>
  );
}
