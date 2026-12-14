"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { SkkupIcon, type SkkupIconName } from "@/components/ui/SkkupIcon";
import { ChangerMotDePasse } from "@/components/auth/ChangerMotDePasse";
import { ViewerDialog } from "@/components/dashboard/ViewerDialog";
import { ErreurApi } from "@/lib/api";
import {
  annulerChangementEmail,
  demanderChangementEmail,
  recupererCodeParrainage,
  renvoyerConfirmationChangementEmail,
} from "@/lib/auth";
import {
  recupererProfil,
  recupererStatistiquesCompte,
  type Profil,
  type StatistiquesCompte,
} from "@/lib/dashboard";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useViewerDataFreshness } from "./useViewerDataFreshness";
import { ViewerFreshnessStatus } from "./ViewerFreshnessStatus";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";

type ModeEdition = "email" | "password";

const STATISTIQUES: Array<{ key: keyof StatistiquesCompte; icon: SkkupIconName; labelFr: string; labelEn: string }> = [
  { key: "validatedWatchSeconds", icon: "clock", labelFr: "Temps de visionnage validé", labelEn: "Validated watch time" },
  { key: "validatedWatchSessions", icon: "play", labelFr: "Sessions validées", labelEn: "Validated sessions" },
  { key: "bestStreak", icon: "trendingUp", labelFr: "Meilleure série", labelEn: "Best streak" },
  { key: "raffleTickets", icon: "ticket", labelFr: "Tickets de tirage obtenus", labelEn: "Raffle tickets earned" },
  { key: "scratchCardsTotal", icon: "scratchCard", labelFr: "Cartes à gratter obtenues", labelEn: "Scratch cards earned" },
  { key: "purchases", icon: "shop", labelFr: "Achats boutique", labelEn: "Shop purchases" },
  { key: "referrals", icon: "users", labelFr: "Filleuls inscrits", labelEn: "Referrals" },
];

export function CompteViewer() {
  const { langue } = useLanguage();
  const anglais = langue === "en";
  const [profil, setProfil] = useState<Profil | null>(null);
  const [statistiques, setStatistiques] = useState<StatistiquesCompte | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurStatistiques, setErreurStatistiques] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [chargementStatistiques, setChargementStatistiques] = useState(true);
  const [freshness, setFreshness] = useState<boolean | null>(null);
  const [codeParrainage, setCodeParrainage] = useState<string | null>(null);
  const [codeChargement, setCodeChargement] = useState(true);
  const [codeErreur, setCodeErreur] = useState(false);
  const [notification, setNotification] = useState<{ message: string; erreur: boolean } | null>(null);
  const [modeEdition, setModeEdition] = useState<ModeEdition | null>(null);
  const [nouvelEmail, setNouvelEmail] = useState("");
  const [motDePasseEmail, setMotDePasseEmail] = useState("");
  const [envoiEmail, setEnvoiEmail] = useState(false);
  const [actionEmail, setActionEmail] = useState<"resend" | "cancel" | null>(null);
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
    document.title = anglais ? "My account | Dashboard | Skkup" : "Mon compte | Dashboard | Skkup";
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

  const actualiserDonnees = useCallback(async () => {
    const [profilResultat, statistiquesResultat] = await Promise.allSettled([
      recupererProfil(),
      recupererStatistiquesCompte(),
    ]);
    const profilDisponible = profilResultat.status === "fulfilled";
    if (profilDisponible) {
      setProfil(profilResultat.value);
      setErreur(null);
    } else {
      const exception = profilResultat.reason as unknown;
      const message = exception instanceof ErreurApi
        ? exception.message
        : anglais ? "Your account is unavailable." : "Ton compte est indisponible.";
      setErreur(message);
      publierNotificationDashboard(anglais ? "Account" : "Compte", message, "error");
    }
    setChargement(false);
    setFreshness(profilDisponible);

    if (statistiquesResultat.status === "fulfilled") {
      setStatistiques(statistiquesResultat.value);
      setErreurStatistiques(false);
    } else {
      setErreurStatistiques(true);
    }
    setChargementStatistiques(false);
    return profilDisponible && statistiquesResultat.status === "fulfilled";
  }, [anglais]);
  const { refreshNow } = useViewerDataFreshness(actualiserDonnees);

  function fermerModalEdition() {
    setModeEdition(null);
    setNouvelEmail("");
    setMotDePasseEmail("");
  }

  function choisirModeEdition(mode: ModeEdition) {
    setModeEdition(mode);
    setNouvelEmail("");
    setMotDePasseEmail("");
  }

  const reessayer = () => {
    setChargement(true);
    setChargementStatistiques(true);
    setErreur(null);
    setErreurStatistiques(false);
    void refreshNow();
  };

  async function reessayerStatistiques() {
    setChargementStatistiques(true);
    setErreurStatistiques(false);
    try {
      setStatistiques(await recupererStatistiquesCompte());
    } catch {
      setErreurStatistiques(true);
    } finally {
      setChargementStatistiques(false);
    }
  }

  async function soumettreChangementEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const adresse = nouvelEmail.trim();
    setEnvoiEmail(true);
    try {
      await demanderChangementEmail({ newEmail: adresse, currentPassword: motDePasseEmail });
      setProfil((valeur) => valeur ? { ...valeur, pendingEmail: adresse } : valeur);
      fermerModalEdition();
      notifier(anglais
        ? "A confirmation link was sent. Your current email stays active until confirmation."
        : "Un lien de confirmation a été envoyé. Ton adresse actuelle reste active jusqu’à confirmation.");
      void actualiserDonnees();
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi
        ? exception.message
        : anglais ? "Unable to request this email change." : "Impossible de demander ce changement d’adresse.";
      notifier(message, true);
    } finally {
      setEnvoiEmail(false);
    }
  }

  async function agirSurEmail(action: "resend" | "cancel") {
    setActionEmail(action);
    try {
      if (action === "resend") {
        await renvoyerConfirmationChangementEmail();
        notifier(anglais ? "The confirmation link was sent again." : "Le lien de confirmation a été renvoyé.");
      } else {
        await annulerChangementEmail();
        setProfil((valeur) => valeur ? { ...valeur, pendingEmail: null } : valeur);
        notifier(anglais ? "The pending email change was cancelled." : "La demande de changement d’adresse a été annulée.");
      }
      void actualiserDonnees();
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi
        ? exception.message
        : anglais ? "The email request could not be updated." : "Impossible de modifier la demande d’adresse.";
      notifier(message, true);
    } finally {
      setActionEmail(null);
    }
  }

  const nombre = (valeur: number) => new Intl.NumberFormat(anglais ? "en-US" : "fr-FR", { maximumFractionDigits: 0 }).format(valeur);
  const duree = (secondes: number) => {
    const totalMinutes = Math.round(secondes / 60);
    const heures = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (heures > 0) return anglais ? `${nombre(heures)} hr ${nombre(minutes)} min` : `${nombre(heures)} h ${nombre(minutes)} min`;
    return `${nombre(totalMinutes)} ${anglais ? "min" : "min"}`;
  };
  const valeurStat = (key: keyof StatistiquesCompte, data: StatistiquesCompte) => {
    if (key === "validatedWatchSeconds") return duree(data.validatedWatchSeconds);
    if (key === "bestStreak") return `${nombre(data.bestStreak)} ${anglais ? "days" : "jours"}`;
    return nombre(data[key]);
  };

  return (
    <div className="skuup-viewer-page skuup-secondary-dashboard-page skuup-secondary-account">
      <ViewerFreshnessStatus fresh={freshness} english={anglais} />
      <header className="skuup-dashboard-page-header skuup-secondary-page-title">
        <h1 className="skuup-dashboard-page-title">{anglais ? "My account" : "Mon compte"}</h1>
      </header>
      {erreur && (
        <div className="skuup-viewer-error skuup-account-error" role="alert">
          <span>{erreur}</span>
          <button type="button" onClick={reessayer}>{anglais ? "Try again" : "Réessayer"}</button>
        </div>
      )}
      {profil && (
        <main className="skuup-account-layout">
          <div className="skuup-account-primary-column">
            <CarteGlow className="skuup-account-information" aria-labelledby="account-information-title">
              <div className="skuup-account-card-heading">
                <span className="skuup-account-avatar"><SkkupIcon name="userAvatar" size={42} /></span>
                <div>
                  <p className="skuup-kicker">{anglais ? "Your profile" : "Ton profil"}</p>
                  <h2 id="account-information-title">{profil.pseudo}</h2>
                  <p>{anglais ? "Account information and security" : "Informations et sécurité du compte"}</p>
                </div>
              </div>
              <dl className="skuup-account-facts">
                <div><SkkupIcon name="envelope" size={24} /><span><dt>{anglais ? "Email address" : "Adresse e-mail"}</dt><dd>{profil.email}</dd></span></div>
                <div><SkkupIcon name="points" size={24} /><span><dt>{anglais ? "Current points balance" : "Solde actuel de points"}</dt><dd>{nombre(profil.soldePoints)} pts</dd></span></div>
                <div><SkkupIcon name="calendar" size={24} /><span><dt>{anglais ? "Member since" : "Membre depuis"}</dt><dd>{formaterDate(profil.createdAt)}</dd></span></div>
                <div><SkkupIcon name="trendingUp" size={24} /><span><dt>{anglais ? "Current streak" : "Série actuelle"}</dt><dd>{nombre(profil.streakActuel)} {anglais ? "days" : "jours"}</dd></span></div>
              </dl>
              {profil.pendingEmail && (
                <section className="skuup-account-pending-email" aria-labelledby="pending-email-title">
                  <div className="skuup-account-pending-copy">
                    <SkkupIcon name="statusPending" size={22} />
                    <div>
                      <h3 id="pending-email-title">{anglais ? "Email change awaiting confirmation" : "Changement d’e-mail en attente"}</h3>
                      <p>{anglais ? "Current address" : "Adresse actuelle"} : <strong>{profil.email}</strong></p>
                      <p>{anglais ? "New address" : "Nouvelle adresse"} : <strong>{profil.pendingEmail}</strong></p>
                    </div>
                  </div>
                  <div className="skuup-account-pending-actions">
                    <button className="skuup-button skuup-button-outline" type="button" disabled={actionEmail !== null} onClick={() => void agirSurEmail("resend")}>
                      {actionEmail === "resend" ? (anglais ? "Sending…" : "Envoi…") : anglais ? "Resend link" : "Renvoyer le lien"}
                    </button>
                    <button className="skuup-account-text-button" type="button" disabled={actionEmail !== null} onClick={() => void agirSurEmail("cancel")}>
                      {actionEmail === "cancel" ? (anglais ? "Cancelling…" : "Annulation…") : anglais ? "Cancel request" : "Annuler la demande"}
                    </button>
                  </div>
                </section>
              )}
              <div className="skuup-account-information-actions">
                <button className="skuup-button skuup-button-primary" type="button" onClick={() => choisirModeEdition("email")}>
                  <SkkupIcon name="edit" size={18} />{anglais ? "Edit account information" : "Modifier mes informations"}
                </button>
              </div>
            </CarteGlow>

            <CarteGlow className="skuup-account-referral" aria-labelledby="referral-code-title">
              <div className="skuup-account-section-heading">
                <SkkupIcon name="userGroup" size={24} />
                <div>
                  <p className="skuup-kicker">{anglais ? "Referral" : "Parrainage"}</p>
                  <h2 id="referral-code-title">{anglais ? "Your personal code" : "Ton code personnel"}</h2>
                </div>
              </div>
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
              <Link className="skuup-account-extension-link" href="/dashboard/extension">
                <SkkupIcon name="extension" size={22} />
                <span>{anglais ? "Manage the Skkup extension" : "Gérer l’extension Skkup"}</span>
                <SkkupIcon name="arrowUpRight" size={18} />
              </Link>
            </CarteGlow>
          </div>

          <CarteGlow className="skuup-account-statistics" aria-labelledby="account-statistics-title">
            <header className="skuup-account-statistics-heading">
              <div>
                <p className="skuup-kicker">{anglais ? "Your journey" : "Ton parcours"}</p>
                <h2 id="account-statistics-title">{anglais ? "Since you joined" : "Depuis la création du compte"}</h2>
              </div>
              <span className="skuup-account-statistics-badge"><SkkupIcon name="analytics" size={22} /></span>
            </header>
            {chargementStatistiques && !statistiques ? (
              <div className="skuup-account-stats-loading" role="status" aria-label={anglais ? "Loading account statistics" : "Chargement des statistiques du compte"}>
                {STATISTIQUES.map((item) => <span key={item.key} />)}
              </div>
            ) : erreurStatistiques && !statistiques ? (
              <div className="skuup-account-stats-error" role="alert">
                <p>{anglais ? "Account statistics could not be loaded." : "Les statistiques du compte n’ont pas pu être chargées."}</p>
                <button className="skuup-button skuup-button-outline" type="button" onClick={() => void reessayerStatistiques()}>
                  {anglais ? "Try again" : "Réessayer"}
                </button>
              </div>
            ) : statistiques ? (
              <ol className="skuup-account-stat-list">
                {STATISTIQUES.map((item) => (
                  <li key={item.key}>
                    <span className="skuup-account-stat-icon"><SkkupIcon name={item.icon} size={25} /></span>
                    <span className="skuup-account-stat-label">{anglais ? item.labelEn : item.labelFr}</span>
                    <span className="skuup-account-stat-value">
                      <strong>{valeurStat(item.key, statistiques)}</strong>
                      {item.key === "scratchCardsTotal" && <small>{nombre(statistiques.scratchCardsScratched)} {anglais ? "scratched" : "grattées"}</small>}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
          </CarteGlow>
        </main>
      )}
      {profil === null && chargement && !erreur && (
        <p role="status" className="skuup-viewer-state">{anglais ? "Loading account…" : "Chargement du compte…"}</p>
      )}
      {notification && (
        <p className={`skuup-viewer-notification-toast${notification.erreur ? " is-error" : ""}`} role={notification.erreur ? "alert" : "status"} aria-live={notification.erreur ? "assertive" : "polite"}>
          {notification.message}
        </p>
      )}
      {modeEdition && (
        <ViewerDialog
          title={anglais ? "Edit account information" : "Modifier mes informations"}
          closeLabel={anglais ? "Close" : "Fermer"}
          onClose={fermerModalEdition}
          className="skuup-account-edit-dialog"
        >
          <p className="skuup-account-dialog-intro">{anglais ? "Choose what you want to update." : "Choisis les informations à modifier."}</p>
          <div className="skuup-account-edit-switch" role="group" aria-label={anglais ? "Information to edit" : "Information à modifier"}>
            <button type="button" aria-pressed={modeEdition === "email"} onClick={() => choisirModeEdition("email")}>
              {anglais ? "Email address" : "Adresse e-mail"}
            </button>
            <button type="button" aria-pressed={modeEdition === "password"} onClick={() => choisirModeEdition("password")}>
              {anglais ? "Password" : "Mot de passe"}
            </button>
          </div>
          {modeEdition === "email" ? (
            <form className="skuup-account-email-form" onSubmit={(event) => void soumettreChangementEmail(event)}>
              <p>{anglais ? "Your current address remains active until you confirm the link sent to the new address." : "Ton adresse actuelle reste active jusqu’à la confirmation du lien envoyé à la nouvelle adresse."}</p>
              <label>
                {anglais ? "New email address" : "Nouvelle adresse e-mail"}
                <input type="email" autoComplete="email" required value={nouvelEmail} onChange={(event) => setNouvelEmail(event.target.value)} />
              </label>
              <label>
                {anglais ? "Current password" : "Mot de passe actuel"}
                <input type="password" autoComplete="current-password" required value={motDePasseEmail} onChange={(event) => setMotDePasseEmail(event.target.value)} />
              </label>
              <div className="skuup-account-dialog-actions">
                <button className="skuup-button skuup-button-outline" type="button" onClick={fermerModalEdition}>{anglais ? "Cancel" : "Annuler"}</button>
                <button className="skuup-button skuup-button-primary" type="submit" disabled={envoiEmail}>
                  {envoiEmail ? (anglais ? "Sending…" : "Envoi…") : anglais ? "Send confirmation link" : "Envoyer le lien de confirmation"}
                </button>
              </div>
            </form>
          ) : (
            <div className="skuup-account-password-modal">
              <p>{anglais ? "Changing your password signs out other sessions and paired devices. You will need to sign in again." : "Changer ton mot de passe déconnecte les autres sessions et les appareils associés. Tu devras te reconnecter."}</p>
              <ChangerMotDePasse embedded />
            </div>
          )}
        </ViewerDialog>
      )}
    </div>
  );
}
