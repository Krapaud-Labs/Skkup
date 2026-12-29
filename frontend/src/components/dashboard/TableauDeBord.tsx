"use client";

/* Reward media URLs come from backend contracts and may be remote. */
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { publierNotificationDashboard, publierStatutTirageDashboard } from "@/lib/dashboard-notifications";
import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { BandeauStats } from "@/components/ui/BandeauStats";
import { ScratchCardModal } from "@/components/dashboard/ScratchCardModal";
import { ViewerDialog } from "@/components/dashboard/ViewerDialog";
import { EtatChargementDashboard } from "@/components/dashboard/EtatChargementDashboard";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { ErreurApi } from "@/lib/api";
import { RequeteAuthentifieeAnnulee } from "@/lib/auth";
import {
  libellesStatutTirage,
  libellesTypeTransaction,
  enregistrerVisiteQuotidienne,
  recupererCartesAGratter,
  preparerCarteAGratter,
  gratterCarte,
  recupererProfil,
  recupererResumeDashboard,
  recupererTiragesPublics,
  recupererTicketsTirage,
  inscrireTirage,
  affecterTicketTirage,
  type Profil,
  type ResumeDashboard,
  type TypeTransactionPoints,
  type TicketsTirage,
  type CarteAGratter,
  type TiragePublic,
} from "@/lib/dashboard";
import { dispositionIllustrationCarteParPalier, illustrationCarteParPalier, libelleGainCarte } from "@/lib/scratch-card-reward";
import { formaterDateRelativeActivite } from "@/lib/dashboard-date";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import {
  connecterTempsReel,
  EVENEMENT_POINTS_MIS_A_JOUR,
  EVENEMENT_STREAK_MIS_A_JOUR,
  EVENEMENT_TIRAGE_STATUT,
  EVENEMENT_RESULTAT_TIRAGE,
  EVENEMENT_CARTE_DEBLOQUEE,
  type EvenementPointsMisAJour,
  type EvenementStreakMisAJour,
} from "@/lib/temps-reel";

const TAILLE_PAGE = 10;
const FENETRE_ACTIVITE_RECENTE_MS = 7 * 24 * 60 * 60 * 1000;
const DELAI_MAX_TIMEOUT_MS = 2_147_483_647;
const VISUEL_TICKET_CLASSIQUE = "/assets/dashboard/rewards/scratch-ticket-classic.png";
const VISUEL_TICKET_PREMIUM = "/assets/dashboard/rewards/scratch-ticket-premium.png";
const VISUEL_TICKET_KPI = "/assets/dashboard/icons/raffle-ticket.png?v=5d2f9ea9";
type ErreursSections = { historique?: string; tickets?: string; cartes?: string };
type ActiviteRecente = ResumeDashboard["transactionsRecentes"][number];

function resumeCartesDebloquees(
  cartes: Array<Pick<CarteAGratter, "id" | "streakPalier">>,
  anglais: boolean,
): string | null {
  const classiques = cartes.filter((carte) => carte.streakPalier < 14).length;
  const premium = cartes.length - classiques;
  const groupes = [
    classiques > 0
      ? anglais
        ? `${classiques} classic scratch card${classiques === 1 ? "" : "s"}`
        : `${classiques} carte${classiques === 1 ? "" : "s"} à gratter classique${classiques === 1 ? "" : "s"}`
      : null,
    premium > 0
      ? anglais
        ? `${premium} premium scratch card${premium === 1 ? "" : "s"}`
        : `${premium} carte${premium === 1 ? "" : "s"} à gratter premium${premium === 1 ? "" : "s"}`
      : null,
  ].filter((groupe): groupe is string => groupe !== null);

  if (groupes.length === 0) return null;

  return groupes.join(anglais ? " and " : " et ");
}

function dateDansFuseau(date: Date, timeZone: string): string {
  const morceaux = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const valeur = (type: Intl.DateTimeFormatPartTypes) => morceaux.find((morceau) => morceau.type === type)?.value ?? "";
  return `${valeur("year")}-${valeur("month")}-${valeur("day")}`;
}

function fuseauHorairePourProfil(timeZoneCompte: string | null): string {
  for (const candidat of [timeZoneCompte, Intl.DateTimeFormat().resolvedOptions().timeZone, "Europe/Paris"]) {
    if (!candidat) continue;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: candidat });
      return candidat;
    } catch {
      // Essaie ensuite le fuseau navigateur puis le repli produit.
    }
  }
  return "Europe/Paris";
}

function visuelTicketParPalier(palier: number): string {
  return palier >= 14 ? VISUEL_TICKET_PREMIUM : VISUEL_TICKET_CLASSIQUE;
}

function prochainTirageOuvert(tirages: TiragePublic[]): TiragePublic | null {
  return tirages
    .filter((tirage) => tirage.statut === "OUVERT")
    .sort((a, b) => {
      const dateA = Date.parse(a.dateTirage);
      const dateB = Date.parse(b.dateTirage);
      if (!Number.isFinite(dateA)) return Number.isFinite(dateB) ? 1 : 0;
      if (!Number.isFinite(dateB)) return -1;
      return dateA - dateB;
    })[0] ?? null;
}

function formaterDateTirage(date: string, langue: "fr" | "en"): string {
  const dateTirage = new Date(date);
  if (Number.isNaN(dateTirage.getTime())) return langue === "en" ? "Date unavailable" : "Date indisponible";
  return new Intl.DateTimeFormat(langue === "en" ? "en-US" : "fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(dateTirage);
}

const dashboardCopy = {
  fr: {
    loading: "Chargement du tableau de bord", kicker: "Espace viewer", title: "Ton espace de progression",
    scratchIntro: "Gratte une carte et tente de remporter des récompenses !", raffleIntro: "Participe aux tirages et tente de remporter des récompenses exclusives.",
    points: "Points disponibles", balance: "Solde de points", streak: "Série actuelle", tier: (value: number) => `Palier : ${value} jours`, tickets: "Tickets de tirage",
    raffle: "Prochain tirage", drawsAndTickets: "Tirage et tickets", noRaffle: "Aucun tirage ouvert.", loadingRaffle: "Chargement du tirage…", raffleLots: "Lots du tirage", prizeIllustration: (name: string) => `Illustration du lot ${name}`, availableSingular: "disponible", availablePlural: "disponibles", currentParticipation: (count: number) => count === 0 ? "Pas encore inscrit" : `${count} ticket${count > 1 ? "s" : ""} pour ce tirage`, drawLotCount: (count: number) => `${count} lot${count > 1 ? "s" : ""}`, allLots: (count: number) => `Voir les ${count} lots`, register: "S’inscrire", registering: "Inscription...", registrationConfirmed: "Inscription confirmée.", alreadyRegistered: "Tu es déjà inscrit à ce tirage.", registrationError: "L’inscription au tirage est temporairement indisponible.", currentRaffleError: "Le tirage en cours est temporairement indisponible.",
    extension: "Extension à associer", manageExtension: "Gérer l’extension", extensionDescription: "L’état de connexion n’est pas disponible depuis le site. Associe ton navigateur pour commencer.", extensionBenefits: ["Détection des streams après association", "Comptabilisation du temps de visionnage validé", "Gain de points selon les règles du service"], viewingSummary: "Résumé du visionnage", notAvailable: "Non disponible", validatedTime: "Temps validé", sessions: "Sessions", lastVisit: "Dernière visite", dailyVisit: "La visite quotidienne est validée automatiquement à la connexion.", liveNote: "Statut live et spectateurs non fournis par le contrat streams.",
    rewards: "Récompenses", scratch: "Cartes à gratter", allCards: "Voir toutes les cartes", loadingCards: "Chargement des cartes…", noCards: "Aucune carte dans ton inventaire.", noCardsDescription: "Les cartes personnelles confirmées apparaîtront ici.", rewardsLink: "Consulter les récompenses", availableCards: (count: number) => `${count} carte${count > 1 ? "s" : ""} dans ton inventaire`, usedCards: (count: number) => `${count} déjà utilisée${count > 1 ? "s" : ""}`, cardsError: "L’inventaire des cartes est temporairement indisponible.", retry: "Réessayer", ticket: "Ticket de tirage", used: "Déjà utilisée", scratchAction: "Gratter la carte", opening: "Ouverture…",
    activity: "Activité récente", activityIntro: "Tes dernières visites et points gagnés.", allActivity: "Voir l’activité", activityDialogTitle: "Historique de l’activité", closeActivity: "Fermer l’historique de l’activité", loadingHistory: "Chargement de l’activité…", noTransactions: "Aucune activité pour l’instant.", noTransactionsDescription: "Les activités apparaîtront ici dès que ton compte aura des événements à afficher.", noPointsActivity: "0", noPointsActivityLabel: "0 point, aucun point crédité", sessionDetails: (platform: string, duration: string) => `${platform} · ${duration} validées`, pairExtension: "Associer l’extension", participations: "Tes participations", participationsIntro: "Retrouve ici tes participations aux tirages.", participationEmptyDescription: "Participe à un tirage pour la retrouver ici.", loadingTickets: "Chargement des tickets…", noTickets: "Aucune participation pour le moment.", noTicketsDescription: "Les tickets gagnés pendant tes parcours seront regroupés ici.", chromeExtension: "Skkup pour Chrome", drawDate: "Tirage le", won: "Gagné", transactionLabels: libellesTypeTransaction, drawStatusLabels: libellesStatutTirage, previous: "Précédent", next: "Suivant", page: (current: number, total: number) => `Page ${current} / ${total}`,
  },
  en: {
    loading: "Loading dashboard", kicker: "Viewer space", title: "Your progress space",
    scratchIntro: "Scratch a card to reveal your reward.", raffleIntro: "Join draws for a chance to win exclusive rewards.",
    points: "Available points", balance: "Points balance", streak: "Current streak", tier: (value: number) => `Tier: ${value} days`, tickets: "Draw tickets",
    raffle: "Next draw", drawsAndTickets: "Draw and tickets", noRaffle: "No draw currently open.", loadingRaffle: "Loading draw…", raffleLots: "Draw prizes", prizeIllustration: (name: string) => `Illustration of prize ${name}`, availableSingular: "available", availablePlural: "available", currentParticipation: (count: number) => count === 0 ? "Not entered yet" : `${count} ticket${count === 1 ? "" : "s"} in this draw`, drawLotCount: (count: number) => `${count} prize${count === 1 ? "" : "s"}`, allLots: (count: number) => `See all ${count} prizes`, register: "Enter draw", registering: "Registering...", registrationConfirmed: "Entry confirmed.", alreadyRegistered: "You are already entered in this draw.", registrationError: "Draw registration is temporarily unavailable.", currentRaffleError: "The current draw is temporarily unavailable.",
    extension: "Extension to pair", manageExtension: "Manage extension", extensionDescription: "The connection state is not available from the website. Pair your browser to get started.", extensionBenefits: ["Stream detection after pairing", "Validated viewing time tracking", "Points earned according to the service rules"], viewingSummary: "Viewing summary", notAvailable: "Not available", validatedTime: "Validated time", sessions: "Sessions", lastVisit: "Last visit", dailyVisit: "Daily visit is confirmed automatically when you sign in.", liveNote: "Live status and viewer counts are not provided by the streams contract.",
    rewards: "Rewards", scratch: "Scratch cards", allCards: "View all cards", loadingCards: "Loading scratch cards…", noCards: "No cards in your inventory.", noCardsDescription: "Confirmed personal cards will appear here.", rewardsLink: "View rewards", availableCards: (count: number) => `${count} card${count === 1 ? "" : "s"} in your inventory`, usedCards: (count: number) => `${count} already used`, cardsError: "Your card inventory is temporarily unavailable.", retry: "Retry", ticket: "Draw ticket", used: "Already used", scratchAction: "Scratch card", opening: "Opening…",
    activity: "Recent activity", activityIntro: "Your latest visits and points earned.", allActivity: "View activity", activityDialogTitle: "Activity history", closeActivity: "Close activity history", loadingHistory: "Loading activity…", noTransactions: "No activity yet.", noTransactionsDescription: "Activity will appear here once your account has events to show.", noPointsActivity: "0", noPointsActivityLabel: "0 points, no points credited", sessionDetails: (platform: string, duration: string) => `${platform} · ${duration} validated`, pairExtension: "Pair the extension", participations: "Your entries", participationsIntro: "Find your draw entries here.", participationEmptyDescription: "Join a draw to find it here.", loadingTickets: "Loading tickets…", noTickets: "No entries yet.", noTicketsDescription: "Tickets earned during your activity will be listed here.", chromeExtension: "Skkup pour Chrome", drawDate: "Draw date", won: "Won", transactionLabels: { VISITE_QUOTIDIENNE: "Daily visit", WATCH_TIME: "Viewing time", CARTE_A_GRATTER: "Scratch card", AJUSTEMENT_ADMIN: "Admin adjustment", SHOP_PURCHASE: "Shop purchase", REFERRAL_BONUS: "Referral bonus" }, drawStatusLabels: { OUVERT: "Open", CLOTURE: "Closed", EN_ATTENTE_BEACON: "Waiting for beacon", RONDE_MANQUEE: "Scheduled round missed", TIRE: "Result published" }, previous: "Previous", next: "Next", page: (current: number, total: number) => `Page ${current} / ${total}`,
  },
} as const;

/**
 * Tableau de bord viewer : solde de points, historique, série de
 * visites, cartes à gratter et tickets de tirage.
 *
 * Chargement initial en REST, puis mises à jour en direct via la
 * Gateway temps réel pour le solde, la série et les nouvelles cartes.
 * Le WebSocket est un confort : sa connexion échoue silencieusement, le
 * dashboard reste utilisable avec les données déjà chargées.
 */
export function TableauDeBord() {
  const router = useRouter();
  const { langue } = useLanguage();
  const langueCourante = useRef(langue);
  useEffect(() => { langueCourante.current = langue; }, [langue]);
  const t = dashboardCopy[langue];
  const reduceMotion = useReducedMotion();

  const [profil, setProfil] = useState<Profil | null>(null);
  const [activitesRecentes, setActivitesRecentes] = useState<ActiviteRecente[] | null>(null);
  const [maintenantMs, setMaintenantMs] = useState(() => Date.now());
  const [tickets, setTickets] = useState<TicketsTirage | null>(null);
  const [tiragesPublics, setTiragesPublics] = useState<TiragePublic[] | null>(null);
  const [erreurTiragesPublics, setErreurTiragesPublics] = useState(false);
  const [inscriptionsTirage, setInscriptionsTirage] = useState<Record<string, "pending" | "confirmed" | "already" | "error">>({});
  const [inscriptionTirageEnCours, setInscriptionTirageEnCours] = useState<string | null>(null);
  const [affectationTicketEnCours, setAffectationTicketEnCours] = useState<string | null>(null);
  const [cartes, setCartes] = useState<CarteAGratter[] | null>(null);
  const [carteAGratter, setCarteAGratter] = useState<CarteAGratter | null>(null);
  const [erreursSections, setErreursSections] = useState<ErreursSections>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const actualisationEnCours = useRef<Promise<boolean> | null>(null);
  const [cleRechargement, setCleRechargement] = useState(0);
  const [actionEnCours, setActionEnCours] = useState<string | null>(null);
  const visiteAutomatiqueLancee = useRef(false);
  const sessionChargee = profil !== null;
  const activitesRecentesAffichees = activitesRecentes?.filter((activite) => {
    const creeeAt = Date.parse(activite.createdAt);
    return Number.isFinite(creeeAt)
      && creeeAt <= maintenantMs
      && creeeAt >= maintenantMs - FENETRE_ACTIVITE_RECENTE_MS;
  }) ?? [];

  useEffect(() => {
    if (!activitesRecentes?.length) return;

    const prochainsChangements = activitesRecentes
      .map((activite) => Date.parse(activite.createdAt))
      .filter(Number.isFinite)
      .map((creeeAt) => creeeAt > maintenantMs
        ? creeeAt
        : creeeAt + FENETRE_ACTIVITE_RECENTE_MS)
      .filter((instant) => instant >= maintenantMs);
    const prochaineTransition = Math.min(...prochainsChangements);
    if (!Number.isFinite(prochaineTransition)) return;

    const delai = Math.min(
      DELAI_MAX_TIMEOUT_MS,
      Math.max(1, prochaineTransition - Date.now() + 1),
    );
    const temporisateur = window.setTimeout(
      () => setMaintenantMs((courant) => Math.max(Date.now(), courant + 1)),
      delai,
    );
    return () => window.clearTimeout(temporisateur);
  }, [activitesRecentes, maintenantMs]);

  const enregistrerVisite = useCallback(async () => {
    if (actionEnCours) return;
    setActionEnCours("checkin");
    try {
      const resultat = await enregistrerVisiteQuotidienne();
      try {
        const cartesActualisees = await recupererCartesAGratter();
        setCartes(cartesActualisees);
        setErreursSections((actuel) => ({ ...actuel, cartes: undefined }));
      } catch (exception) {
        if (exception instanceof RequeteAuthentifieeAnnulee) return;
        const message = langueCourante.current === "en"
          ? "Your card inventory is temporarily unavailable."
          : "L’inventaire des cartes est temporairement indisponible.";
        setErreursSections((actuel) => ({ ...actuel, cartes: message }));
        publierNotificationDashboard(
          langueCourante.current === "en" ? "Card inventory" : "Inventaire des cartes",
          message,
          "error",
        );
      }
      const profilActualise = await recupererProfil();
      setProfil({ ...profilActualise, soldePoints: resultat.soldePoints, streakActuel: resultat.streakActuel, streakMax: resultat.streakMax });
      const resumeActualise = await recupererResumeDashboard();
      setActivitesRecentes(resumeActualise.transactionsRecentes);
      const resumeCartes = resumeCartesDebloquees(resultat.cartesDebloquees, langueCourante.current === "en");
      publierNotificationDashboard(
        langueCourante.current === "en" ? "Visit confirmed" : "Visite confirmée",
        resumeCartes === null
          ? langueCourante.current === "en"
            ? "Daily visit confirmed. No card was returned. Refresh your card inventory."
            : "Visite confirmée. Aucune carte n’a été retournée. Actualise l’inventaire des cartes."
          : langueCourante.current === "en"
            ? `Daily visit confirmed: ${resumeCartes}.`
            : `Visite confirmée : ${resumeCartes}.`,
      );
    } catch (exception) {
      if (exception instanceof RequeteAuthentifieeAnnulee) return;
      publierNotificationDashboard(langueCourante.current === "en" ? "Daily visit" : "Visite quotidienne", exception instanceof ErreurApi && exception.statut === 409 ? langueCourante.current === "en" ? "Today's visit is already confirmed." : "La visite du jour est déjà confirmée." : langueCourante.current === "en" ? "The daily visit is temporarily unavailable." : "La visite quotidienne est temporairement indisponible.", exception instanceof ErreurApi && exception.statut === 409 ? "success" : "error");
    } finally {
      setActionEnCours(null);
    }
  }, [actionEnCours]);

  const actualiserTiragesPublics = useCallback(async () => {
    setTiragesPublics(null);
    setErreurTiragesPublics(false);
    try {
      setTiragesPublics(await recupererTiragesPublics());
      setErreurTiragesPublics(false);
    } catch {
      setErreurTiragesPublics(true);
    }
  }, []);

  const participerAuTirage = useCallback(async (tirage: TiragePublic) => {
    if (inscriptionTirageEnCours) return;
    setInscriptionTirageEnCours(tirage.id);
    setInscriptionsTirage((actuelles) => ({ ...actuelles, [tirage.id]: "pending" }));
    try {
      const resultat = await inscrireTirage(tirage.id);
      setInscriptionsTirage((actuelles) => ({ ...actuelles, [tirage.id]: "confirmed" }));
      setTickets((actuels) => {
        if (!actuels || actuels.tickets.some((ticket) => ticket.ticketId === resultat.ticketId)) return actuels;
        const total = actuels.total + 1;
        return {
          ...actuels,
          total,
          totalPages: Math.max(actuels.totalPages, Math.ceil(total / actuels.limit)),
          tickets: [{
            ticketId: resultat.ticketId,
            raffleId: tirage.id,
            raffleTitre: tirage.titre,
            raffleStatut: "OUVERT" as const,
            enAttente: false,
            obtenuLe: new Date().toISOString(),
            gagnant: false,
            lot: null,
          }, ...actuels.tickets].slice(0, actuels.limit),
        };
      });
      publierNotificationDashboard(
        langueCourante.current === "en" ? "Draw registration" : "Inscription au tirage",
        langueCourante.current === "en" ? dashboardCopy.en.registrationConfirmed : dashboardCopy.fr.registrationConfirmed,
      );
    } catch (exception) {
      if (exception instanceof RequeteAuthentifieeAnnulee) return;
      if (exception instanceof ErreurApi && exception.statut === 401) {
        router.push("/connexion");
        return;
      }
      if (exception instanceof ErreurApi && exception.statut === 409) {
        setInscriptionsTirage((actuelles) => ({ ...actuelles, [tirage.id]: "already" }));
        return;
      }
      setInscriptionsTirage((actuelles) => ({ ...actuelles, [tirage.id]: "error" }));
    } finally {
      setInscriptionTirageEnCours(null);
    }
  }, [inscriptionTirageEnCours, router]);

  const affecterTicketEnAttente = useCallback(async (ticketId: string, tirage: TiragePublic) => {
    if (affectationTicketEnCours) return;
    setAffectationTicketEnCours(ticketId);
    try {
      await affecterTicketTirage(ticketId, tirage.id);
      setTickets((actuels) => actuels ? {
        ...actuels,
        tickets: actuels.tickets.map((ticket) => ticket.ticketId === ticketId
          ? { ...ticket, raffleId: tirage.id, raffleTitre: tirage.titre, raffleStatut: "OUVERT", enAttente: false }
          : ticket),
      } : actuels);
      publierNotificationDashboard(langueCourante.current === "en" ? "Draw ticket" : "Ticket de tirage", langueCourante.current === "en" ? "Your ticket was added to the draw." : "Ton ticket a été ajouté au tirage.");
    } catch (exception) {
      if (exception instanceof RequeteAuthentifieeAnnulee) return;
      publierNotificationDashboard(langueCourante.current === "en" ? "Draw ticket" : "Ticket de tirage", langueCourante.current === "en" ? "The ticket could not be added to this draw." : "Le ticket n’a pas pu être ajouté à ce tirage.", "error");
    } finally {
      setAffectationTicketEnCours(null);
    }
  }, [affectationTicketEnCours]);

  // ─── Chargement initial ────────────────────────────────────────────────────

  useEffect(() => {
    let annule = false;

    void recupererTiragesPublics()
      .then((tirages) => {
        if (annule) return;
        setTiragesPublics(tirages);
        setErreurTiragesPublics(false);
      })
      .catch(() => {
        if (!annule) setErreurTiragesPublics(true);
      });

    const profilPromesse = recupererProfil();
    profilPromesse
      .then((profilRecu) => {
        if (annule) return;
        setProfil(profilRecu);
        const timeZoneCompte = fuseauHorairePourProfil(profilRecu.timeZone ?? null);
        const visiteDuJour = profilRecu.dernierCheckinAt
          && dateDansFuseau(new Date(profilRecu.dernierCheckinAt), timeZoneCompte)
            === dateDansFuseau(new Date(), timeZoneCompte);
        if (!visiteDuJour && !visiteAutomatiqueLancee.current) {
          visiteAutomatiqueLancee.current = true;
          void enregistrerVisite();
        }
      })
      .catch((exception: unknown) => {
        if (annule) return;
        if (exception instanceof RequeteAuthentifieeAnnulee) return;
        if (exception instanceof ErreurApi && exception.statut === 401) {
          router.push("/connexion");
          return;
        }
        const message = exception instanceof ErreurApi ? exception.message : langueCourante.current === "en" ? "Unable to load the dashboard right now." : "Impossible de charger le tableau de bord pour le moment.";
        setErreur(message);
        publierNotificationDashboard(langueCourante.current === "en" ? "Dashboard error" : "Erreur du tableau de bord", message, "error");
      });

    const cartesPromesse = recupererCartesAGratter();
    void cartesPromesse.then((cartesReçues) => {
      if (annule) return;
      setCartes(cartesReçues);
      setErreursSections((actuel) => ({ ...actuel, cartes: undefined }));
    }).catch((exception: unknown) => {
      if (annule) return;
      if (exception instanceof RequeteAuthentifieeAnnulee) return;
      const message = langueCourante.current === "en" ? "Your card inventory is temporarily unavailable." : "L’inventaire des cartes est temporairement indisponible.";
      setErreursSections((actuel) => ({ ...actuel, cartes: message }));
      publierNotificationDashboard(langueCourante.current === "en" ? "Card inventory" : "Inventaire des cartes", message, "error");
    });

    Promise.allSettled([
      profilPromesse,
      recupererResumeDashboard(),
      recupererTicketsTirage(1, TAILLE_PAGE),
      cartesPromesse,
    ])
      .then(([, resumeResultat, ticketsResultat, cartesResultat]) => {
        if (annule) return;
        if ([resumeResultat, ticketsResultat, cartesResultat].some(
          (resultat) => resultat.status === "rejected" && resultat.reason instanceof RequeteAuthentifieeAnnulee,
        )) return;
        const erreurs: ErreursSections = {};
        if (resumeResultat.status === "fulfilled") {
          setActivitesRecentes(resumeResultat.value.transactionsRecentes);
        } else {
          setActivitesRecentes([]);
          erreurs.historique = langueCourante.current === "en" ? "Recent activity is temporarily unavailable." : "L’activité récente est temporairement indisponible.";
        }
        if (ticketsResultat.status === "fulfilled") {
          setTickets(ticketsResultat.value);
        } else {
          erreurs.tickets = langueCourante.current === "en" ? "Draw tickets are temporarily unavailable." : "Les tickets de tirage sont temporairement indisponibles.";
        }
        if (cartesResultat.status === "rejected") erreurs.cartes = langueCourante.current === "en" ? "Your card inventory is temporarily unavailable." : "L’inventaire des cartes est temporairement indisponible.";
        if (erreurs.historique) publierNotificationDashboard(langueCourante.current === "en" ? "Recent activity" : "Activité récente", erreurs.historique, "error");
        if (erreurs.tickets) publierNotificationDashboard(langueCourante.current === "en" ? "Draw tickets" : "Tickets de tirage", erreurs.tickets, "error");
        if (erreurs.cartes) publierNotificationDashboard(langueCourante.current === "en" ? "Card inventory" : "Inventaire des cartes", erreurs.cartes, "error");
        setErreursSections(erreurs);
      });

    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleRechargement]);

  // ─── Temps réel ────────────────────────────────────────────────────────────

  const surPointsMisAJour = useCallback((donnees: EvenementPointsMisAJour) => {
    setProfil((actuel) =>
      actuel ? { ...actuel, soldePoints: donnees.soldePoints } : actuel,
    );
  }, []);

  const surStreakMisAJour = useCallback((donnees: EvenementStreakMisAJour) => {
    setProfil((actuel) =>
      actuel
        ? {
            ...actuel,
            streakActuel: donnees.streakActuel,
            streakMax: donnees.streakMax,
          }
        : actuel,
    );
  }, []);

  const actualiserDonneesTempsReel = useCallback((apresRequeteEnCours = false): Promise<boolean> => {
    const lancerActualisation = () => {
      const actualisation = Promise.allSettled([
        recupererProfil(),
        recupererResumeDashboard(),
        recupererTicketsTirage(1, TAILLE_PAGE),
        recupererCartesAGratter(),
      ]).then(([profilResultat, resumeResultat, ticketsResultat, cartesResultat]) => {
        if (profilResultat.status === "fulfilled") setProfil(profilResultat.value);
        if (resumeResultat.status === "fulfilled") setActivitesRecentes(resumeResultat.value.transactionsRecentes);
        if (ticketsResultat.status === "fulfilled") setTickets(ticketsResultat.value);
        if (cartesResultat.status === "fulfilled") setCartes(cartesResultat.value);
        const actualisationReussie = [profilResultat, resumeResultat, ticketsResultat, cartesResultat].every((resultat) => resultat.status === "fulfilled");
        const erreurs: ErreursSections = {};
        if (resumeResultat.status === "rejected") {
          erreurs.historique = langueCourante.current === "en" ? "Recent activity is temporarily unavailable." : "L’activité récente est temporairement indisponible.";
        }
        if (ticketsResultat.status === "rejected") {
          erreurs.tickets = langueCourante.current === "en" ? "Draw tickets are temporarily unavailable." : "Les tickets de tirage sont temporairement indisponibles.";
        }
        if (cartesResultat.status === "rejected") erreurs.cartes = langueCourante.current === "en" ? "Your card inventory is temporarily unavailable." : "L’inventaire des cartes est temporairement indisponible.";
        if (erreurs.historique) publierNotificationDashboard(langueCourante.current === "en" ? "Recent activity" : "Activité récente", erreurs.historique, "error");
        if (erreurs.tickets) publierNotificationDashboard(langueCourante.current === "en" ? "Draw tickets" : "Tickets de tirage", erreurs.tickets, "error");
        if (erreurs.cartes) publierNotificationDashboard(langueCourante.current === "en" ? "Card inventory" : "Inventaire des cartes", erreurs.cartes, "error");
        setErreursSections(erreurs);
        return actualisationReussie;
      }).finally(() => {
        actualisationEnCours.current = null;
      });
      actualisationEnCours.current = actualisation;
      return actualisation;
    };

    const requeteExistante = actualisationEnCours.current;
    if (!requeteExistante) return lancerActualisation();
    if (!apresRequeteEnCours) return requeteExistante;
    return requeteExistante.then(() => {
      const requeteSuivante = actualisationEnCours.current;
      return requeteSuivante ?? lancerActualisation();
    });
  }, []);

  const surPointsEtSectionsMisAJour = useCallback((donnees: EvenementPointsMisAJour) => {
    surPointsMisAJour(donnees);
    if (donnees.type === "WATCH_TIME") {
      const montant = new Intl.NumberFormat(langueCourante.current === "en" ? "en-GB" : "fr-FR").format(donnees.montant);
      publierNotificationDashboard(
        langueCourante.current === "en" ? "Viewing session" : "Session de visionnage",
        langueCourante.current === "en"
          ? `Viewing session validated: +${montant} points.`
          : `Session de visionnage validée : +${montant} points.`,
      );
    }
    void actualiserDonneesTempsReel();
  }, [actualiserDonneesTempsReel, surPointsMisAJour]);

  const surStreakEtSectionsMisAJour = useCallback((donnees: EvenementStreakMisAJour) => {
    surStreakMisAJour(donnees);
    void actualiserDonneesTempsReel();
  }, [actualiserDonneesTempsReel, surStreakMisAJour]);

  const surTirageMisAJour = useCallback(() => {
    void actualiserDonneesTempsReel();
    void actualiserTiragesPublics();
    publierStatutTirageDashboard();
  }, [actualiserDonneesTempsReel, actualiserTiragesPublics]);

  const preparerGrattage = useCallback(async () => {
    if (!carteAGratter) throw new Error("Aucune carte sélectionnée.");
    const resultat = await preparerCarteAGratter(carteAGratter.id);
    return libelleGainCarte(resultat.carte, langue === "en");
  }, [carteAGratter, langue]);

  const validerGrattage = useCallback(async () => {
    if (!carteAGratter) throw new Error("Aucune carte sélectionnée.");
    const resultat = await gratterCarte(carteAGratter.id);
    const gain = libelleGainCarte(resultat.carte, langue === "en");
    await actualiserDonneesTempsReel();
    publierNotificationDashboard(
      langue === "en" ? "Scratch card" : "Carte à gratter",
      langue === "en" ? `Reward revealed: ${gain}.` : `Récompense révélée : ${gain}.`,
    );
    return gain;
  }, [actualiserDonneesTempsReel, carteAGratter, langue]);

  useEffect(() => {
    if (!sessionChargee) {
      return;
    }
    const socket = connecterTempsReel();
    const surConnexion = () => { void actualiserDonneesTempsReel(true); };
    const surDeconnexion = () => { void actualiserDonneesTempsReel(); };
    const surErreurConnexion = () => { void actualiserDonneesTempsReel(); };
    socket.on("connect", surConnexion);
    socket.on("disconnect", surDeconnexion);
    socket.on("connect_error", surErreurConnexion);
    socket.on(EVENEMENT_POINTS_MIS_A_JOUR, surPointsEtSectionsMisAJour);
    socket.on(EVENEMENT_STREAK_MIS_A_JOUR, surStreakEtSectionsMisAJour);
    socket.on(EVENEMENT_CARTE_DEBLOQUEE, surTirageMisAJour);
    socket.on(EVENEMENT_TIRAGE_STATUT, surTirageMisAJour);
    socket.on(EVENEMENT_RESULTAT_TIRAGE, surTirageMisAJour);

    return () => {
      socket.off("connect", surConnexion);
      socket.off("disconnect", surDeconnexion);
      socket.off("connect_error", surErreurConnexion);
      socket.off(EVENEMENT_POINTS_MIS_A_JOUR, surPointsEtSectionsMisAJour);
      socket.off(EVENEMENT_STREAK_MIS_A_JOUR, surStreakEtSectionsMisAJour);
      socket.off(EVENEMENT_CARTE_DEBLOQUEE, surTirageMisAJour);
      socket.off(EVENEMENT_TIRAGE_STATUT, surTirageMisAJour);
      socket.off(EVENEMENT_RESULTAT_TIRAGE, surTirageMisAJour);
      socket.disconnect();
    };
  }, [sessionChargee, surPointsEtSectionsMisAJour, surStreakEtSectionsMisAJour, surTirageMisAJour, actualiserDonneesTempsReel]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void actualiserDonneesTempsReel(); };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); };
  }, [actualiserDonneesTempsReel]);

  // ─── Rendu ─────────────────────────────────────────────────────────────────

  if (erreur) {
    return (
      <div className="rounded-2xl border border-red-400/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">
        <button type="button" className="skuup-button skuup-button-outline" onClick={() => { setErreur(null); void actualiserDonneesTempsReel(); }}>
          {langue === "en" ? "Try again" : "Réessayer"}
        </button>
      </div>
    );
  }

  if (!profil) {
    return <EtatChargementDashboard titre={t.loading} description={langue === "en" ? "Preparing your points, rewards and activity." : "Préparation de tes points, récompenses et activités."} />;
  }

  const tirageOuvert = prochainTirageOuvert(tiragesPublics ?? []);
  const ticketsDeCeTirage = tirageOuvert
    ? tickets?.tickets.filter((ticket) => ticket.raffleId === tirageOuvert.id) ?? []
    : [];
  const statutInscription = tirageOuvert ? inscriptionsTirage[tirageOuvert.id] : undefined;
  const dejaInscrit = ticketsDeCeTirage.length > 0 || statutInscription === "confirmed" || statutInscription === "already";
  const nombreTicketsCeTirage = ticketsDeCeTirage.length || (statutInscription === "confirmed" ? 1 : 0);

  return (
    <>
    <motion.div
      className="skuup-dashboard-content skuup-viewer-v3-content skuup-viewer-dashboard-home"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.35, ease: "easeOut" }}
    >
      <div className="skuup-dashboard-overview-surface skuup-viewer-v3-overview-shell">
        <header className="skuup-dashboard-page-header skuup-viewer-v3-hero" aria-labelledby="viewer-dashboard-title">
          <div className="skuup-viewer-v3-hero-copy">
            <h1 id="viewer-dashboard-title">{t.title}</h1>
          </div>
        </header>
        <motion.div className="skuup-dashboard-overview-kpis skuup-viewer-v3-kpis skuup-viewer-kpi-strip" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { delay: 0.08, duration: 0.3 }}>
          <BandeauStats embedded statistiques={[
            { valeur: profil.soldePoints.toLocaleString(langue === "en" ? "en-US" : "fr-FR"), libelle: t.points, icone: "points" },
            { valeur: langue === "en" ? `${profil.streakActuel} days` : `${profil.streakActuel} jours`, libelle: t.streak, iconElement: <CalendarStatIcon /> },
            { valeur: tickets === null ? "…" : tickets.total.toLocaleString(langue === "en" ? "en-US" : "fr-FR"), libelle: t.tickets, imageSrc: VISUEL_TICKET_KPI, imageWidth: 1536, imageHeight: 1024, imageSizes: "160px" },
          ]} />
        </motion.div>
      </div>

      <motion.div className="skuup-viewer-v3-rewards-grid" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { delay: 0.2, duration: 0.35 }}>
        <SectionCartesPersonnelles cartes={cartes ?? []} chargement={cartes === null} erreur={erreursSections.cartes} surReessai={() => setCleRechargement((cle) => cle + 1)} surGratter={setCarteAGratter} />
        <SectionTirageOuvert
          title={t.raffle}
          description={t.raffleIntro}
          chargement={tiragesPublics === null && !erreurTiragesPublics}
          erreur={erreurTiragesPublics}
          tirage={tirageOuvert}
          nombreTickets={nombreTicketsCeTirage}
          dejaInscrit={dejaInscrit}
          inscriptionEnCours={inscriptionTirageEnCours === tirageOuvert?.id}
          inscriptionErreur={statutInscription === "error"}
          inscriptionConfirmee={statutInscription === "confirmed"}
          inscriptionDejaConfirmee={statutInscription === "already"}
          surReessai={() => void actualiserTiragesPublics()}
          surInscrire={() => { if (tirageOuvert) void participerAuTirage(tirageOuvert); }}
        />
      </motion.div>

      <motion.div id="history" className="skuup-viewer-v3-history-grid skuup-viewer-v3-home-bottom" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { delay: 0.26, duration: 0.35 }}>
        <SectionHistoriquePoints
          activites={activitesRecentesAffichees}
          chargement={activitesRecentes === null}
          erreur={erreursSections.historique}
          libelleReessai={langue === "en" ? "Retry" : "Réessayer"}
          surReessai={() => setCleRechargement((cle) => cle + 1)}
        />
        <SectionParticipations tickets={tickets?.tickets ?? []} tiragesOuverts={(tiragesPublics ?? []).filter((tirage) => tirage.statut === "OUVERT")} ticketEnCours={affectationTicketEnCours} surAffecter={affecterTicketEnAttente} chargement={tickets === null} erreur={erreursSections.tickets} surReessai={() => setCleRechargement((cle) => cle + 1)} />

      </motion.div>

    </motion.div>
      {carteAGratter && <ScratchCardModal
        card={carteAGratter}
        english={langue === "en"}
        artwork={visuelTicketParPalier(carteAGratter.streakPalier)}
        onClose={() => setCarteAGratter(null)}
        onPrepare={preparerGrattage}
        onReveal={validerGrattage}
      />}
    </>
  );
}

function CalendarStatIcon() {
  return <SkkupIcon name="calendar" size={48} loading="eager" />;
}

function SectionCartesPersonnelles({ cartes, chargement, erreur, surReessai, surGratter }: { cartes: CarteAGratter[]; chargement: boolean; erreur?: string; surReessai: () => void; surGratter: (carte: CarteAGratter) => void }) {
  const { langue } = useLanguage();
  const t = dashboardCopy[langue];
  const cartesDisponibles = cartes.filter((carte) => !carte.grattee);
  const utilisees = cartes.length - cartesDisponibles.length;
  const disponibles = cartesDisponibles.length;
  return (
    <CarteGlow className="skuup-dashboard-panel skuup-viewer-v3-scratch-panel skuup-viewer-v3-card-inventory" aria-labelledby="dashboard-cards-title">
      <div className="skuup-viewer-v3-section-heading"><div><h2 id="dashboard-cards-title">{t.scratch}</h2><p>{t.scratchIntro}</p></div></div>
      <div className="skuup-viewer-v3-card-inventory-body" tabIndex={0} aria-label={t.scratch}>
        {chargement && !erreur ? <p role="status">{t.loadingCards}</p> : null}
        {erreur ? <button className="skuup-button skuup-button-outline" type="button" onClick={surReessai}>{t.retry}</button> : null}
        {!chargement && !erreur && cartesDisponibles.length === 0 ? <div className="skuup-viewer-v3-card-inventory-empty" role="status"><SkkupIcon name="scratchCard" size={120} aria-hidden="true" /><div><strong>{t.noCards}</strong><p>{t.noCardsDescription}</p></div></div> : null}
        {cartesDisponibles.length > 0 ? (
          <div className="skuup-viewer-v3-card-inventory-summary" role="status">
            <div className="skuup-viewer-v3-card-art-list" aria-label={langue === "en" ? "Your confirmed scratch cards" : "Tes cartes à gratter confirmées"}>
              {cartesDisponibles.slice(0, 3).map((carte, index) => {
                const disposition = dispositionIllustrationCarteParPalier(carte.streakPalier);
                return (
                  <div className="skuup-viewer-v3-card-art-item" key={carte.id} data-card-index={cartesDisponibles.length === 1 ? "single" : cartesDisponibles.length >= 3 && index === 1 ? "center" : index === 0 ? "left" : "right"}>
                    <Image
                      src={illustrationCarteParPalier(carte.streakPalier)}
                      alt=""
                      aria-hidden="true"
                      width={disposition.largeur}
                      height={disposition.hauteur}
                      sizes="(min-width: 1600px) 16rem, 13rem"
                      className="skuup-viewer-v3-scratch-card-image"
                    />
                  </div>
                );
              })}
            </div>
            <button className="skuup-button skuup-viewer-v3-scratch-action" type="button" onClick={() => surGratter(cartesDisponibles[0])}>{t.scratchAction}</button>
            <span className="sr-only">{t.availableCards(disponibles)}{utilisees > 0 ? ` · ${t.usedCards(utilisees)}` : ""}</span>
          </div>
        ) : null}
      </div>
    </CarteGlow>
  );
}

function SectionTirageOuvert({
  title,
  description,
  chargement,
  erreur,
  tirage,
  nombreTickets,
  dejaInscrit,
  inscriptionEnCours,
  inscriptionErreur,
  inscriptionConfirmee,
  inscriptionDejaConfirmee,
  surReessai,
  surInscrire,
}: {
  title: string;
  description: string;
  chargement: boolean;
  erreur: boolean;
  tirage: TiragePublic | null;
  nombreTickets: number;
  dejaInscrit: boolean;
  inscriptionEnCours: boolean;
  inscriptionErreur: boolean;
  inscriptionConfirmee: boolean;
  inscriptionDejaConfirmee: boolean;
  surReessai: () => void;
  surInscrire: () => void;
}) {
  const { langue } = useLanguage();
  const t = dashboardCopy[langue];
  return (
    <CarteGlow className="skuup-dashboard-panel skuup-viewer-v3-scratch-panel skuup-viewer-v3-draws-panel" aria-label={title}>
      <div className="skuup-viewer-v3-section-heading"><div><h2>{title}</h2><p>{description}</p></div></div>
      {chargement && <div className="skuup-viewer-v3-empty-panel skuup-viewer-v3-neutral-state" role="status"><span className="skuup-viewer-v3-empty-icon" aria-hidden="true"><Image src={VISUEL_TICKET_KPI} alt="" width={1536} height={1024} sizes="128px" /></span><div className="skuup-viewer-v3-empty-copy"><strong>{t.loadingRaffle}</strong></div></div>}
      {erreur && <div className="skuup-viewer-v3-empty-panel skuup-viewer-v3-neutral-state" role="alert"><span className="skuup-viewer-v3-empty-icon" aria-hidden="true"><Image src={VISUEL_TICKET_KPI} alt="" width={1536} height={1024} sizes="128px" /></span><div className="skuup-viewer-v3-empty-copy"><strong>{t.currentRaffleError}</strong><button type="button" className="skuup-button skuup-button-outline" onClick={surReessai}>{t.retry}</button></div></div>}
      {!chargement && !erreur && !tirage && <div className="skuup-viewer-v3-empty-panel skuup-viewer-v3-neutral-state" role="status"><span className="skuup-viewer-v3-empty-icon" aria-hidden="true"><Image src={VISUEL_TICKET_KPI} alt="" width={1536} height={1024} sizes="128px" /></span><div className="skuup-viewer-v3-empty-copy"><strong>{t.noRaffle}</strong></div></div>}
      {!chargement && !erreur && tirage && <div className="skuup-viewer-v3-draw-content">
        <div className="skuup-viewer-v3-draw-heading">
          <div className="skuup-viewer-v3-draw-heading-main">
            <span className="skuup-viewer-v3-draw-open"><span aria-hidden="true" />{t.drawStatusLabels.OUVERT}</span>
            <strong className="skuup-viewer-v3-draw-title">{tirage.titre}</strong>
          </div>
          <div className="skuup-viewer-v3-draw-date">
            <SkkupIcon name="calendar" size={18} aria-hidden="true" />
            <span className="skuup-viewer-v3-draw-date-copy"><small>{t.drawDate}</small><time dateTime={tirage.dateTirage}>{formaterDateTirage(tirage.dateTirage, langue)}</time></span>
          </div>
        </div>
        <div className="skuup-viewer-v3-draw-prizes" aria-label={t.raffleLots}>
          <div className="skuup-viewer-v3-draw-prizes-heading"><strong>{t.raffleLots}</strong><span>{t.drawLotCount(tirage.lots.length)}</span></div>
          {tirage.lots.length > 0 ? <ul>{tirage.lots.slice(0, 2).map((lot) => <li key={lot.id}>
            <span className="skuup-viewer-v3-draw-prize-name"><strong>{lot.quantite} × {lot.nom}</strong>{lot.fournisseur && <small>{lot.fournisseur}</small>}</span>
            {lot.valeurEstimee && <small className="skuup-viewer-v3-draw-prize-value">{lot.valeurEstimee}</small>}
          </li>)}</ul> : <p>{langue === "en" ? "Prizes will be announced soon." : "Les lots seront annoncés prochainement."}</p>}
          {tirage.lots.length > 2 && <Link href="/tirages" className="skuup-viewer-v3-draw-all-lots">{t.allLots(tirage.lots.length)}</Link>}
        </div>
        <div className="skuup-viewer-v3-draw-registration">
          <div className="skuup-viewer-v3-draw-participation">
            <SkkupIcon name="ticket" size={18} aria-hidden="true" />
            <p role="status" aria-live="polite">{dejaInscrit ? (inscriptionDejaConfirmee ? t.alreadyRegistered : t.currentParticipation(nombreTickets)) : t.currentParticipation(0)}</p>
          </div>
          {inscriptionErreur && <p className="skuup-viewer-v3-draw-registration-error" role="alert">{t.registrationError}</p>}
          {inscriptionConfirmee && <p className="skuup-viewer-v3-draw-registration-confirmed" role="status">{t.registrationConfirmed}</p>}
          {!dejaInscrit && <button className="skuup-button skuup-button-primary skuup-viewer-v3-draw-register" type="button" disabled={inscriptionEnCours} onClick={surInscrire}>{inscriptionEnCours ? t.registering : t.register}</button>}
        </div>
      </div>}
    </CarteGlow>
  );
}

function SectionParticipations({ tickets, tiragesOuverts, ticketEnCours, surAffecter, chargement, erreur, surReessai }: { tickets: TicketsTirage["tickets"]; tiragesOuverts: TiragePublic[]; ticketEnCours: string | null; surAffecter: (ticketId: string, tirage: TiragePublic) => void; chargement: boolean; erreur?: string; surReessai: () => void }) {
  const { langue } = useLanguage();
  const title = dashboardCopy[langue].participations;
  const gererDefilementClavier = (event: KeyboardEvent<HTMLUListElement>) => {
    const liste = event.currentTarget;
    const pas = event.key === "PageDown" || event.key === "PageUp" ? liste.clientHeight : 40;
    const positions: Record<string, number> = {
      ArrowDown: liste.scrollTop + pas,
      ArrowUp: liste.scrollTop - pas,
      PageDown: liste.scrollTop + pas,
      PageUp: liste.scrollTop - pas,
      Home: 0,
      End: liste.scrollHeight,
      " ": liste.scrollTop + liste.clientHeight,
    };
    if (!(event.key in positions)) return;
    event.preventDefault();
    liste.scrollTop = Math.max(0, Math.min(positions[event.key], liste.scrollHeight - liste.clientHeight));
  };
  return (
    <CarteGlow className="skuup-dashboard-panel skuup-viewer-v3-participations" aria-labelledby="dashboard-participations-title">
      <div className="skuup-viewer-v3-section-heading"><div><h2 id="dashboard-participations-title">{title}</h2><p>{dashboardCopy[langue].participationsIntro}</p></div></div>
      {erreur && <button className="skuup-button skuup-button-outline" type="button" onClick={surReessai}>{langue === "en" ? "Try again" : "Réessayer"}</button>}
      {chargement && !erreur ? <p role="status">{langue === "en" ? "Loading entries…" : "Chargement des participations…"}</p> : tickets.length ? (
        <ul className="skuup-viewer-v3-participation-list" tabIndex={0} aria-label={title} onKeyDown={gererDefilementClavier}>
          {tickets.map((ticket) => <li key={ticket.ticketId} className={ticket.enAttente ? "is-pending" : undefined}><SkkupIcon name="ticket" size={24} aria-hidden="true" /><span><strong>{ticket.enAttente ? langue === "en" ? "Draw ticket waiting" : "Ticket de tirage en attente" : ticket.raffleTitre}</strong><small>{new Date(ticket.obtenuLe).toLocaleDateString(langue === "en" ? "en-GB" : "fr-FR")} · {ticket.enAttente ? langue === "en" ? "Not assigned to a draw" : "Pas encore affecté à un tirage" : ticket.raffleStatut && dashboardCopy[langue].drawStatusLabels[ticket.raffleStatut]}</small></span>{ticket.enAttente && tiragesOuverts.length > 0 && <div className="skuup-viewer-v3-pending-ticket-actions">{tiragesOuverts.length === 1 ? <button className="skuup-button skuup-button-outline" type="button" disabled={ticketEnCours !== null} onClick={() => surAffecter(ticket.ticketId, tiragesOuverts[0])}>{ticketEnCours === ticket.ticketId ? langue === "en" ? "Adding…" : "Ajout…" : langue === "en" ? "Add to open draw" : "Ajouter au tirage ouvert"}</button> : <select aria-label={langue === "en" ? "Choose a draw" : "Choisir un tirage"} defaultValue="" onChange={(event) => { const selected = tiragesOuverts.find((tirage) => tirage.id === event.target.value); if (selected) surAffecter(ticket.ticketId, selected); }} disabled={ticketEnCours !== null}><option value="" disabled>{langue === "en" ? "Choose a draw" : "Choisir un tirage"}</option>{tiragesOuverts.map((tirage) => <option key={tirage.id} value={tirage.id}>{tirage.titre}</option>)}</select>}</div>}{ticket.gagnant && <b>{langue === "en" ? "Won" : "Gagné"}</b>}</li>)}
        </ul>
      ) : !erreur ? <div className="skuup-viewer-v3-empty-panel" role="status"><strong>{dashboardCopy[langue].noTickets}</strong><p>{dashboardCopy[langue].participationEmptyDescription}</p></div> : null}
    </CarteGlow>
  );
}

// ─── Sections ────────────────────────────────────────────────────────────────

function SectionHistoriquePoints({
  activites,
  chargement,
  erreur,
  libelleReessai,
  surReessai,
}: {
  activites: ActiviteRecente[];
  chargement: boolean;
  erreur?: string;
  libelleReessai: string;
  surReessai: () => void;
}) {
  const { langue } = useLanguage();
  const t = dashboardCopy[langue];
  const [activityOpen, setActivityOpen] = useState(false);
  const activityTriggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
    <CarteGlow className="skuup-dashboard-panel skuup-viewer-v3-activity-panel">
      <div className="skuup-viewer-v3-activity-heading">
        <div><h2 id="dashboard-history-title">{t.activity}</h2><p>{t.activityIntro}</p></div>
        {activites.length > 0 && <button ref={activityTriggerRef} className="skuup-button skuup-button-outline skuup-viewer-v3-activity-link" type="button" onClick={() => setActivityOpen(true)}>{t.allActivity}</button>}
      </div>
      {chargement && <p role="status" aria-live="polite" className="mt-2 text-sm text-foreground-muted">{t.loadingHistory}</p>}
      {erreur && (
        <div className="mt-2 grid gap-3">
          <button className="skuup-button skuup-button-outline w-fit px-3 py-2 text-xs" type="button" onClick={surReessai}>
            {libelleReessai}
          </button>
        </div>
      )}
      {activites.length === 0 && !chargement && !erreur ? (
        <div className="skuup-viewer-v3-empty-panel" role="status">
          <span className="skuup-viewer-v3-empty-icon" aria-hidden="true"><SkkupIcon name="draws" size={22} /></span>
          <div><strong>{t.noTransactions}</strong><p>{t.noTransactionsDescription}</p></div>
          <Link className="skuup-button skuup-button-outline" href="/dashboard/extension">{t.pairExtension}</Link>
        </div>
      ) : (
        <ul className="skuup-viewer-v3-activity-list" aria-labelledby="dashboard-history-title">
          {activites.map((transaction) => (
            <li
              key={transaction.id}
              className="skuup-viewer-v3-activity-item"
            >
              <span className="skuup-viewer-v3-activity-icon" aria-hidden="true">{transaction.type === "VISITE_QUOTIDIENNE" ? <CalendarStatIcon /> : <SkkupIcon name={iconeTransaction(transaction.type)} size={32} />}</span>
              <span className="skuup-viewer-v3-activity-copy"><strong>{t.transactionLabels[transaction.type]}</strong><small>{formaterDateRelativeActivite(transaction.createdAt, langue)}{transaction.session && ` · ${t.sessionDetails(libellePlateforme(transaction.session.platform, langue === "en"), formaterDureeValidee(transaction.session.dureeValideeSecondes, langue === "en"))}`}</small></span>
              <span
                className={`skuup-viewer-v3-activity-value ${transaction.montant >= 0 ? "text-accent-cta" : "text-red-300"}`}
                role="group"
                aria-label={transaction.montant === 0 ? t.noPointsActivityLabel : `${transaction.montant > 0 ? "+" : ""}${transaction.montant} points`}
              >
                <SkkupIcon name="points" size={24} className="skuup-activity-coin" data-icon="points" />
                <span>{transaction.montant === 0 ? t.noPointsActivity : `${transaction.montant > 0 ? "+" : ""}${transaction.montant}`}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </CarteGlow>
    {activityOpen && <ViewerDialog title={t.activityDialogTitle} closeLabel={t.closeActivity} onClose={() => setActivityOpen(false)} returnFocusRef={activityTriggerRef} className="skuup-activity-history-dialog">
      <ul className="skuup-viewer-v3-activity-list skuup-viewer-dialog-list" aria-label={t.activity}>
        {activites.map((transaction) => <li key={transaction.id} className="skuup-viewer-v3-activity-item">
          <span className="skuup-viewer-v3-activity-icon" aria-hidden="true">{transaction.type === "VISITE_QUOTIDIENNE" ? <CalendarStatIcon /> : <SkkupIcon name={iconeTransaction(transaction.type)} size={32} />}</span>
          <span className="skuup-viewer-v3-activity-copy"><strong>{t.transactionLabels[transaction.type]}</strong><small>{formaterDateRelativeActivite(transaction.createdAt, langue)}{transaction.session && ` · ${t.sessionDetails(libellePlateforme(transaction.session.platform, langue === "en"), formaterDureeValidee(transaction.session.dureeValideeSecondes, langue === "en"))}`}</small></span>
          <span className={`skuup-viewer-v3-activity-value ${transaction.montant >= 0 ? "text-accent-cta" : "text-red-300"}`} aria-label={transaction.montant === 0 ? t.noPointsActivityLabel : `${transaction.montant > 0 ? "+" : ""}${transaction.montant} points`}><SkkupIcon name="points" size={24} className="skuup-activity-coin" /><span>{transaction.montant === 0 ? t.noPointsActivity : `${transaction.montant > 0 ? "+" : ""}${transaction.montant}`}</span></span>
        </li>)}
      </ul>
    </ViewerDialog>}
    </>
  );
}

function libellePlateforme(platform: string, anglais: boolean): string {
  switch (platform.toUpperCase()) {
    case "TWITCH": return "Twitch";
    case "YOUTUBE": return anglais ? "Unsupported platform" : "Plateforme non prise en charge";
    case "KICK": return "Kick";
    default: return platform;
  }
}

function formaterDureeValidee(secondes: number, anglais: boolean): string {
  if (secondes < 60) return `${secondes} ${anglais ? "sec" : "s"}`;
  const minutes = Math.floor(secondes / 60);
  const heures = Math.floor(minutes / 60);
  const minutesRestantes = minutes % 60;
  if (heures === 0) return `${minutes} min`;
  return minutesRestantes === 0
    ? `${heures} h`
    : `${heures} h ${minutesRestantes} min`;
}

function iconeTransaction(type: TypeTransactionPoints): "points" | "eye" | "scratchCard" | "check" | "shield" {
  switch (type) {
      case "VISITE_QUOTIDIENNE": return "check";
    case "WATCH_TIME": return "eye";
    case "CARTE_A_GRATTER": return "scratchCard";
    case "AJUSTEMENT_ADMIN": return "shield";
    case "SHOP_PURCHASE": return "points";
    case "REFERRAL_BONUS": return "points";
    default: return "points";
  }
}
