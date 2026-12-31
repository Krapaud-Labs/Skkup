"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { ScratchCardModal } from "@/components/dashboard/ScratchCardModal";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import {
  gratterCarte,
  preparerCarteAGratter,
  recupererCartesAGratter,
  recupererTicketsTirage,
  type CarteAGratter,
  type TicketsTirage,
} from "@/lib/dashboard";
import { libelleGainCarte } from "@/lib/scratch-card-reward";
import {
  EVENEMENT_CARTE_DEBLOQUEE,
  EVENEMENT_POINTS_MIS_A_JOUR,
  EVENEMENT_STREAK_MIS_A_JOUR,
} from "@/lib/temps-reel";
import { useViewerDataFreshness } from "./useViewerDataFreshness";
import { ViewerFreshnessStatus } from "./ViewerFreshnessStatus";

const EVENEMENTS_RECOMPENSES = [
  EVENEMENT_CARTE_DEBLOQUEE,
  EVENEMENT_POINTS_MIS_A_JOUR,
  EVENEMENT_STREAK_MIS_A_JOUR,
] as const;
const PALIER_CARTE_PREMIUM = 14;
const VISUEL_CARTE_CLASSIQUE = "/assets/dashboard/rewards/scratch-ticket-classic.png";
const VISUEL_CARTE_PREMIUM = "/assets/dashboard/rewards/scratch-ticket-premium.png";

function visuelCarteRecompense(carte: CarteAGratter): string {
  return carte.streakPalier >= PALIER_CARTE_PREMIUM ? VISUEL_CARTE_PREMIUM : VISUEL_CARTE_CLASSIQUE;
}

function IllustrationCarteRecompense({ carte, used = false, detail = false }: { carte: CarteAGratter; used?: boolean; detail?: boolean }) {
  return <div className={`skuup-rewards-card-art${detail ? " is-detail" : ""}${used ? " is-used" : ""}`} aria-hidden="true">
    <Image className="skuup-rewards-ticket-artwork" src={visuelCarteRecompense(carte)} alt="" fill sizes={detail ? "(min-width: 901px) 34vw, 90vw" : "(min-width: 901px) 14vw, 42vw"} unoptimized loading={detail ? "eager" : "lazy"} />
    {used && <span className="skuup-rewards-card-used-mark"><SkkupIcon name="check" size={20} /></span>}
  </div>;
}

export function progressionPalier(streakActuel: number, palier: number) {
  return Math.min(Math.max(streakActuel, 0), Math.max(palier, 0));
}

export function CentreRecompenses() {
  const { langue } = useLanguage();
  const anglais = langue === "en";
  const t = anglais
    ? {
        title: "Rewards",
        collectionTitle: "Scratch card collection",
        collectionDescription: "Find all your cards and scratch those that are available.",
        collectionTotal: "Total collection",
        availableCards: "Available",
        details: "Card details",
        availableStatus: "Card available",
        possibleReward: "Possible reward",
        scratch: "Scratch the card",
        opening: "Opening…",
        noMatch: "No scratch cards are available yet.",
        alreadyUsed: "This card has already been used.",
        variable: "Possible rewards for this card type",
        noReward: "No reward",
        extraCard: "Another Classic scratch card",
        contestEntry: "Contest entry",
        previous: "Previous card",
        next: "Next card",
        howTitle: "How does it work?",
        howDescription: "Scratch the card to reveal the result.",
        card: "Card",
        of: "of",
        tier: "Tier",
        validatedActivity: "Validated activity",
        days: "days",
        selectCard: "Select a reward card.",
        usedReward: "Used reward",
        retry: "Retry",
        unavailable: "Rewards are temporarily unavailable.",
        staleData: "The last confirmed data remains visible; the refresh failed.",
      }
    : {
        title: "Récompenses",
        collectionTitle: "Collection de cartes à gratter",
        collectionDescription: "Retrouve ici toutes tes cartes et gratte celles disponibles.",
        collectionTotal: "Collection totale",
        availableCards: "Disponibles",
        details: "Détail d’une carte",
        availableStatus: "Carte disponible",
        possibleReward: "Récompense possible",
        scratch: "Gratter la carte",
        opening: "Ouverture…",
        noMatch: "Aucune carte à gratter pour le moment.",
        alreadyUsed: "Cette carte a déjà été utilisée.",
        variable: "Gains possibles pour ce type de carte",
        noReward: "Aucun gain",
        extraCard: "1 carte Classic à gratter supplémentaire",
        contestEntry: "Accès au concours",
        previous: "Carte précédente",
        next: "Carte suivante",
        howTitle: "Comment ça marche ?",
        howDescription: "Gratte la carte pour découvrir le résultat.",
        card: "Carte",
        of: "sur",
        tier: "Palier",
        validatedActivity: "Activité validée",
        days: "jours",
        selectCard: "Sélectionne une carte récompense.",
        usedReward: "Récompense utilisée",
        retry: "Réessayer",
        unavailable: "Les récompenses sont temporairement indisponibles.",
        staleData: "Les dernières données confirmées restent affichées, mais leur actualisation a échoué.",
      };
  const zoneCollectionRef = useRef<HTMLDivElement>(null);
  const [cartes, setCartes] = useState<CarteAGratter[] | null>(null);
  const [tickets, setTickets] = useState<TicketsTirage | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [carteEnCours, setCarteEnCours] = useState<string | null>(null);
  const [carteModal, setCarteModal] = useState<CarteAGratter | null>(null);
  const [freshness, setFreshness] = useState<boolean | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      const [cartesRecues, ticketsRecus] = await Promise.all([
        recupererCartesAGratter(),
        recupererTicketsTirage(1, 6),
      ]);
      setCartes(cartesRecues);
      setTickets(ticketsRecus);
      setFreshness(true);
      setSelection((courante) =>
        courante && cartesRecues.some((carte) => carte.id === courante && !carte.grattee)
          ? courante
          : (cartesRecues.find((carte) => !carte.grattee)?.id ?? null),
      );
      return true;
    } catch (exception: unknown) {
      setFreshness(false);
      const message = exception instanceof ErreurApi ? exception.message : t.unavailable;
      setErreur(message);
      publierNotificationDashboard(t.title, message, "error");
      return false;
    }
  }, [t.title, t.unavailable]);
  const { refreshNow } = useViewerDataFreshness(
    charger,
    { socketEvents: EVENEMENTS_RECOMPENSES },
  );

  async function preparer(carte: CarteAGratter): Promise<string> {
    const resultat = await preparerCarteAGratter(carte.id);
    return libelleGainCarte(resultat.carte, anglais);
  }

  async function gratter(carte: CarteAGratter): Promise<string> {
    if (carte.grattee || carteEnCours !== null) {
      const message = anglais ? "This card is already being opened." : "Cette carte est déjà en cours d’ouverture.";
      publierNotificationDashboard(anglais ? "Scratch card" : "Carte à gratter", message, "error");
      throw new Error(message);
    }
    setCarteEnCours(carte.id);
    try {
      const resultat = await gratterCarte(carte.id);
      setCartes((courantes) => courantes?.map((item) => item.id === carte.id ? resultat.carte : item) ?? courantes);
      if (resultat.carteAGratterCree) {
        await charger();
      } else {
        setSelection((cartes ?? []).find((item) => item.id !== carte.id && !item.grattee)?.id ?? null);
      }
      publierNotificationDashboard(
        anglais ? "Scratch card" : "Carte à gratter",
        libelleGainCarte(resultat.carte, anglais),
      );
      return libelleGainCarte(resultat.carte, anglais);
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi
        ? exception.message
        : anglais ? "This card could not be opened." : "Cette carte ne peut pas être ouverte pour le moment.";
      publierNotificationDashboard(anglais ? "Scratch card" : "Carte à gratter", message, "error");
      throw new Error(message);
    } finally {
      setCarteEnCours(null);
    }
  }

  const disponibles = useMemo(
    () => (cartes ?? []).filter((carte) => !carte.grattee).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [cartes],
  );
  const libelleCarte = (carte: CarteAGratter) => {
    const type = carte.streakPalier >= PALIER_CARTE_PREMIUM ? "Premium" : "Classic";
    return anglais ? `${type} scratch card` : `Carte à gratter ${type}`;
  };
  const classeIllustration = useCallback((carte: CarteAGratter) => carte.grattee ? "is-used" : "is-classic", []);
  const selectionnee =
    disponibles.find((carte) => carte.id === selection) ?? disponibles[0] ?? null;
  const idSelectionne = selectionnee?.id;
  useEffect(() => {
    const zone = zoneCollectionRef.current;
    const carte = zone?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!zone || !carte) return;
    const zoneBounds = zone.getBoundingClientRect();
    const carteBounds = carte.getBoundingClientRect();
    if (carteBounds.top < zoneBounds.top) {
      zone.scrollTop += carteBounds.top - zoneBounds.top;
    } else if (carteBounds.bottom > zoneBounds.bottom) {
      zone.scrollTop += carteBounds.bottom - zoneBounds.bottom;
    }
  }, [idSelectionne]);
  const indexSelectionne = selectionnee
    ? disponibles.findIndex((carte) => carte.id === selectionnee.id)
    : -1;
  const totalTickets = tickets && Number.isFinite(tickets.total)
    ? tickets.total
    : (tickets?.tickets?.length ?? 0);
  return (
    <div className="skuup-dashboard-page skuup-secondary-dashboard-page skuup-secondary-rewards">
      <ViewerFreshnessStatus fresh={freshness} english={anglais} />
      <header className="skuup-dashboard-page-header skuup-secondary-page-title">
        <h1 className="skuup-dashboard-page-title">{t.title}</h1>
      </header>
      {erreur && (
        <button type="button" className="skuup-button skuup-button-outline" onClick={() => void refreshNow()}>
          {t.retry}
        </button>
      )}
      {cartes === null || tickets === null ? (
        erreur ? null : <section
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="skuup-rewards-layout skuup-rewards-loading"
        >
          <CarteGlow className="skuup-viewer-section skuup-rewards-collection">
            <span className="skuup-loading-line skuup-loading-line-wide" />
            <span className="skuup-loading-line skuup-loading-line-title" />
            <div className="skuup-loading-grid">
              <span />
              <span />
              <span />
            </div>
          </CarteGlow>
        </section>
      ) : (
        <div className="skuup-rewards-layout">
          <section className="skuup-secondary-kpi-strip skuup-viewer-kpi-strip" aria-label={anglais ? "Reward summary" : "Résumé des récompenses"}>
            <div className="skuup-viewer-kpi-segment"><span className="skuup-viewer-kpi-icon" aria-hidden="true"><SkkupIcon name="scratchCard" size={38} /></span><span className="skuup-viewer-kpi-copy"><small>{t.collectionTotal}</small><strong>{cartes.length} {cartes.length === 1 ? (anglais ? "card" : "carte") : (anglais ? "cards" : "cartes")}</strong></span></div>
            <div className="skuup-viewer-kpi-segment"><span className="skuup-viewer-kpi-icon" aria-hidden="true"><SkkupIcon name="ticket" size={38} /></span><span className="skuup-viewer-kpi-copy"><small>{t.availableCards}</small><strong>{disponibles.length} {disponibles.length === 1 ? (anglais ? "card" : "carte") : (anglais ? "cards" : "cartes")}</strong></span></div>
            <div className="skuup-viewer-kpi-segment"><span className="skuup-viewer-kpi-icon" aria-hidden="true"><SkkupIcon name="ticket" size={38} /></span><span className="skuup-viewer-kpi-copy"><small>{anglais ? "Tickets earned" : "Tickets acquis"}</small><strong>{totalTickets} {anglais ? "tickets" : "tickets"}</strong></span></div>
          </section>
          <div className="skuup-rewards-main-grid">
          <CarteGlow className="skuup-viewer-section skuup-rewards-collection">
            <div className="skuup-secondary-heading">
              <div>
                <h2>{t.collectionTitle}</h2>
                <p>{t.collectionDescription}</p>
              </div>
            </div>
            <div
              ref={zoneCollectionRef}
              id="reward-cards"
              className="skuup-rewards-collection-scroll skuup-rewards-scroll-region"
              tabIndex={0}
            >
              <div className="skuup-rewards-grid">
              {disponibles.map((carte, index) => (
                <button
                  type="button"
                  className={`skuup-scratch-card ${carte.grattee ? "is-used" : ""} ${carte.id === selectionnee?.id ? "is-selected" : ""}`}
                  key={carte.id}
                  aria-pressed={carte.id === selectionnee?.id}
                  aria-label={anglais
                    ? `Select ${libelleCarte(carte)} ${index + 1} of ${disponibles.length}`
                    : `Sélectionner ${libelleCarte(carte)} ${index + 1} sur ${disponibles.length}`}
                  onClick={() => setSelection(carte.id)}
                >
                  <div className={`skuup-scratch-art ${classeIllustration(carte)}`}><IllustrationCarteRecompense carte={carte} used={carte.grattee} /></div>
                </button>
              ))}
              </div>
              {disponibles.length === 0 && (
                <p className="skuup-viewer-empty"><SkkupIcon name="activity" size={30} className="skuup-rewards-empty-sparkle" /><span>{t.noMatch}</span></p>
              )}
            </div>
          </CarteGlow>
          <aside className="skuup-rewards-side-grid" aria-label={anglais ? "Reward summary" : "Résumé des récompenses"}>
          <CarteGlow className="skuup-viewer-section skuup-rewards-selected" tabIndex={0}>
            {selectionnee ? (
              <>
                <div className="skuup-rewards-selected-heading">
                  <h2>{t.details}</h2>
                  <div className="skuup-rewards-selected-meta" aria-live="polite">
                    <span className="skuup-rewards-available">{t.availableStatus}</span>
                    <span>{t.card} {indexSelectionne + 1} {t.of} {disponibles.length}</span>
                  </div>
                </div>
                <div className="skuup-rewards-selected-content">
                  <div className="skuup-rewards-selected-art"><IllustrationCarteRecompense carte={selectionnee} used={selectionnee.grattee} detail /></div>
                  <div className="skuup-rewards-possible">
                    <div className="skuup-rewards-possible-heading">
                      <SkkupIcon name="ticket" size={30} aria-hidden="true" />
                      <strong>{t.variable}</strong>
                    </div>
                    <ul className="skuup-rewards-possible-list">
                      {(selectionnee.streakPalier >= PALIER_CARTE_PREMIUM
                        ? ["30 points", "40 points", "50 points", t.contestEntry]
                        : [t.noReward, "5 points", "10 points", "15 points", t.extraCard]
                      ).map((gain) => <li key={gain}>{gain}</li>)}
                    </ul>
                  </div>
                  <div className="skuup-rewards-how">
                    <strong>{t.howTitle}</strong>
                    <p>{t.howDescription}</p>
                  </div>
                  {!selectionnee.grattee && (
                    <button
                      type="button"
                      className="skuup-button skuup-button-primary skuup-rewards-selected-action"
                      disabled={carteEnCours !== null}
                      onClick={() => setCarteModal(selectionnee)}
                    >
                      {carteEnCours === selectionnee.id ? t.opening : t.scratch}
                    </button>
                  )}
                  {disponibles.length > 1 && (
                    <nav className="skuup-rewards-card-navigation" aria-label={anglais ? "Card navigation" : "Navigation des cartes"}>
                      <button type="button" disabled={indexSelectionne <= 0} onClick={() => setSelection(disponibles[indexSelectionne - 1].id)}>
                        <span aria-hidden="true">←</span> {t.previous}
                      </button>
                      <button type="button" disabled={indexSelectionne >= disponibles.length - 1} onClick={() => setSelection(disponibles[indexSelectionne + 1].id)}>
                        {t.next} <span aria-hidden="true">→</span>
                      </button>
                    </nav>
                  )}
                </div>
              </>
            ) : (
              <div className="skuup-rewards-selected-content">
                <p className="skuup-viewer-empty mt-4">{t.selectCard}</p>
              </div>
            )}
          </CarteGlow>
          </aside>
          </div>
        </div>
      )}
      {carteModal && (
        <ScratchCardModal
          card={carteModal}
          english={anglais}
          artwork={visuelCarteRecompense(carteModal)}
          onClose={() => setCarteModal(null)}
          onPrepare={() => preparer(carteModal)}
          onReveal={() => gratter(carteModal)}
        />
      )}
    </div>
  );
}
