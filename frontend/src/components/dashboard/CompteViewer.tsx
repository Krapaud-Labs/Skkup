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

export function CompteViewer() {
  const { langue } = useLanguage();
  const anglais = langue === "en";
  const [profil, setProfil] = useState<Profil | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [codeParrainage, setCodeParrainage] = useState<string | null>(null);
  const [codeChargement, setCodeChargement] = useState(true);
  const [codeErreur, setCodeErreur] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    erreur: boolean;
  } | null>(null);
  const expirationNotification = useRef<number | null>(null);

  const notifier = useCallback((message: string, estErreur = false) => {
    if (expirationNotification.current !== null) {
      window.clearTimeout(expirationNotification.current);
    }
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

  useEffect(
    () => () => {
      if (expirationNotification.current !== null) {
        window.clearTimeout(expirationNotification.current);
      }
    },
    [],
  );

  async function copierCodeParrainage() {
    if (!codeParrainage) return;
    try {
      await navigator.clipboard.writeText(codeParrainage);
      notifier(
        anglais
          ? "Referral code copied."
          : "Code de parrainage copié.",
      );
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
      ? anglais
        ? "Date unavailable"
        : "Date indisponible"
      : valeur.toLocaleDateString(anglais ? "en-US" : "fr-FR");
  };

  useEffect(() => {
    recupererProfil()
      .then(setProfil)
      .catch((exception: unknown) =>
        setErreur(
          exception instanceof ErreurApi
            ? exception.message
            : anglais
              ? "Your account is unavailable."
              : "Ton compte est indisponible.",
        ),
      );
  }, [anglais]);

  return (
    <div className="skuup-viewer-page">
      <header className="skuup-dashboard-page-header">
        <p className="skuup-kicker">
          {anglais ? "Personal space" : "Espace personnel"}
        </p>
        <h1 className="skuup-dashboard-page-title flex items-center gap-3">
          <SkkupIcon name="users" size={38} />
          {anglais ? "My account" : "Mon compte"}
        </h1>
        <p>
          {anglais
            ? "Manage your profile and security without exposing any private data in the interface."
            : "Gère ton profil et ta sécurité sans exposer de donnée privée inutile dans l’interface."}
        </p>
      </header>
      {erreur && (
        <p role="alert" className="skuup-viewer-error">
          {erreur}
        </p>
      )}
      {profil && (
        <div className="skuup-viewer-account-grid">
          <CarteGlow className="skuup-viewer-section">
            <p className="skuup-kicker">{anglais ? "Profile" : "Profil"}</p>
            <h2>{profil.pseudo}</h2>
            <dl className="skuup-viewer-profile-list">
              <div>
                <dt>{anglais ? "Email" : "E-mail"}</dt>
                <dd>{profil.email}</dd>
              </div>
              <div>
                <dt>{anglais ? "Points balance" : "Solde de points"}</dt>
                <dd>{profil.soldePoints}</dd>
              </div>
              <div>
                <dt>{anglais ? "Current streak" : "Série actuelle"}</dt>
                <dd>
                  {profil.streakActuel} {anglais ? "days" : "jours"}
                </dd>
              </div>
              <div>
                <dt>{anglais ? "Member since" : "Membre depuis"}</dt>
                <dd>{formaterDate(profil.createdAt)}</dd>
              </div>
            </dl>
            <Link
              className="skuup-button skuup-button-outline mt-5 inline-flex"
              href="/dashboard/extension"
            >
              {anglais ? "Manage extension" : "Gérer l’extension"}
            </Link>
            <section className="skuup-viewer-referral" aria-labelledby="referral-code-title">
              <p className="skuup-kicker">{anglais ? "Referral" : "Parrainage"}</p>
              <h3 id="referral-code-title">
                {anglais ? "Your personal code" : "Ton code personnel"}
              </h3>
              <p className="skuup-viewer-referral-description">
                {anglais
                  ? "Share this optional code with someone creating a Skkup account. No bonus or points are awarded."
                  : "Partage ce code facultatif avec une personne qui crée un compte Skkup. Aucun bonus ni point n’est attribué."}
              </p>
              <div className="skuup-viewer-referral-actions">
                <code className="skuup-viewer-referral-code" aria-live="polite">
                  {codeChargement
                    ? anglais
                      ? "Loading…"
                      : "Chargement…"
                    : codeParrainage ?? "—"}
                </code>
                {codeErreur ? (
                  <button
                    className="skuup-button skuup-button-outline"
                    type="button"
                    onClick={() => void chargerCodeParrainage()}
                  >
                    {anglais ? "Retry" : "Réessayer"}
                  </button>
                ) : (
                  <button
                    className="skuup-button skuup-button-outline"
                    type="button"
                    disabled={codeChargement || !codeParrainage}
                    onClick={() => void copierCodeParrainage()}
                  >
                    {anglais ? "Copy code" : "Copier le code"}
                  </button>
                )}
              </div>
              {notification && (
                <p
                  className={`skuup-viewer-notification-toast${notification.erreur ? " is-error" : ""}`}
                  role={notification.erreur ? "alert" : "status"}
                  aria-live={notification.erreur ? "assertive" : "polite"}
                >
                  {notification.message}
                </p>
              )}
            </section>
          </CarteGlow>
          <ChangerMotDePasse />
        </div>
      )}
      {profil === null && !erreur && (
        <p role="status" className="skuup-viewer-state">
          {anglais ? "Loading account…" : "Chargement du compte…"}
        </p>
      )}
    </div>
  );
}
