"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import {
  recupererResumeDashboardAdmin,
  type AdminDashboardSummary,
} from "@/lib/admin";
import { Shell } from "@/components/admin/AdminSectionPage";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { EtatChargementDashboard } from "@/components/dashboard/EtatChargementDashboard";
import { priorities } from "../../priorities";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { connecterTempsReel, EVENEMENT_RESULTAT_TIRAGE, EVENEMENT_TIRAGE_STATUT, EVENEMENT_UTILISATEURS_INSCRITS } from "@/lib/temps-reel";
import "./page.css";

const copy = {
  fr: {
    title: "Administration Skkup",
    loading: "Chargement du cockpit…",
    unavailable: "Le cockpit est indisponible",
    retry: "Réessayer",
    serviceMetrics: "Indicateurs du service",
    operations: "Opérations",
    rafflesTitle: "Tirages à piloter",
    raffleLabel: "Tirage",
    allRaffles: "Voir tous les tirages",
    raffleEnd: "Fin des participations",
    entries: "Participations",
    status: "Statut",
    action: "Action",
    tickets: "tickets",
    inProgress: "En cours",
    scheduled: "Planifié",
    waiting: "En attente",
    published: "Publiée",
    inactive: "Désactivée",
    manage: "Gérer",
    noRaffles: "Aucun tirage renvoyé par le contrat.",
    noRafflesDescription: "Les tirages ouverts et programmés apparaîtront ici.",
    manageRaffles: "Gérer les tirages",
    inventory: "Inventaire",
    lotsTitle: "Lots",
    addLot: "Ajouter un lot",
    allLots: "Voir tous les lots",
    lot: "Lot",
    stock: "Stock",
    available: "Disponible",
    outOfStock: "Rupture",
    edit: "Modifier",
    noLots: "Aucun lot renvoyé par le contrat.",
    noLotsDescription:
      "Les lots disponibles et leurs stocks seront visibles ici.",
    openInventory: "Ouvrir l’inventaire",
    announcementsTitle: "Annonces",
    newAnnouncement: "Nouvelle annonce",
    seeAll: "Voir tout",
    resource: "Annonce",
    active: "Active",
    createAnnouncement: "Créer une annonce",
    security: "Sécurité",
    reports: "Signalements",
    seeReports: "Voir les signalements",
    noReports: "Aucun signalement renvoyé par le contrat.",
    noReportsDescription:
      "Les alertes nécessitant une action apparaîtront ici.",
    noAnnouncements: "Aucune annonce active renvoyée par le contrat.",
    noAnnouncementsDescription:
      "Les messages visibles par les viewers seront regroupés ici.",
    openModeration: "Ouvrir la modération",
    openToProcess: "Ouverts à traiter",
    process: "Traiter",
    unavailableImage: "Image indisponible",
    lotIllustration: (name: string) => `Illustration du lot ${name}`,
    unavailableImageFor: (name: string) => `Image indisponible pour ${name}`,
    priorities: {
      openRaffles: "Tirages ouverts",
      availableLots: "Lots disponibles",
      activeAnnouncements: "Annonces publiées",
      openFraudFlags: "Signalements à traiter",
      totalRaffles: "tirages programmés",
      totalLots: "lots enregistrés",
      totalAnnouncements: "annonces créées",
      totalFraudFlags: "signalements reçus",
    },
  },
  en: {
    title: "Skkup administration",
    loading: "Loading administration cockpit…",
    unavailable: "The administration cockpit is unavailable",
    retry: "Try again",
    serviceMetrics: "Service metrics",
    operations: "Operations",
    rafflesTitle: "Draws to manage",
    raffleLabel: "Draw",
    allRaffles: "View all draws",
    raffleEnd: "Entry deadline",
    entries: "Entries",
    status: "Status",
    action: "Action",
    tickets: "tickets",
    inProgress: "In progress",
    scheduled: "Scheduled",
    waiting: "Pending",
    published: "Published",
    inactive: "Disabled",
    manage: "Manage",
    noRaffles: "No draws were returned by the contract.",
    noRafflesDescription: "Open and scheduled draws will appear here.",
    manageRaffles: "Manage draws",
    inventory: "Inventory",
    lotsTitle: "Prizes",
    addLot: "Add a prize",
    allLots: "View all prizes",
    lot: "Prize",
    stock: "Stock",
    available: "Available",
    outOfStock: "Out of stock",
    edit: "Edit",
    noLots: "No prizes were returned by the contract.",
    noLotsDescription: "Available prizes and their stock will appear here.",
    openInventory: "Open inventory",
    announcementsTitle: "Announcements",
    newAnnouncement: "New announcement",
    seeAll: "View all",
    resource: "Announcement",
    active: "Active",
    createAnnouncement: "Create announcement",
    security: "Security",
    reports: "Reports",
    seeReports: "View reports",
    noReports: "No reports were returned by the contract.",
    noReportsDescription: "Alerts requiring action will appear here.",
    noAnnouncements: "No active announcements were returned by the contract.",
    noAnnouncementsDescription:
      "Messages visible to viewers will be grouped here.",
    openModeration: "Open moderation",
    openToProcess: "Open for review",
    process: "Review",
    unavailableImage: "Image unavailable",
    lotIllustration: (name: string) => `Illustration of prize ${name}`,
    unavailableImageFor: (name: string) => `Image unavailable for ${name}`,
    priorities: {
      openRaffles: "Open draws",
      availableLots: "Available prizes",
      activeAnnouncements: "Published announcements",
      openFraudFlags: "Reports to review",
      totalRaffles: "scheduled draws",
      totalLots: "registered prizes",
      totalAnnouncements: "created announcements",
      totalFraudFlags: "received reports",
    },
  },
} as const;

function statutTirageDashboard(statut: string, langue: "fr" | "en") {
  const normalized = statut.trim().toLocaleUpperCase("fr-FR");
  if (["OUVERT", "OUVERTE", "EN_COURS", "OPEN", "ACTIVE"].includes(normalized)) {
    return copy[langue].inProgress;
  }
  if (["PROGRAMME", "PROGRAMMEE", "PLANIFIE", "PLANIFIEE", "SCHEDULED"].includes(normalized)) {
    return copy[langue].scheduled;
  }
  return statut;
}

function Cockpit() {
  const { langue } = useLanguage();
  const t = copy[langue];
  const reduceMotion = useReducedMotion();
  const [resume, setResume] = useState<AdminDashboardSummary | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const actualisationEnCours = useRef<Promise<boolean> | null>(null);
  const charger = useCallback((): Promise<boolean> => {
    if (actualisationEnCours.current) return actualisationEnCours.current;
    const actualisation = (async () => {
      setChargement(true);
      setErreur(null);
      try {
        const data = await recupererResumeDashboardAdmin();
        setResume({
          ...data,
          raffles: data.raffles ?? [],
          lots: data.lots ?? [],
          announcements: data.announcements ?? [],
          fraudFlags: data.fraudFlags ?? [],
        });
        return true;
      } catch (exception) {
        const message = exception instanceof ErreurApi
          ? exception.message
          : langue === "en"
            ? "Unable to load the administration dashboard."
            : "Impossible de charger le cockpit administrateur.";
        setErreur(message);
        publierNotificationDashboard(t.title, message, "error");
        return false;
      } finally {
        setChargement(false);
        actualisationEnCours.current = null;
      }
    })();
    actualisationEnCours.current = actualisation;
    return actualisation;
  }, [langue, t.title]);
  useEffect(() => {
    const timer = window.setTimeout(() => void charger(), 0);
    return () => window.clearTimeout(timer);
  }, [charger]);
  useEffect(() => {
    const socket = connecterTempsReel();
    const actualiser = () => void charger();
    const surConnexion = () => { void charger(); };
    socket.on("connect", surConnexion);
    socket.on(EVENEMENT_UTILISATEURS_INSCRITS, actualiser);
    socket.on(EVENEMENT_TIRAGE_STATUT, actualiser);
    socket.on(EVENEMENT_RESULTAT_TIRAGE, actualiser);
    return () => {
      socket.off("connect", surConnexion);
      socket.off(EVENEMENT_UTILISATEURS_INSCRITS, actualiser);
      socket.off(EVENEMENT_TIRAGE_STATUT, actualiser);
      socket.off(EVENEMENT_RESULTAT_TIRAGE, actualiser);
      socket.disconnect();
    };
  }, [charger]);
  useEffect(() => {
    const actualiser = () => { if (document.visibilityState === "visible") void charger(); };
    const timer = window.setInterval(actualiser, 30_000);
    document.addEventListener("visibilitychange", actualiser);
    window.addEventListener("focus", actualiser);
    window.addEventListener("online", actualiser);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", actualiser); window.removeEventListener("focus", actualiser); window.removeEventListener("online", actualiser); };
  }, [charger]);
  return (
    <Shell section="overview" title={t.title} showSectionHeader={false}>
      <motion.div
        id="overview"
        className="skuup-admin-main-cockpit skuup-admin-dashboard-home"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
      >
        <div className="skuup-dashboard-overview-surface skuup-admin-overview-surface">
        {chargement && <EtatChargementDashboard titre={t.loading} description={langue === "en" ? "Preparing service indicators and operations." : "Préparation des indicateurs et des opérations."} />}
        {erreur && (
          <section className="skuup-premium-panel skuup-admin-alert-error">
            <p role="alert">{erreur}</p>
            <button
              className="skuup-button skuup-button-primary mt-4"
              type="button"
              onClick={() => void charger()}
            >
              {t.retry}
            </button>
          </section>
        )}
        {resume && (
            <section
              className="skuup-dashboard-overview-kpis"
              aria-label={t.serviceMetrics}
            >
              <div className="skuup-admin-kpi-grid">
                {priorities.map((priority) => {
                const value = resume.counts[priority.key];
                const label = t.priorities[priority.key];
                return (
                  <Link
                    className={`skuup-admin-kpi skuup-admin-kpi-${priority.tone}`}
                    href={priority.href}
                    key={priority.href}
                  >
                    <span className="skuup-admin-kpi-label">
                      <span className="skuup-admin-kpi-icon" aria-hidden="true">
                        {priority.icon === "draws" ? (
                          <img
                            src="/assets/dashboard/icons/raffle-ticket.png?v=5d2f9ea9"
                            alt=""
                            width={52}
                            height={52}
                            loading="eager"
                          />
                        ) : (
                          <SkkupIcon
                            name={priority.icon}
                            size={52}
                            sizes="(max-width: 767px) 48px, 52px"
                            loading="eager"
                          />
                        )}
                      </span>
                      <span className="skuup-admin-kpi-copy">
                        <span className="skuup-admin-kpi-title">{label}</span>
                        <strong>{value}</strong>
                      </span>
                    </span>
                  </Link>
                );
                })}
              </div>
            </section>
          )}
        </div>
        {resume && (
          <>
            <div className="skuup-admin-dashboard-grid">
              <section
                className="skuup-dashboard-panel skuup-admin-data-panel"
                aria-labelledby="operations-title"
              >
                <div className="skuup-admin-panel-heading">
                  <div>
                    <SkkupIcon name="draws" size={34} loading="eager" />
                    <h2 id="operations-title">
                      {t.rafflesTitle}
                    </h2>
                  </div>
                  <Link
                    className="skuup-admin-panel-link"
                    href="/admin/raffles"
                  >
                    {t.allRaffles}
                  </Link>
                </div>
                <div className="skuup-admin-home-list" role="group" aria-label={t.rafflesTitle} tabIndex={0}>
                  {resume.raffles.length ? (
                    resume.raffles.slice(0, 3).map((raffle) => (
                      <Link
                        className="skuup-admin-home-list-row"
                        href={`/admin/raffles?raffle=${raffle.id}`}
                        key={raffle.id}
                      >
                        <SkkupIcon name="draws" size={34} loading="eager" />
                        <span>
                          <strong>{raffle.titre}</strong>
                          <small>{statutTirageDashboard(raffle.statut, langue)}</small>
                        </span>
                      </Link>
                    ))
                  ) : (
                    <div className="skuup-admin-empty-state" role="status">
                      <div>
                        <strong>{t.noRaffles}</strong>
                        <p>{t.noRafflesDescription}</p>
                      </div>
                      <Link
                        className="skuup-button skuup-button-outline"
                        href="/admin/raffles"
                      >
                        {t.manageRaffles}
                      </Link>
                    </div>
                  )}
                </div>
              </section>
            <section
              className="skuup-dashboard-panel skuup-admin-data-panel"
              aria-labelledby="moderation-title"
            >
              <div className="skuup-admin-panel-heading">
                <div>
                  <SkkupIcon name="flag" size={34} loading="eager" />
                  <h2 id="moderation-title">{t.reports}</h2>
                </div>
                <Link
                  className="skuup-admin-panel-link"
                  href="/admin/moderation"
                >
                  {t.seeReports}
                </Link>
              </div>
                <div className="skuup-admin-home-list" role="group" aria-label={t.reports} tabIndex={0}>
                {resume.fraudFlags.length ? (
                  resume.fraudFlags.slice(0, 3).map((flag) => (
                    <Link
                      className="skuup-admin-home-list-row"
                      href={`/admin/moderation?flag=${flag.id}`}
                      key={flag.id}
                    >
                      <SkkupIcon name="flag" size={34} loading="eager" />
                      <span>
                        <strong>{langue === "en" ? "Report" : "Signalement"} #{flag.id}</strong>
                        <small>{t.waiting}</small>
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="skuup-admin-empty-state" role="status">
                    <div>
                      <strong>{t.noReports}</strong>
                      <p>{t.noReportsDescription}</p>
                    </div>
                    <Link
                      className="skuup-button skuup-button-outline"
                      href="/admin/moderation"
                    >
                      {t.openModeration}
                    </Link>
                  </div>
                )}
              </div>
            </section>
            </div>
            <div className="skuup-admin-bottom-grid">
              <section
                className="skuup-dashboard-panel skuup-admin-data-panel"
                aria-labelledby="lots-title"
              >
                <div className="skuup-admin-panel-heading">
                  <div>
                    <SkkupIcon name="cube" size={34} loading="eager" />
                    <h2 id="lots-title">
                      {t.lotsTitle}
                    </h2>
                  </div>
                  <span className="skuup-admin-panel-actions">
                    <Link
                      className="skuup-button skuup-button-primary"
                      href="/admin/lots"
                    >
                      {t.addLot}
                    </Link>
                    <Link className="skuup-admin-panel-link" href="/admin/lots">
                      {t.allLots}
                    </Link>
                  </span>
                </div>
                <div className="skuup-admin-home-list" role="group" aria-label={t.lotsTitle} tabIndex={0}>
                  {resume.lots.length ? (
                    resume.lots.slice(0, 3).map((lot) => (
                      <Link
                        className="skuup-admin-home-list-row"
                        href={`/admin/lots?lot=${lot.id}`}
                        key={lot.id}
                      >
                        <SkkupIcon name="cube" size={34} loading="eager" />
                        <span>
                          <strong>{lot.nom}</strong>
                          <small>{lot.quantite > 0 ? t.available : t.outOfStock}</small>
                        </span>
                      </Link>
                    ))
                  ) : (
                    <div className="skuup-admin-empty-state" role="status">
                      <div>
                        <strong>{t.noLots}</strong>
                        <p>{t.noLotsDescription}</p>
                      </div>
                      <Link
                        className="skuup-button skuup-button-outline"
                        href="/admin/lots"
                      >
                        {t.openInventory}
                      </Link>
                    </div>
                  )}
                </div>
              </section>
              <section
                className="skuup-dashboard-panel skuup-admin-data-panel"
                aria-labelledby="announcements-title"
              >
                <div className="skuup-admin-panel-heading">
                  <div>
                    <SkkupIcon name="megaphone" size={34} loading="eager" />
                    <h2 id="announcements-title">{t.announcementsTitle}</h2>
                  </div>
                  <span className="skuup-admin-panel-actions">
                    <Link
                      className="skuup-button skuup-button-primary"
                      href="/admin/announcements"
                    >
                      {t.newAnnouncement}
                    </Link>
                    <Link
                      className="skuup-admin-panel-link"
                      href="/admin/announcements"
                    >
                      {t.seeAll}
                    </Link>
                  </span>
                </div>
                <div className="skuup-admin-home-list" role="group" aria-label={t.announcementsTitle} tabIndex={0}>
                  {resume.announcements.length ? (
                    resume.announcements.slice(0, 3).map((announcement) => (
                      <Link
                        className="skuup-admin-home-list-row"
                        href={`/admin/announcements?announcement=${announcement.id}`}
                        key={announcement.id}
                      >
                        <SkkupIcon name="megaphone" size={34} loading="eager" />
                        <span>
                          <strong>{announcement.titre}</strong>
                          <small>{announcement.actif ? t.published : t.inactive}</small>
                        </span>
                      </Link>
                    ))
                  ) : (
                    <div className="skuup-admin-empty-state" role="status">
                      <div>
                        <strong>{t.noAnnouncements}</strong>
                        <p>{t.noAnnouncementsDescription}</p>
                      </div>
                      <Link
                        className="skuup-button skuup-button-outline"
                        href="/admin/announcements"
                      >
                        {t.createAnnouncement}
                      </Link>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </motion.div>
    </Shell>
  );
}
export default function PageAdministration() {
  return <Cockpit />;
}
