"use client";

/* Raffle media is provided by the API and can be remote or absent. */
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { CarteGlow } from "@/components/ui/CarteGlow";
import { ErreurApi } from "@/lib/api";
import { inscrireTirage } from "@/lib/dashboard";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { useViewerHeaderStats } from "@/components/dashboard/ViewerHeaderStats";
import { ViewerFreshnessStatus } from "@/components/dashboard/ViewerFreshnessStatus";
import { useViewerDataFreshness } from "@/components/dashboard/useViewerDataFreshness";
import { traductions, useLanguage } from "@/components/i18n/LanguageProvider";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import {
  listerTirages,
  recupererResultat,
  type ResultatTirage,
  type Tirage,
} from "@/lib/raffles";

function libelleDateInvalide(langue: "fr" | "en") {
  return langue === "fr" ? "Date indisponible" : "Date unavailable";
}

function formaterDate(date: string, langue: "fr" | "en") {
  const valeur = new Date(date);
  if (Number.isNaN(valeur.getTime())) return libelleDateInvalide(langue);
  return new Intl.DateTimeFormat(langue === "fr" ? "fr-FR" : "en-US", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(valeur);
}

function tempsRestant(date: string, langue: "fr" | "en", maintenant = Date.now()) {
  const valeur = new Date(date);
  if (Number.isNaN(valeur.getTime())) return libelleDateInvalide(langue);
  const secondes = Math.max(0, Math.floor((valeur.getTime() - maintenant) / 1000));
  const jours = Math.floor(secondes / 86400);
  const heures = Math.floor((secondes % 86400) / 3600);
  const minutes = Math.floor((secondes % 3600) / 60);
  return jours > 0 ? `${jours} j ${heures} h` : `${heures} h ${minutes} min`;
}

function delaiVisible(tirage: Tirage, langue: "fr" | "en", maintenant = Date.now()) {
  const ouverture = new Date(tirage.dateOuverture);
  const debutFutur = !Number.isNaN(ouverture.getTime()) && ouverture.getTime() > maintenant;
  const cible = debutFutur ? ouverture : new Date(tirage.dateTirage);
  if (Number.isNaN(cible.getTime())) return libelleDateInvalide(langue);
  const jourCalendrierParis = (valeur: Date) => {
    const pieces = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(valeur);
    const partie = (type: "year" | "month" | "day") => Number(pieces.find((item) => item.type === type)?.value);
    return Date.UTC(partie("year"), partie("month") - 1, partie("day")) / 86_400_000;
  };
  const jours = Math.max(0, jourCalendrierParis(cible) - jourCalendrierParis(new Date(maintenant)));
  if (langue === "en") return debutFutur ? `Starts in ${jours} day${jours === 1 ? "" : "s"}` : `Ends in ${jours} day${jours === 1 ? "" : "s"}`;
  return debutFutur ? `Début dans ${jours} jour${jours > 1 ? "s" : ""}` : `Fin dans ${jours} jour${jours > 1 ? "s" : ""}`;
}

function formaterValeurEstimee(valeur: number | null | undefined, langue: "fr" | "en") {
  if (valeur === null || valeur === undefined) return null;
  const texte = typeof valeur === "number" ? valeur.toLocaleString(langue === "fr" ? "fr-FR" : "en-US") : String(valeur);
  return `${texte.replace(/\s*€\s*$/u, "")} €`;
}

function libelleTicketsDistribues(nombre: number, langue: "fr" | "en") {
  if (langue === "en") return nombre === 1 ? "ticket distributed" : "tickets distributed";
  return nombre === 1 ? "ticket distribué" : "tickets distribués";
}

function delaiDetailVisible(tirage: Tirage, langue: "fr" | "en", maintenant = Date.now()) {
  const delai = delaiVisible(tirage, langue, maintenant);
  if (langue === "en") return delai.replace(/^(Starts|Ends) in /u, (_, mode: string) => `Draw ${mode.toLowerCase()} in `);
  return delai.replace(/^(Début|Fin) dans /u, (_, mode: string) => `${mode} du tirage : dans `);
}

function normaliserTirages(payload: unknown): Tirage[] {
  if (!Array.isArray(payload)) throw new Error("Réponse des tirages invalide.");
  return payload.map((tirage) => {
    if (!tirage || typeof tirage !== "object") throw new Error("Réponse des tirages invalide.");
    const entree = tirage as Tirage;
    return { ...entree, lots: Array.isArray(entree.lots) ? entree.lots : [] };
  });
}

export function ListeTirages({ viewer = false }: { viewer?: boolean } = {}) {
  const refreshHeaderTickets = useViewerHeaderStats()?.refreshTickets;
  const router = useRouter();
  const pathname = usePathname();
  const estDashboard = viewer || (pathname?.startsWith("/dashboard") ?? false);
  const { langue } = useLanguage();
  const langueCourante = useRef(langue);
  useEffect(() => { langueCourante.current = langue; }, [langue]);
  const t = traductions[langue].content;
  const traductionsCourantes = useRef(t);
  traductionsCourantes.current = t;
  const [tirages, setTirages] = useState<Tirage[] | null>(null);
  const [resultats, setResultats] = useState<Record<string, ResultatTirage>>({});
  const [imagesLotsIndisponibles, setImagesLotsIndisponibles] = useState<Set<string>>(() => new Set());
  const [erreursResultats, setErreursResultats] = useState<Record<string, string>>({});
  const [chargementsResultats, setChargementsResultats] = useState<Record<string, boolean>>({});
  const [inscriptions, setInscriptions] = useState<Record<string, string>>({});
  const [chargementsInscriptions, setChargementsInscriptions] = useState<Record<string, boolean>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [freshness, setFreshness] = useState<boolean | null>(null);
  const [filtre, setFiltre] = useState<"TOUS" | "OUVERT" | "CLOTURE" | "EN_ATTENTE_BEACON" | "RONDE_MANQUEE" | "TIRE">("TOUS");
  const [filtresVisibles, setFiltresVisibles] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [selection, setSelection] = useState<string | null>(null);
  const [tentative, setTentative] = useState(0);
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    const intervalle = window.setInterval(() => setMaintenant(Date.now()), 60_000);
    return () => window.clearInterval(intervalle);
  }, []);

  const chargerResultat = useCallback(async (tirage: Tirage) => {
    setChargementsResultats((courants) => ({ ...courants, [tirage.id]: true }));
    setErreursResultats((courantes) => {
      const suivantes = { ...courantes };
      delete suivantes[tirage.id];
      return suivantes;
    });
    try {
      const resultat = await recupererResultat(tirage.id);
      setResultats((courants) => ({ ...courants, [tirage.id]: resultat }));
    } catch (exception) {
      const message = exception instanceof ErreurApi ? exception.message : traductionsCourantes.current.resultUnavailable;
      setErreursResultats((courantes) => ({ ...courantes, [tirage.id]: message }));
      if (estDashboard) publierNotificationDashboard(langueCourante.current === "en" ? "Draw results" : "Résultats du tirage", message, "error");
    } finally {
      setChargementsResultats((courants) => ({ ...courants, [tirage.id]: false }));
    }
  }, [estDashboard]);

  const participer = useCallback(async (tirage: Tirage) => {
    setChargementsInscriptions((courants) => ({ ...courants, [tirage.id]: true }));
    try {
      const resultat = await inscrireTirage(tirage.id);
      setInscriptions((courantes) => ({ ...courantes, [tirage.id]: `ticket:${resultat.ticketId}` }));
      void refreshHeaderTickets?.();
      if (estDashboard) {
        publierNotificationDashboard(langue === "en" ? "Draw registration" : "Inscription au tirage", traductionsCourantes.current.participationRecorded);
      }
    } catch (exception: unknown) {
      if (exception instanceof ErreurApi && exception.statut === 401) {
        router.push("/connexion");
        return;
      }
      if (estDashboard && exception instanceof ErreurApi && exception.statut === 409) {
        setInscriptions((courantes) => ({ ...courantes, [tirage.id]: "already-registered" }));
        publierNotificationDashboard(langue === "en" ? "Draw registration" : "Inscription au tirage", langue === "en" ? "You are already registered for this draw." : "Tu es déjà inscrit à ce tirage.");
        return;
      }
      setInscriptions((courantes) => ({
        ...courantes,
        [tirage.id]: exception instanceof ErreurApi ? exception.message : traductionsCourantes.current.participationUnavailable,
      }));
      if (estDashboard) {
        const message = exception instanceof ErreurApi ? exception.message : traductionsCourantes.current.participationUnavailable;
        publierNotificationDashboard(langue === "en" ? "Draw registration" : "Inscription au tirage", message, "error");
      }
    } finally {
      setChargementsInscriptions((courants) => ({ ...courants, [tirage.id]: false }));
    }
  }, [estDashboard, langue, refreshHeaderTickets, router]);

  const actualiserTirages = useCallback(async () => {
    try {
      const liste = normaliserTirages(await listerTirages());
      setTirages(liste);
      setSelection((courante) => courante && liste.some((item) => item.id === courante) ? courante : liste[0]?.id ?? null);
      setErreur(null);
      setFreshness(true);
      return true;
    } catch (exception: unknown) {
      setFreshness(false);
      const message = exception instanceof ErreurApi ? exception.message : traductionsCourantes.current.raffleLoadError;
      setErreur(message);
      if (estDashboard) publierNotificationDashboard(langue === "en" ? "Draws" : "Tirages", message, "error");
      return false;
    }
  }, [estDashboard, langue]);
  const { refreshNow } = useViewerDataFreshness(actualiserTirages, { enabled: estDashboard });

  useEffect(() => {
    if (estDashboard) return;
    let annule = false;

    listerTirages()
      .then(async (payload) => {
        if (annule) return;
        const liste = normaliserTirages(payload);
        setTirages(liste);
        setSelection((courante) => courante && liste.some((item) => item.id === courante) ? courante : liste[0]?.id ?? null);
        const publies = liste.filter((tirage) => tirage.statut === "TIRE");
        await Promise.all(publies.map((tirage) => chargerResultat(tirage)));
      })
      .catch((exception: unknown) => {
        if (!annule) {
          setErreur(
            exception instanceof ErreurApi
              ? exception.message
              : traductionsCourantes.current.raffleLoadError,
          );
        }
      });

    return () => {
      annule = true;
    };
  }, [chargerResultat, estDashboard, tentative]);

  useEffect(() => {
    if (!estDashboard || !tirages) return;
    const termeActuel = recherche.trim().toLocaleLowerCase();
    const tiragesVisibles = tirages.filter((tirage) =>
      (filtre === "TOUS" || tirage.statut === filtre) &&
      (!termeActuel || `${tirage.titre} ${tirage.description ?? ""}`.toLocaleLowerCase().includes(termeActuel)),
    );
    const tirageSelectionne = tiragesVisibles.find((tirage) => tirage.id === selection) ?? tiragesVisibles[0];
    if (!tirageSelectionne || tirageSelectionne.statut !== "TIRE") return;
    if (resultats[tirageSelectionne.id] || erreursResultats[tirageSelectionne.id] || chargementsResultats[tirageSelectionne.id]) return;
    void chargerResultat(tirageSelectionne);
  }, [chargerResultat, chargementsResultats, erreursResultats, estDashboard, filtre, recherche, resultats, selection, tirages]);

  if (erreur) {
    return <section className="skuup-viewer-error" aria-labelledby="raffles-error-title">{estDashboard && <ViewerFreshnessStatus fresh={freshness} english={langue === "en"} />}<SkkupIcon name="gift" size={28} /><div><h2 id="raffles-error-title">{t.raffleUnavailable}</h2><p role="alert">{erreur}</p></div><button type="button" className="skuup-button skuup-button-outline" onClick={() => { setErreur(null); setTirages(null); if (estDashboard) void refreshNow(); else setTentative((value) => value + 1); }}>{t.retry}</button></section>;
  }
  if (tirages === null) {
    return <section className="skuup-raffles-workspace skuup-raffles-loading" aria-label={t.loading} aria-busy="true" role="status">
      <div className="skuup-raffles-toolbar skuup-loading-block"><div className="skuup-raffles-toolbar-row"><span className="skuup-loading-line skuup-loading-line-wide" /><span className="skuup-loading-line skuup-loading-line-tabs" /></div></div>
      <div className="skuup-raffles-master-detail"><div className="skuup-raffles-list skuup-loading-list"><span /><span /><span /></div><CarteGlow className="skuup-raffle-detail skuup-loading-detail"><span className="skuup-loading-line skuup-loading-line-short" /><span className="skuup-loading-line skuup-loading-line-title" /><span className="skuup-loading-line skuup-loading-line-body" /><span className="skuup-loading-line skuup-loading-line-body" /></CarteGlow></div>
    </section>;
  }
  if (tirages.length === 0 && !estDashboard) {
    return <section aria-label={t.availableRaffles} className="skuup-raffles-workspace skuup-raffles-empty-workspace"><div className="skuup-raffles-toolbar"><div className="skuup-raffles-toolbar-row"><label className="skuup-raffles-search">{t.searchLabel}<input aria-label={t.searchRaffle} value={recherche} onChange={(event) => setRecherche(event.target.value)} placeholder={`${t.searchRaffle}…`} /></label><div role="group" aria-label={t.raffleStatus} className="skuup-raffles-tabs">{([['TOUS', t.all], ['OUVERT', t.open], ['CLOTURE', t.closed], ['EN_ATTENTE_BEACON', langue === "en" ? "Waiting for beacon" : "En attente du beacon"], ['RONDE_MANQUEE', langue === "en" ? "Scheduled round missed" : "Ronde prévue manquée"], ['TIRE', t.published]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={filtre === value} className={filtre === value ? "is-active" : ""} onClick={() => setFiltre(value)}>{label}<span>0</span></button>)}</div></div></div><CarteGlow className="skuup-raffles-empty"><SkkupIcon name="gift" size={34} /><div><strong>{t.noDraws}</strong><p>{t.emptyRafflesDescription}</p></div><Link className="skuup-button skuup-button-outline" href="/reglement">{t.readRules}</Link></CarteGlow></section>;
  }

  const terme = recherche.trim().toLocaleLowerCase();
  const visibles = tirages.filter((tirage) => (filtre === "TOUS" || tirage.statut === filtre) && (!terme || `${tirage.titre} ${tirage.description ?? ""}`.toLocaleLowerCase().includes(terme)));
  const selectionne = visibles.find((tirage) => tirage.id === selection) ?? visibles[0] ?? null;
  const optionsFiltre = viewer
    ? ([
        ["TOUS", t.all],
        ["OUVERT", t.open],
        ["CLOTURE", t.closed],
        ["TIRE", t.published],
      ] as const)
    : ([
        ["TOUS", t.all],
        ["OUVERT", t.open],
        ["CLOTURE", t.closed],
        ["EN_ATTENTE_BEACON", langue === "en" ? "Waiting for beacon" : "En attente du beacon"],
        ["RONDE_MANQUEE", langue === "en" ? "Scheduled round missed" : "Ronde prévue manquée"],
        ["TIRE", t.published],
      ] as const);

  const libelleStatut = (statut: Tirage["statut"]) => statut === "OUVERT" ? t.open : statut === "CLOTURE" ? t.closed : statut === "EN_ATTENTE_BEACON" ? (langue === "en" ? "Waiting for beacon" : "En attente du beacon") : statut === "RONDE_MANQUEE" ? (langue === "en" ? "Scheduled round missed" : "Ronde prévue manquée") : t.published;
  const classeStatut = (statut: Tirage["statut"]) => statut === "EN_ATTENTE_BEACON" ? "beacon-pending" : statut === "RONDE_MANQUEE" ? "beacon-missed" : statut.toLowerCase();

  return (
    <section aria-label={t.availableRaffles} className="skuup-raffles-workspace">
      {estDashboard && <ViewerFreshnessStatus fresh={freshness} english={langue === "en"} />}
      <div className="skuup-raffles-master-detail">
        <div className="skuup-raffles-list-column">
          <header className="skuup-raffles-list-heading"><h2>{langue === "en" ? "Draw list" : "Liste de tirages"}</h2><p>{langue === "en" ? "Find current and upcoming draws here." : "Retrouve ici les tirages en cours et à venir."}</p></header>
          <div className="skuup-raffles-toolbar">
            <div className="skuup-raffles-toolbar-row">
              <div className="skuup-raffles-search-row">
                <label className="skuup-raffles-search"><span className="skuup-sr-only">{t.searchLabel}</span><SkkupIcon name="magnifier" size={20} aria-hidden="true" /><input aria-label={t.searchRaffle} value={recherche} onChange={(event) => setRecherche(event.target.value)} placeholder={`${t.searchRaffle}…`} /></label>
                <button className="skuup-raffles-filter-toggle" type="button" aria-label={t.raffleStatus} aria-expanded={filtresVisibles} aria-controls="raffle-status-tabs" onClick={() => setFiltresVisibles((visible) => !visible)}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="1.7" fill="currentColor"/><circle cx="15" cy="12" r="1.7" fill="currentColor"/><circle cx="8" cy="18" r="1.7" fill="currentColor"/></svg>
                </button>
              </div>
              <div id="raffle-status-tabs" role="group" aria-label={t.raffleStatus} className={`skuup-raffles-tabs${filtresVisibles ? "" : " is-collapsed"}`}>
              {optionsFiltre.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filtre === value} className={filtre === value ? "is-active" : ""} onClick={() => setFiltre(value)}>{label}<span>{value === "TOUS" ? tirages.length : tirages.filter((item) => item.statut === value).length}</span></button>
              ))}
              </div>
            </div>
          </div>
          <div className="skuup-raffles-list" aria-label={t.raffleList} aria-live="polite">
          <span className="skuup-sr-only">{visibles.length} {visibles.length === 1 ? t.result : t.results}</span>
          {visibles.map((tirage) => (
            <button key={tirage.id} type="button" className={`skuup-raffle-list-item ${tirage.id === selectionne?.id ? "is-selected" : ""}`} onClick={() => setSelection(tirage.id)} aria-pressed={tirage.id === selectionne?.id} aria-controls={`raffle-detail-${tirage.id}`}>
              {estDashboard ? (
                <>
                  <SkkupIcon name="ticket" size={42} className="skuup-raffle-viewer-ticket" aria-hidden="true" />
                  <span className="skuup-raffle-card-body">
                    <strong className="skuup-raffle-card-title">{tirage.titre}</strong>
                    <span className="skuup-raffle-card-status-line">
                      <span className={`skuup-raffle-status skuup-raffle-status-${classeStatut(tirage.statut)}`}>{libelleStatut(tirage.statut)}</span>
                      <span
                        className="skuup-raffle-countdown"
                        role="status"
                        aria-live="polite"
                        aria-atomic="true"
                        aria-label={tirage.statut === "OUVERT" ? t.remainingTime : t.drawDate}
                      >
                        {tirage.statut === "OUVERT" ? delaiVisible(tirage, langue, maintenant) : formaterDate(tirage.dateTirage, langue)}
                      </span>
                    </span>
                    {tirage.lots.length > 0 && <span className="skuup-raffle-card-prize">{tirage.lots.slice(0, 2).map((lot) => lot.nom).join(" · ")}</span>}
                    {tirage.description && <span className="skuup-raffle-card-description">{tirage.description}</span>}
                    <span className="skuup-raffle-card-meta"><span>{tirage.lots.length} {tirage.lots.length > 1 ? t.lots : t.lot}</span><span>{tirage.ticketsDistribues} {tirage.ticketsDistribues > 1 ? t.tickets : t.ticket} {t.ticketsDistributed}</span></span>
                  </span>
                </>
              ) : (
                <>
                  <span className="skuup-raffle-card-media">
                    {tirage.lots[0]?.imageUrl && !imagesLotsIndisponibles.has(tirage.lots[0].imageUrl) ? <img src={tirage.lots[0].imageUrl} alt="" onError={() => setImagesLotsIndisponibles((current) => new Set(current).add(tirage.lots[0].imageUrl!))} /> : <SkkupIcon name="ticket" size={34} aria-hidden="true" />}
                    <span className={`skuup-raffle-status skuup-raffle-status-${classeStatut(tirage.statut)}`}>{libelleStatut(tirage.statut)}</span>
                    <span
                      className="skuup-raffle-countdown"
                      role="status"
                      aria-live="polite"
                      aria-atomic="true"
                      aria-label={tirage.statut === "OUVERT" ? t.remainingTime : t.drawDate}
                    >
                      <SkkupIcon name="timer" size={14} aria-hidden="true" />
                      {tirage.statut === "OUVERT" ? tempsRestant(tirage.dateTirage, langue, maintenant) : formaterDate(tirage.dateTirage, langue)}
                    </span>
                  </span>
                  <span className="skuup-raffle-card-body"><strong>{tirage.titre}</strong>{tirage.description && <span>{tirage.description}</span>}<span className="skuup-raffle-card-meta"><span>{tirage.lots.length} {tirage.lots.length > 1 ? t.lots : t.lot}</span><span>{tirage.ticketsDistribues} {tirage.ticketsDistribues > 1 ? t.tickets : t.ticket} {t.ticketsDistributed}</span></span>{tirage.lots.length > 0 && <span className="skuup-raffle-card-prize">{tirage.lots.slice(0, 2).map((lot) => lot.nom).join(" · ")}</span>}</span>
                </>
              )}
            </button>
          ))}
          {visibles.length === 0 && <div className="skuup-viewer-empty skuup-raffles-list-empty" role="status"><strong>{tirages.length === 0 ? t.noDraws : t.noMatchingRaffles}</strong>{tirages.length === 0 && <p>{t.emptyRafflesDescription}</p>}</div>}
          </div>
        </div>
        {!selectionne && estDashboard && <CarteGlow className="skuup-raffle-detail skuup-raffle-detail-empty" role="status"><div><strong>{tirages.length === 0 ? t.noDraws : t.noMatchingRaffles}</strong>{tirages.length === 0 && <><p>{t.emptyRafflesDescription}</p><Link className="skuup-button skuup-button-outline" href="/reglement">{t.readRules}</Link></>}</div></CarteGlow>}
        {selectionne && <CarteGlow id={`raffle-detail-${selectionne.id}`} className="skuup-raffle-detail" aria-labelledby={`raffle-detail-title-${selectionne.id}`} aria-live="polite">
          <div className="skuup-raffle-detail-hero">{selectionne.lots[0]?.imageUrl && !imagesLotsIndisponibles.has(selectionne.lots[0].imageUrl) ? <div className="skuup-raffle-art" aria-hidden="true"><img src={selectionne.lots[0].imageUrl} alt="" onError={() => setImagesLotsIndisponibles((current) => new Set(current).add(selectionne.lots[0].imageUrl!))} /></div> : estDashboard ? <div className="skuup-raffle-art skuup-raffle-art-ticket" aria-hidden="true"><SkkupIcon name="ticket" size={112} /></div> : <div className="skuup-raffle-art" aria-hidden="true"><SkkupIcon name="ticket" size={36} /></div>}<div><h2 id={`raffle-detail-title-${selectionne.id}`}>{selectionne.titre}</h2><p className={selectionne.statut === "EN_ATTENTE_BEACON" ? "skuup-raffle-open-status is-beacon-pending" : selectionne.statut === "RONDE_MANQUEE" ? "skuup-raffle-open-status is-beacon-missed" : "skuup-raffle-open-status"}><span aria-hidden="true" />{libelleStatut(selectionne.statut)}</p><p className="skuup-raffle-detail-date">{selectionne.statut === "OUVERT" ? delaiDetailVisible(selectionne, langue, maintenant) : `${t.planned} ${formaterDate(selectionne.dateTirage, langue)}`}</p></div></div>
          {selectionne.description && <p className="skuup-raffle-description">{selectionne.description}</p>}
          {estDashboard ? (
            <div className="skuup-raffle-summary skuup-raffle-summary-dashboard skuup-viewer-kpi-strip" role="group" aria-label={langue === "en" ? "Draw summary" : "Résumé du tirage"}>
              <div className="skuup-viewer-kpi-segment"><span className="skuup-raffle-summary-icon skuup-viewer-kpi-icon" aria-hidden="true"><SkkupIcon name="gift" size={38} /></span><span className="skuup-raffle-summary-copy skuup-viewer-kpi-copy"><span>{selectionne.lots.length > 1 ? t.lots : t.lot} {t.lotsToWin}</span><strong>{selectionne.lots.length}</strong></span></div>
              <div className="skuup-viewer-kpi-segment"><span className="skuup-raffle-summary-icon skuup-viewer-kpi-icon" aria-hidden="true"><SkkupIcon name="ticket" size={38} /></span><span className="skuup-raffle-summary-copy skuup-viewer-kpi-copy"><span>{libelleTicketsDistribues(selectionne.ticketsDistribues, langue)}</span><strong>{selectionne.ticketsDistribues}</strong></span></div>
              {selectionne.statut === "OUVERT" && <div className="skuup-viewer-kpi-segment" role="status" aria-live="polite" aria-atomic="true" aria-label={t.remainingTime}><span className="skuup-raffle-summary-icon skuup-viewer-kpi-icon" aria-hidden="true"><SkkupIcon name="timer" size={38} /></span><span className="skuup-raffle-summary-copy skuup-viewer-kpi-copy"><span>{t.beforeDraw}</span><strong>{tempsRestant(selectionne.dateTirage, langue, maintenant)}</strong></span></div>}
            </div>
          ) : (
            <div className="skuup-raffle-summary" aria-label={t.raffleList}><div><span className="skuup-raffle-summary-icon" aria-hidden="true"><SkkupIcon name="gift" size={18} /></span><strong>{selectionne.lots.length}</strong><small>{selectionne.lots.length > 1 ? t.lots : t.lot} {t.lotsToWin}</small></div><div><span className="skuup-raffle-summary-icon" aria-hidden="true"><SkkupIcon name="ticket" size={18} /></span><strong>{selectionne.ticketsDistribues}</strong><small>{selectionne.ticketsDistribues > 1 ? t.tickets : t.ticket} {t.ticketsDistributed}</small></div>{selectionne.statut === "OUVERT" && <div role="status" aria-live="polite" aria-atomic="true" aria-label={t.remainingTime}><span className="skuup-raffle-summary-icon" aria-hidden="true"><SkkupIcon name="timer" size={18} /></span><strong>{tempsRestant(selectionne.dateTirage, langue, maintenant)}</strong><small>{t.beforeDraw}</small></div>}</div>
          )}
          <dl className="skuup-raffle-meta"><div><dt>{t.opening}</dt><dd>{formaterDate(selectionne.dateOuverture, langue)}</dd></div><div><dt>{t.draw}</dt><dd>{formaterDate(selectionne.dateTirage, langue)}</dd></div></dl>
          <div className="skuup-raffle-prizes"><h3>{estDashboard ? (langue === "en" ? "Draw prizes" : "Lots du tirage") : t.prizes}</h3>{estDashboard && <p>{langue === "en" ? "Prizes to win in this draw." : "Lots à remporter lors de ce tirage."}</p>}<ul>{selectionne.lots.map((lot) => <li key={lot.id}>{lot.imageUrl && !imagesLotsIndisponibles.has(lot.imageUrl) ? <img src={lot.imageUrl} alt={t.prizeIllustration(lot.nom)} onError={() => setImagesLotsIndisponibles((current) => new Set(current).add(lot.imageUrl!))} /> : <SkkupIcon name="gift" size={estDashboard ? 48 : 18} className={estDashboard ? "skuup-raffle-prize-gift" : ""} aria-hidden="true" />}{estDashboard ? <span className="skuup-raffle-prize-content"><strong>{lot.quantite} × {lot.nom}</strong><span className="skuup-raffle-prize-facts">{lot.fournisseur && <small>{lot.fournisseur}</small>}{formaterValeurEstimee(lot.valeurEstimee, langue) && <small>{formaterValeurEstimee(lot.valeurEstimee, langue)}</small>}</span></span> : <span><strong>{lot.quantite} × {lot.nom}</strong>{lot.fournisseur && <small>{lot.fournisseur}</small>}{formaterValeurEstimee(lot.valeurEstimee, langue) && <small>{formaterValeurEstimee(lot.valeurEstimee, langue)}</small>}</span>}</li>)}</ul>{selectionne.lots.length === 0 && <p className="skuup-viewer-empty">{t.noPublishedPrizes}</p>}</div>
          {selectionne.statut === "EN_ATTENTE_BEACON" && <section className="skuup-raffle-result skuup-raffle-beacon-pending" role="status">
            <h3>{langue === "en" ? "Draw result pending" : "Résultat du tirage en attente"}</h3>
            <p>{langue === "en" ? "Entries are frozen. The result is waiting for verification of the scheduled drand beacon." : "Les participations sont figées. Le résultat est en attente de vérification du beacon drand prévu."}</p>
            <p>{langue === "en" ? `Scheduled round: ${selectionne.drandRound ?? "recorded round"}${selectionne.drandScheduledAt ? ` · ${formaterDate(selectionne.drandScheduledAt, langue)}` : ""}. No winner is published before verification.` : `Ronde prévue : ${selectionne.drandRound ?? "ronde enregistrée"}${selectionne.drandScheduledAt ? ` · ${formaterDate(selectionne.drandScheduledAt, langue)}` : ""}. Aucun gagnant n’est publié avant la vérification.`}</p>
          </section>}
          {selectionne.statut === "RONDE_MANQUEE" && <section className="skuup-raffle-result skuup-raffle-beacon-missed" role="status">
            <h3>{langue === "en" ? "Scheduled round missed" : "Ronde prévue manquée"}</h3>
            <p>{langue === "en" ? "No winner has been published for this draw." : "Aucun gagnant n’a été publié pour ce tirage."}</p>
          </section>}
          {selectionne.statut === "OUVERT" && <div className="skuup-raffle-action">{estDashboard && <header><h3>{langue === "en" ? "Join the draw" : "Participer au tirage"}</h3><p>{langue === "en" ? "Try your luck and win this prize." : "Tente ta chance pour remporter ce lot."}</p></header>}{inscriptions[selectionne.id]?.startsWith("ticket:") ? estDashboard ? null : <p role="status" className="skuup-viewer-status">{t.participationRecorded}</p> : inscriptions[selectionne.id] === "already-registered" && estDashboard ? null : inscriptions[selectionne.id] ? <p role="alert" className="skuup-viewer-error">{inscriptions[selectionne.id]}</p> : <button type="button" className="skuup-button skuup-button-primary" disabled={chargementsInscriptions[selectionne.id] === true} onClick={() => void participer(selectionne)}>{estDashboard && <SkkupIcon name="play" size={31} loading="eager" />}{chargementsInscriptions[selectionne.id] ? t.participating : estDashboard ? (langue === "en" ? "Participate" : "Participer") : t.participate}</button>}</div>}
          {selectionne.statut === "TIRE" && <div className="skuup-raffle-result"><h3>{t.winners}</h3>{chargementsResultats[selectionne.id] ? <p role="status">{t.loading}</p> : erreursResultats[selectionne.id] ? <div><p role="alert">{erreursResultats[selectionne.id]}</p><button className="skuup-button skuup-button-outline" type="button" onClick={() => void chargerResultat(selectionne)}>{t.retry}</button></div> : !resultats[selectionne.id] ? <p role="status">{t.loading}</p> : resultats[selectionne.id].gagnants.length === 0 ? <p className="skuup-viewer-empty">{t.noWinners}</p> : <ul>{resultats[selectionne.id].gagnants.map((gagnant) => <li key={gagnant.ticketId}><strong>{gagnant.pseudo ?? (langue === "en" ? "Anonymous winner" : "Gagnant anonymisé")}</strong><span>{gagnant.lotNom}</span></li>)}</ul>}</div>}
        </CarteGlow>}
      </div>
    </section>
  );
}
