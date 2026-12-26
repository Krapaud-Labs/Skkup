"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  supprimerCompte,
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

const DUREE_MAINTIEN_SUPPRESSION_MS = 3000;
const ACCOUNT_ICON_SOURCES = {
  avatar: "/assets/dashboard/icons/rendered/account-user-avatar.png?v=656f3ace",
  email: "/assets/dashboard/icons/rendered/account-envelope.png?v=95de7b07",
  calendar: "/assets/dashboard/icons/rendered/account-calendar.png?v=a19a312a",
  edit: "/assets/dashboard/icons/rendered/account-edit.png?v=40b87e48",
  activity: "/assets/dashboard/icons/rendered/account-activity.png?v=ede5e543",
} as const;

export function CompteViewer() {
  const router = useRouter();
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
  const [dialogueSuppression, setDialogueSuppression] = useState(false);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);
  const [erreurSuppression, setErreurSuppression] = useState<string | null>(null);
  const [progressionMaintien, setProgressionMaintien] = useState(0);
  const [secondesRestantes, setSecondesRestantes] = useState(3);
  const expirationNotification = useRef<number | null>(null);
  const minuterieMaintien = useRef<number | null>(null);
  const debutMaintien = useRef<number | null>(null);
  const sourceMaintien = useRef<"pointer" | "keyboard" | null>(null);
  const requeteSuppressionEnvoyee = useRef(false);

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
    if (minuterieMaintien.current !== null) window.clearInterval(minuterieMaintien.current);
  }, []);

  useEffect(() => {
    const annulerSiMasquee = () => {
      if (document.visibilityState === "hidden") annulerMaintienSuppression();
    };
    window.addEventListener("blur", annulerMaintienSuppression);
    document.addEventListener("visibilitychange", annulerSiMasquee);
    return () => {
      window.removeEventListener("blur", annulerMaintienSuppression);
      document.removeEventListener("visibilitychange", annulerSiMasquee);
    };
  }, []);

  function annulerMaintienSuppression() {
    if (minuterieMaintien.current !== null) {
      window.clearInterval(minuterieMaintien.current);
      minuterieMaintien.current = null;
    }
    debutMaintien.current = null;
    sourceMaintien.current = null;
    setProgressionMaintien(0);
    setSecondesRestantes(3);
  }

  function terminerMinuterieMaintien() {
    if (minuterieMaintien.current !== null) {
      window.clearInterval(minuterieMaintien.current);
      minuterieMaintien.current = null;
    }
    debutMaintien.current = null;
    sourceMaintien.current = null;
  }

  async function envoyerSuppressionCompte() {
    if (requeteSuppressionEnvoyee.current) return;
    requeteSuppressionEnvoyee.current = true;
    setSuppressionEnCours(true);
    setErreurSuppression(null);
    try {
      await supprimerCompte();
      setDialogueSuppression(false);
      router.replace("/connexion?accountDeleted=1");
      router.refresh();
    } catch (exception: unknown) {
      requeteSuppressionEnvoyee.current = false;
      setProgressionMaintien(0);
      setSecondesRestantes(3);
      const message = exception instanceof ErreurApi
        ? exception.statut === 0 || exception.statut >= 500
          ? anglais
            ? "We could not confirm whether your account deletion completed. Check your account status before trying again."
            : "La suppression n’a pas pu être confirmée. Vérifie l’état de ton compte avant de réessayer."
          : exception.message
        : anglais
          ? "We could not confirm whether your account deletion completed. Check your account status before trying again."
          : "La suppression n’a pas pu être confirmée. Vérifie l’état de ton compte avant de réessayer.";
      setErreurSuppression(message);
    } finally {
      setSuppressionEnCours(false);
    }
  }

  function commencerMaintienSuppression(source: "pointer" | "keyboard") {
    if (suppressionEnCours || requeteSuppressionEnvoyee.current || minuterieMaintien.current !== null) return;
    const debut = performance.now();
    debutMaintien.current = debut;
    sourceMaintien.current = source;
    setProgressionMaintien(0);
    setSecondesRestantes(3);
    minuterieMaintien.current = window.setInterval(() => {
      const ecoule = Math.min(performance.now() - debut, DUREE_MAINTIEN_SUPPRESSION_MS);
      setProgressionMaintien(ecoule / DUREE_MAINTIEN_SUPPRESSION_MS);
      setSecondesRestantes(Math.ceil((DUREE_MAINTIEN_SUPPRESSION_MS - ecoule) / 1000));
      if (ecoule >= DUREE_MAINTIEN_SUPPRESSION_MS) {
        terminerMinuterieMaintien();
        setProgressionMaintien(1);
        setSecondesRestantes(0);
        void envoyerSuppressionCompte();
      }
    }, 50);
  }

  function terminerMaintienSuppression(source: "pointer" | "keyboard") {
    if (sourceMaintien.current !== source || debutMaintien.current === null) return;
    const maintienComplet = performance.now() - debutMaintien.current >= DUREE_MAINTIEN_SUPPRESSION_MS;
    terminerMinuterieMaintien();
    if (maintienComplet) {
      setProgressionMaintien(1);
      setSecondesRestantes(0);
      void envoyerSuppressionCompte();
    } else {
      setProgressionMaintien(0);
      setSecondesRestantes(3);
    }
  }

  function fermerDialogueSuppression() {
    if (suppressionEnCours) return;
    annulerMaintienSuppression();
    setErreurSuppression(null);
    setDialogueSuppression(false);
  }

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
            <CarteGlow className="skuup-dashboard-panel skuup-account-information" aria-labelledby="account-information-title">
              <div className="skuup-account-card-heading">
                <span className="skuup-account-avatar"><SkkupIcon name="userAvatar" size={42} loading="eager" unoptimized srcOverride={ACCOUNT_ICON_SOURCES.avatar} /></span>
                <div>
                  <p className="skuup-kicker">{anglais ? "Your profile" : "Ton profil"}</p>
                  <h2 id="account-information-title">{profil.pseudo}</h2>
                  <p>{anglais ? "Account information and security" : "Informations et sécurité du compte"}</p>
                </div>
              </div>
              <dl className="skuup-account-facts">
                <div><dt><SkkupIcon name="envelope" size={24} loading="eager" unoptimized srcOverride={ACCOUNT_ICON_SOURCES.email} />{anglais ? "Email address" : "Adresse e-mail"}</dt><dd>{profil.email}</dd></div>
                <div><dt><SkkupIcon name="points" size={24} />{anglais ? "Current points balance" : "Solde actuel de points"}</dt><dd>{nombre(profil.soldePoints)} pts</dd></div>
                <div><dt><SkkupIcon name="calendar" size={24} loading="eager" unoptimized srcOverride={ACCOUNT_ICON_SOURCES.calendar} />{anglais ? "Member since" : "Membre depuis"}</dt><dd>{formaterDate(profil.createdAt)}</dd></div>
                <div><dt><SkkupIcon name="trendingUp" size={24} loading="eager" />{anglais ? "Current streak" : "Série actuelle"}</dt><dd>{nombre(profil.streakActuel)} {anglais ? "days" : "jours"}</dd></div>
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
                  <SkkupIcon name="edit" size={18} loading="eager" unoptimized srcOverride={ACCOUNT_ICON_SOURCES.edit} />{anglais ? "Edit account information" : "Modifier mes informations"}
                </button>
              </div>
              <section className="skuup-account-danger-zone" aria-labelledby="delete-account-title">
                <div>
                  <h3 id="delete-account-title">{anglais ? "Delete your account" : "Supprimer ton compte"}</h3>
                  <p>{anglais ? "This action is permanent and removes your access to Skkup." : "Cette action est définitive et supprime ton accès à Skkup."}</p>
                </div>
                <button
                  className="skuup-button skuup-account-delete-open"
                  type="button"
                  onClick={() => { setErreurSuppression(null); setDialogueSuppression(true); }}
                >
                  {anglais ? "Review deletion" : "Voir les conséquences"}
                </button>
              </section>
            </CarteGlow>

            <CarteGlow className="skuup-dashboard-panel skuup-account-referral" aria-labelledby="referral-code-title">
              <div className="skuup-account-section-heading">
                <SkkupIcon name="userGroup" size={24} />
                <div>
                  <p className="skuup-kicker">{anglais ? "Referral" : "Parrainage"}</p>
                  <h2 id="referral-code-title">{anglais ? "Your personal code" : "Ton code personnel"}</h2>
                </div>
              </div>
              <p className="skuup-viewer-referral-description">
                {anglais
                  ? "When someone signs up for Skkup using the referral link they received by email, both you and that person receive 15 points."
                  : "Quand une personne s’inscrit sur Skkup avec le lien de parrainage reçu par e-mail, tu reçois 15 points et elle reçoit aussi 15 points."}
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
                <SkkupIcon name="extension" size={22} loading="eager" />
                <span>{anglais ? "Manage the Skkup extension" : "Gérer l’extension Skkup"}</span>
                <SkkupIcon name="arrowUpRight" size={18} />
              </Link>
            </CarteGlow>
          </div>

          <CarteGlow className="skuup-dashboard-panel skuup-account-statistics" aria-labelledby="account-statistics-title">
            <header className="skuup-account-statistics-heading">
              <div>
                <p className="skuup-kicker">{anglais ? "Your journey" : "Ton parcours"}</p>
                <h2 id="account-statistics-title">{anglais ? "Since you joined" : "Depuis la création du compte"}</h2>
              </div>
              <span className="skuup-account-statistics-badge"><SkkupIcon name="analytics" size={22} loading="eager" unoptimized srcOverride={ACCOUNT_ICON_SOURCES.activity} /></span>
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
      {dialogueSuppression && (
        <ViewerDialog
          title={anglais ? "Delete your Skkup account" : "Supprimer ton compte Skkup"}
          closeLabel={anglais ? "Close" : "Fermer"}
          onClose={fermerDialogueSuppression}
          className="skuup-account-delete-dialog"
        >
          <div className="skuup-account-delete-content">
            <p className="skuup-account-delete-lead">
              {anglais
                ? "This is permanent. You will lose access to your account, profile, points balance, unused raffle tickets, scratch cards and referral code. Linked platform accounts, extension credentials and active sessions will be revoked."
                : "Cette action est définitive. Tu perdras l’accès à ton compte, ton profil, ton solde de points, tes tickets de tirage non utilisés, tes cartes à gratter et ton code de parrainage. Les plateformes liées, les accès de l’extension et les sessions actives seront révoqués."}
            </p>
            <ul className="skuup-account-delete-effects">
              <li>
                {anglais
                  ? "Point transactions and shop purchases will be detached from your identity, kept for up to 12 months under the retention policy, then deleted. Digital codes are deleted with the purchase."
                  : "Les transactions de points et achats boutique seront dissociés de ton identité, conservés jusqu’à 12 mois selon la politique de conservation, puis supprimés. Les codes numériques seront supprimés avec l’achat."}
              </li>
              <li>
                {anglais
                  ? "Your viewing history will be detached from your account and retained under the policy until 90 days after the last activity signal, then deleted."
                  : "Ton historique de visionnage sera dissocié de ton compte et conservé selon la politique jusqu’à l’échéance de 90 jours après le dernier signal d’activité, puis supprimé."}
              </li>
              <li>
                {anglais
                  ? "Raffle participation and winner records may remain without your account link to preserve draw evidence. For closed fraud reports, only anonymized type, status and details may be retained for up to 12 months."
                  : "Les participations et résultats de tirage pourront être conservés sans lien avec ton compte afin de préserver les preuves du tirage. Pour les signalements de fraude clôturés, seuls le type, le statut et les détails anonymisés peuvent être conservés jusqu’à 12 mois."}
              </li>
              <li>
                {anglais
                  ? "Deletion is refused while an open fraud case, an undrawn raffle ticket, an unclosed prize delivery or an administrative action reference still needs your account. Nothing is deleted when the request is refused."
                  : "La suppression est refusée si un signalement de fraude est ouvert, si un ticket concerne un tirage non réalisé, si une remise de lot reste à clôturer ou si une action d’administration référence encore ton compte. Rien n’est supprimé si la demande est refusée."}
              </li>
            </ul>
            {erreurSuppression && <p className="skuup-account-delete-error" role="alert">{erreurSuppression}</p>}
            <p className="skuup-account-delete-hold-help" id="delete-account-hold-help" aria-live="polite" aria-atomic="true">
              {anglais
                ? suppressionEnCours
                  ? "Deleting your account…"
                  : secondesRestantes < 3
                    ? `Keep holding… ${secondesRestantes} ${secondesRestantes === 1 ? "second" : "seconds"} remaining.`
                    : "Press and hold the button for 3 seconds. Releasing it cancels the action."
                : suppressionEnCours
                  ? "Suppression de ton compte…"
                  : secondesRestantes < 3
                    ? `Maintiens le bouton… encore ${secondesRestantes} ${secondesRestantes > 1 ? "secondes" : "seconde"}.`
                    : "Maintiens le bouton 3 secondes. Relâcher annule la suppression."}
            </p>
            <div
              className="skuup-account-delete-progress"
              role="progressbar"
              aria-label={anglais ? "Account deletion hold progress" : "Progression du maintien avant suppression"}
              aria-valuemin={0}
              aria-valuemax={DUREE_MAINTIEN_SUPPRESSION_MS}
              aria-valuenow={Math.round(progressionMaintien * DUREE_MAINTIEN_SUPPRESSION_MS)}
              aria-valuetext={anglais ? `${secondesRestantes} seconds remaining` : `${secondesRestantes} secondes restantes`}
            >
              <span style={{ inlineSize: `${progressionMaintien * 100}%` }} />
            </div>
            <div className="skuup-account-delete-actions">
              <button
                className="skuup-button skuup-button-outline"
                type="button"
                disabled={suppressionEnCours}
                onClick={fermerDialogueSuppression}
              >
                {anglais ? "Cancel" : "Annuler"}
              </button>
              <button
                className="skuup-button skuup-account-delete-hold"
                type="button"
                aria-label={anglais ? "Press and hold to permanently delete your account" : "Maintenir pour supprimer définitivement ton compte"}
                aria-describedby="delete-account-hold-help"
                disabled={suppressionEnCours}
                onPointerDown={(event) => { if (event.button === 0) commencerMaintienSuppression("pointer"); }}
                onPointerUp={() => terminerMaintienSuppression("pointer")}
                onPointerLeave={() => { if (sourceMaintien.current === "pointer") annulerMaintienSuppression(); }}
                onPointerCancel={annulerMaintienSuppression}
                onKeyDown={(event) => {
                  if ((event.key === " " || event.key === "Enter") && !event.repeat) {
                    event.preventDefault();
                    commencerMaintienSuppression("keyboard");
                  }
                }}
                onKeyUp={(event) => {
                  if (event.key === " " || event.key === "Enter") {
                    event.preventDefault();
                    terminerMaintienSuppression("keyboard");
                  }
                }}
                onBlur={annulerMaintienSuppression}
                onClick={(event) => event.preventDefault()}
              >
                <span aria-hidden="true">{suppressionEnCours ? "…" : "!"}</span>
                {anglais ? "Hold 3 seconds to delete" : "Maintenir 3 secondes pour supprimer"}
              </button>
            </div>
          </div>
        </ViewerDialog>
      )}
    </div>
  );
}
