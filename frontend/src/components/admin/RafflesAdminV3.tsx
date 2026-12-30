"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  executerTirage,
  cloturerRemiseGagnant,
  creerTirage,
  modifierTirage,
  historiqueTirage,
  listerTiragesAdmin,
  type TirageAdmin,
  type TirageAdminInput,
} from "@/lib/admin";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { Shell } from "@/components/admin/AdminSectionPage";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useAdminDialog } from "@/components/admin/useAdminDialog";

const formatDate = (value: string, langue: "fr" | "en") => {
  const formatted = new Date(value).toLocaleString(langue === "en" ? "en-US" : "fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return langue === "fr" ? formatted.replace(", ", " à ") : formatted;
};
const statusLabel = (status: string, langue: "fr" | "en") =>
  (
    ({
      OUVERT: langue === "en" ? "Open" : "Ouvert",
      CLOTURE: langue === "en" ? "Closed" : "Clôturé",
      EN_ATTENTE_BEACON: langue === "en" ? "Waiting for beacon" : "En attente du beacon",
      RONDE_MANQUEE: langue === "en" ? "Scheduled round missed" : "Ronde prévue manquée",
      TIRE: langue === "en" ? "Result published" : "Résultat publié",
    }) as Record<string, string>
  )[status] ?? status;
const statusTone = (status: string) =>
  status === "OUVERT" ? "open" : status === "TIRE" ? "published" : status === "EN_ATTENTE_BEACON" ? "beacon-pending" : status === "RONDE_MANQUEE" ? "beacon-missed" : "closed";

const copy = {
  fr: {
    control: "Centre de pilotage",
    title: "Tirages",
    description: "Consultez les tirages, leurs lots, dates et participations, puis vérifiez les prérequis avant exécution.",
    loading: "Chargement des tirages",
    loadingDescription: "Les données opérationnelles sont récupérées depuis l’API.",
    empty: "Aucun tirage à piloter",
    emptyDescription: "L’API n’a renvoyé aucun tirage. Aucun lot, compteur ou statut n’est simulé.",
    operations: "Opérations",
    searchLabel: "Rechercher un tirage",
    searchPlaceholder: "Titre ou description",
    all: "Tous",
    inProgress: "En cours",
    scheduled: "Planifiés",
    closed: "Clôturés",
    drawn: "Tirés",
    period: "Période",
    allPeriods: "Toutes les périodes",
    filterLabel: "Filtrer les tirages par statut",
    scrollHint: "Faites défiler le tableau horizontalement pour voir toutes les colonnes.",
    noMatch: "Aucun tirage ne correspond aux filtres.",
    manageKicker: "Tirages · Gérer un tirage",
    closeDetail: "Fermer le détail du tirage",
    opened: "Ouvert le",
    seeAnnouncement: "Voir l’annonce",
    mainPrize: "Lot principal",
    noImage: "Image du lot non fournie",
    noPrize: "Lot non renseigné",
    lots: "lot",
    lotsPlural: "lots",
    noDescription: "Aucune description fournie par l’API.",
    estimatedValue: "Valeur estimée",
    quantity: "Quantité",
    supplier: "Fournisseur",
    participationPeriod: "Période de participation",
    drawDates: "Dates du tirage",
    start: "Début",
    draw: "Tirage",
    entries: "Participations",
    validatedEntries: "participations validées",
    associatedLots: "lots associés",
    publishedWinners: "gagnants publiés",
    eligibility: "Éligibilité",
    configuredRules: "Règles configurées",
    apiData: "Données API",
    datesConfigured: "Dates configurées",
    linkedPrizes: "Lots associés",
    openContract: "Contrat ouvert",
    noLinkedPrizes: "Aucun lot associé au contrat.",
    progress: "Avancement du tirage",
    preparation: "Préparation",
    checks: "Vérifications",
    prerequisite: "préalables",
    prepare: "Préparer",
    manage: "Gérer",
    drawResults: "Tirage et résultats",
    stepVerify: "Étape 1 · Vérifier le tirage",
    stepDescription: "La graine est créée par le serveur. La ronde drand et l’empreinte des participants sont publiées avant le tirage.",
    seedCommitment: "Engagement SHA-256 du serveur",
    drandNetwork: "Chaîne drand",
    drandRound: "Ronde préengagée",
    drandScheduled: "Heure prévue de la ronde",
    participantSnapshot: "Instantané des participants",
    participantFreezePending: "En attente de la clôture des participations",
    participantsFrozen: "Participants figés",
    participantHash: "Empreinte des participants",
    participantCount: "Participants",
    beaconValue: "Randomness drand vérifiée",
    beaconSignature: "Signature du beacon",
    algorithmVersion: "Version de l’algorithme",
    serverSeedReveal: "Graine serveur révélée après le tirage",
    legacyProtocol: "Ancien tirage · preuve drand indisponible",
    protocolWaiting: "Protocole serveur en préparation",
    protocolFrozen: "Participants figés · attente de la ronde drand",
    protocolPendingBeacon: "Participations figées. Résultat en attente de vérification du beacon drand prévu.",
    protocolMissed: "Ronde drand prévue manquée. Aucun gagnant n’a été publié.",
    protocolVerified: "Preuves du tirage disponibles",
    execute: "Exécuter le tirage vérifié",
    notExecutable: "Tirage non exécutable",
    validationPoints: "Points de validation à corriger",
    traceability: "Traçabilité",
    drawLog: "Journal du tirage",
    historyLoading: "Chargement de l’historique…",
    verifiableExecution: "Exécution vérifiable",
    noHistory: "Aucune exécution enregistrée dans l’historique API.",
    confirm: (name: string) => `Exécuter le tirage « ${name} » avec la ronde déjà engagée ?`,
    confirmTitle: "Confirmer l’exécution du tirage",
    confirmHelp: "Le serveur vérifie la signature de la ronde prévue. Aucune graine ni entropie n’est saisie ici.",
    cancel: "Annuler",
    confirmAction: "Confirmer l’exécution",
    success: (hash?: string) => `Tirage exécuté${hash ? ` · hash ${hash}` : ""}.`,
    loadError: "Impossible de charger les tirages.",
    executeError: "La ronde engagée n’est pas encore vérifiable. Le tirage reste en attente.",
    permissions: "L’exécution est réservée aux tirages ouverts et aux comptes autorisés.",
    locale: "fr-FR",
  },
  en: {
    control: "Control centre",
    title: "Draws",
    description: "Review draws, their prizes, dates and entries, then check prerequisites before execution.",
    loading: "Loading draws",
    loadingDescription: "Operational data is retrieved from the API.",
    empty: "No draw to manage",
    emptyDescription: "The API returned no draw. No prize, counter or status is simulated.",
    operations: "Operations",
    searchLabel: "Search draws",
    searchPlaceholder: "Title or description",
    all: "All",
    inProgress: "In progress",
    scheduled: "Scheduled",
    closed: "Closed",
    drawn: "Drawn",
    period: "Period",
    allPeriods: "All periods",
    filterLabel: "Filter draws by status",
    scrollHint: "Scroll the table horizontally to view all columns.",
    noMatch: "No draw matches these filters.",
    manageKicker: "Draws · Manage a draw",
    closeDetail: "Close draw details",
    opened: "Opened on",
    seeAnnouncement: "View announcement",
    mainPrize: "Main prize",
    noImage: "Prize image not provided",
    noPrize: "Prize not provided",
    lots: "prize",
    lotsPlural: "prizes",
    noDescription: "No description provided by the API.",
    estimatedValue: "Estimated value",
    quantity: "Quantity",
    supplier: "Supplier",
    participationPeriod: "Entry period",
    drawDates: "Draw dates",
    start: "Start",
    draw: "Draw",
    entries: "Entries",
    validatedEntries: "validated entries",
    associatedLots: "associated prizes",
    publishedWinners: "published winners",
    eligibility: "Eligibility",
    configuredRules: "Configured rules",
    apiData: "API data",
    datesConfigured: "Dates configured",
    linkedPrizes: "Linked prizes",
    openContract: "Open contract",
    noLinkedPrizes: "No prize is linked in the contract.",
    progress: "Draw progress",
    preparation: "Preparation",
    checks: "Checks",
    prerequisite: "prerequisites",
    prepare: "Prepare",
    manage: "Manage",
    drawResults: "Draw and results",
    stepVerify: "Step 1 · Verify the draw",
    stepDescription: "The server creates the seed. The drand round and participant fingerprint are published before the draw.",
    seedCommitment: "Server SHA-256 commitment",
    drandNetwork: "drand chain",
    drandRound: "Committed round",
    drandScheduled: "Expected round time",
    participantSnapshot: "Participant snapshot",
    participantFreezePending: "Waiting for entries to close",
    participantsFrozen: "Participants frozen",
    participantHash: "Participant fingerprint",
    participantCount: "Participants",
    beaconValue: "Verified drand randomness",
    beaconSignature: "Beacon signature",
    algorithmVersion: "Algorithm version",
    serverSeedReveal: "Server seed revealed after the draw",
    legacyProtocol: "Legacy draw · no drand proof",
    protocolWaiting: "Server protocol is being prepared",
    protocolFrozen: "Participants frozen · waiting for the drand round",
    protocolPendingBeacon: "Entries are frozen. The result is waiting for verification of the scheduled drand beacon.",
    protocolMissed: "The scheduled drand round was missed. No winner has been published.",
    protocolVerified: "Draw proofs are available",
    execute: "Execute verified draw",
    notExecutable: "Draw unavailable",
    validationPoints: "Validation points to fix",
    traceability: "Traceability",
    drawLog: "Draw log",
    noHistory: "No execution is recorded in the API history.",
    historyLoading: "Loading history…",
    verifiableExecution: "Verifiable execution",
    confirm: (name: string) => `Run draw “${name}” with its precommitted round?`,
    confirmTitle: "Confirm draw execution",
    confirmHelp: "The server verifies the scheduled round signature. No seed or entropy is entered here.",
    cancel: "Cancel",
    confirmAction: "Confirm execution",
    success: (hash?: string) => `Draw executed${hash ? ` · hash ${hash}` : ""}.`,
    loadError: "Unable to load draws.",
    executeError: "The committed round is not verifiable yet. The draw remains pending.",
    permissions: "Execution is limited to open draws and authorised accounts.",
    locale: "en-US",
  },
} as const;

export function RafflesAdminV3() {
  const { langue } = useLanguage();
  const t = copy[langue];
  const [items, setItems] = useState<TirageAdmin[]>([]);
  const [clockNow, setClockNow] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const detailDialogRef = useAdminDialog<HTMLDivElement>(detailOpen, () => setDetailOpen(false));
  const detailReturnTriggerRef = useRef<HTMLElement | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const createDialogRef = useAdminDialog<HTMLElement>(createOpen, () => setCreateOpen(false));
  const [creating, setCreating] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const editDialogRef = useAdminDialog<HTMLElement>(editOpen, () => setEditOpen(false));
  const editReturnTargetRef = useRef<HTMLElement | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({ titre: "", description: "", dateTirage: "", lots: [] as Array<{ nom: string; valeurEstimee: string; quantite: number; fournisseur: string; sponsorId?: string | null; imageUrl?: string | null }> });
  const [createForm, setCreateForm] = useState<TirageAdminInput>({
    titre: "", description: "", dateOuverture: "", dateTirage: "",
    lots: [{ nom: "", valeurEstimee: "", quantite: 1, fournisseur: "" }],
  });
  const [history, setHistory] = useState<
    Awaited<ReturnType<typeof historiqueTirage>>
  >([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("TOUS");
  const [period, setPeriod] = useState("");
  const [drawTarget, setDrawTarget] = useState<{ id: string; title: string } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [closingWinnerId, setClosingWinnerId] = useState<string | null>(null);
  const [deliveryTarget, setDeliveryTarget] = useState<{ id: string; lotNom: string } | null>(null);
  const drawDialogRef = useAdminDialog<HTMLElement>(Boolean(drawTarget), () => !drawing && setDrawTarget(null));
  const deliveryDialogRef = useAdminDialog<HTMLElement>(Boolean(deliveryTarget), () => !closingWinnerId && setDeliveryTarget(null));

  useEffect(() => {
    if (editOpen || !editReturnTargetRef.current) return;
    const target = editReturnTargetRef.current;
    editReturnTargetRef.current = null;
    if (target.isConnected) target.focus({ preventScroll: true });
  }, [editOpen]);
  const selected =
    items.find((item) => item.id === selectedId) ?? items[0] ?? null;
  const visible = useMemo(
    () =>
      items.filter((item) => {
        const locale = langue === "en" ? "en-US" : "fr-FR";
        const matchesQuery = !query.trim() || `${item.titre} ${item.description}`
          .toLocaleLowerCase(locale)
          .includes(query.trim().toLocaleLowerCase(locale));
        const matchesPeriod = !period || [item.dateOuverture, item.dateTirage]
          .some((value) => value?.startsWith(period));
        const openingTime = new Date(item.dateOuverture).getTime();
        const matchesStatus = statusFilter === "TOUS" ||
          (statusFilter === "EN_COURS" && item.statut === "OUVERT" && clockNow !== null && openingTime <= clockNow) ||
          (statusFilter === "PLANIFIE" && item.statut === "OUVERT" && clockNow !== null && openingTime > clockNow) ||
          (statusFilter === "BEACON" && item.statut === "EN_ATTENTE_BEACON") ||
          (statusFilter === "MISSED" && item.statut === "RONDE_MANQUEE") ||
          (statusFilter === "CLOTURE" && item.statut === "CLOTURE") ||
          (statusFilter === "TIRE" && item.statut === "TIRE");
        return matchesQuery && matchesPeriod && matchesStatus;
      }),
    [clockNow, items, langue, period, query, statusFilter],
  );
  const rafflePeriods = useMemo(() => Array.from(new Set(items.flatMap((item) =>
    [item.dateOuverture, item.dateTirage].filter(Boolean).map((value) => value.slice(0, 7)),
  ))).sort(), [items]);
  const raffleStatusFilters = [
    { value: "TOUS", label: t.all },
    { value: "EN_COURS", label: t.inProgress },
    { value: "PLANIFIE", label: t.scheduled },
    { value: "BEACON", label: langue === "en" ? "Waiting for beacon" : "En attente du beacon" },
    { value: "MISSED", label: langue === "en" ? "Scheduled round missed" : "Ronde prévue manquée" },
    { value: "CLOTURE", label: t.closed },
    { value: "TIRE", label: t.drawn },
  ] as const;
  const checks = selected
    ? [
        {
          label: t.datesConfigured,
          ready: Boolean(selected.dateOuverture && selected.dateTirage),
        },
        { label: t.linkedPrizes, ready: selected.lots.length > 0 },
        { label: t.openContract, ready: selected.statut === "OUVERT" },
      ]
    : [];
  const completion = checks.length
    ? Math.round(
        (checks.filter((check) => check.ready).length / checks.length) * 100,
      )
    : 0;

  useEffect(() => {
    const updateClock = () => setClockNow(Date.now());
    updateClock();
    const interval = window.setInterval(updateClock, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    void listerTiragesAdmin()
      .then((loaded) => {
        setItems(loaded);
        setSelectedId(loaded[0]?.id ?? null);
        setDataLoaded(true);
      })
      .catch(() => {
        publierNotificationDashboard(t.title, t.loadError, "error");
      })
      .finally(() => setLoading(false));
  }, [t.loadError, t.title]);
  useEffect(() => {
    if (selected) {
      queueMicrotask(() => setHistoryLoading(true));
      void historiqueTirage(selected.id)
        .then(setHistory)
        .catch(() => {
          setHistory([]);
          const message = langue === "en" ? "Unable to load the draw history." : "Impossible de charger l’historique du tirage.";
          publierNotificationDashboard(t.title, message, "error");
        })
        .finally(() => setHistoryLoading(false));
    }
  }, [selected, langue, t.title]);

  function draw() {
    if (!selected) return;
    setDrawTarget({ id: selected.id, title: selected.titre });
  }

  async function confirmDraw() {
    if (!drawTarget || drawing) return;
    const target = drawTarget;
    setDrawing(true);
    try {
      const result = await executerTirage(target.id);
      try {
        const refreshed = await listerTiragesAdmin();
        setItems(refreshed);
      } catch {
        setItems((all) => all.map((item) => item.id === target.id ? { ...item, statut: "TIRE" } : item));
      }
      publierNotificationDashboard(
        langue === "en" ? "Draw execution" : "Exécution du tirage",
        t.success(result.resultHash),
      );
      try {
        setHistory(await historiqueTirage(target.id));
      } catch {
        const historyError = langue === "en" ? "Unable to load the draw history." : "Impossible de charger l’historique du tirage.";
        publierNotificationDashboard(t.title, historyError, "error");
      }
    } catch (exception: unknown) {
      if (exception instanceof ErreurApi && exception.statut === 409) {
        try {
          setItems(await listerTiragesAdmin());
        } catch {
          // Keep the last API snapshot when a refresh is unavailable.
        }
      }
      const message = exception instanceof ErreurApi && exception.statut === 403 ? t.permissions : t.executeError;
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setDrawing(false);
      setDrawTarget(null);
    }
  }

  async function confirmWinnerDelivery() {
    if (!selected || selected.statut !== "TIRE" || closingWinnerId || !deliveryTarget) return;
    const winnerId = deliveryTarget.id;
    setClosingWinnerId(winnerId);
    try {
      const closure = await cloturerRemiseGagnant(winnerId);
      setItems((all) => all.map((item) => item.id === selected.id
        ? { ...item, winners: (item.winners ?? []).map((winner) => winner.id === winnerId ? { ...winner, remiseClotureeAt: closure.remiseClotureeAt } : winner) }
        : item));
      publierNotificationDashboard(t.title, langue === "en" ? "Prize delivery closure recorded." : "Clôture de remise enregistrée.");
      setDeliveryTarget(null);
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi ? exception.message : (langue === "en" ? "Unable to record delivery closure." : "Impossible d’enregistrer la clôture de remise.");
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setClosingWinnerId(null);
    }
  }

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    try {
      const payload: TirageAdminInput = {
        ...createForm,
        dateOuverture: new Date(createForm.dateOuverture).toISOString(),
        dateTirage: new Date(createForm.dateTirage).toISOString(),
      };
      await creerTirage(payload);
      setCreateOpen(false);
      setCreateForm({ titre: "", description: "", dateOuverture: "", dateTirage: "", lots: [{ nom: "", valeurEstimee: "", quantite: 1, fournisseur: "" }] });
      publierNotificationDashboard(t.title, langue === "en" ? "Draw created." : "Tirage créé.");
      try {
        const refreshed = await listerTiragesAdmin();
        setItems(refreshed);
        setSelectedId(refreshed[0]?.id ?? null);
      } catch {
        const refreshError = langue === "en" ? "The draw was created, but the list could not be refreshed." : "Le tirage est créé, mais la liste n’a pas pu être actualisée.";
        publierNotificationDashboard(t.title, refreshError, "error");
      }
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi ? exception.message : t.loadError;
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setCreating(false);
    }
  }

  function openEdit() {
    if (!selected || selected.statut !== "OUVERT") return;
    editReturnTargetRef.current = detailReturnTriggerRef.current;
    setEditForm({
      titre: selected.titre,
      description: selected.description,
      dateTirage: new Date(new Date(selected.dateTirage).getTime() - new Date(selected.dateTirage).getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
      lots: selected.lots.map((lot) => ({ nom: lot.nom, valeurEstimee: lot.valeurEstimee, quantite: lot.quantite, fournisseur: lot.fournisseur, ...(lot.sponsorId ? { sponsorId: lot.sponsorId } : {}), ...(lot.imageUrl ? { imageUrl: lot.imageUrl } : {}) })),
    });
    setDetailOpen(false);
    setEditOpen(true);
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setSavingEdit(true);
    try {
      const updated = await modifierTirage(selected.id, {
        titre: editForm.titre.trim(),
        description: editForm.description.trim(),
        dateTirage: new Date(editForm.dateTirage).toISOString(),
        lots: editForm.lots.map((lot) => ({ nom: lot.nom.trim(), valeurEstimee: lot.valeurEstimee, quantite: lot.quantite, fournisseur: lot.fournisseur.trim(), ...(lot.sponsorId ? { sponsorId: lot.sponsorId } : {}), ...(lot.imageUrl ? { imageUrl: lot.imageUrl } : {}) })),
      });
      setItems((all) => all.map((item) => item.id === selected.id ? { ...item, ...updated } : item));
      setEditOpen(false);
      publierNotificationDashboard(t.title, langue === "en" ? "Draw updated." : "Tirage modifié.");
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi ? exception.message : t.loadError;
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <Shell section="raffles" title={t.title}>
      <div className="skuup-raffle-admin-v3">
        <div className="skuup-raffle-kpis" aria-label={langue === "en" ? "Draw summary" : "Résumé des tirages"}>
          <article><SkkupIcon name="gift" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /><span>{langue === "en" ? "Total draws" : "Tirages totaux"}</span><strong>{loading || !dataLoaded ? "…" : items.length}</strong></article>
          <article><SkkupIcon name="play" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /><span>{langue === "en" ? "In progress" : "En cours"}</span><strong>{loading || !dataLoaded || clockNow === null ? "…" : items.filter((item) => item.statut === "OUVERT" && new Date(item.dateOuverture).getTime() <= clockNow).length}</strong></article>
          <article><SkkupIcon name="check" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /><span>{langue === "en" ? "Scheduled" : "Planifiés"}</span><strong>{loading || !dataLoaded || clockNow === null ? "…" : items.filter((item) => item.statut === "OUVERT" && new Date(item.dateOuverture).getTime() > clockNow).length}</strong></article>
          <article><SkkupIcon name="checkeredFlag" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /><span>{langue === "en" ? "Finished" : "Terminés"}</span><strong>{loading || !dataLoaded ? "…" : items.filter((item) => item.statut === "CLOTURE" || item.statut === "RONDE_MANQUEE" || item.statut === "TIRE").length}</strong></article>
        </div>
        <div className="skuup-raffle-page-toolbar" role="search" aria-label={t.filterLabel}>
          <button type="button" className="skuup-button skuup-button-primary" onClick={() => setCreateOpen(true)}>
            <SkkupIcon name="gift" size={30} />
            {langue === "en" ? "New draw" : "Nouveau tirage"}
          </button>
          <div className="skuup-raffle-filters">
            <input className="skuup-admin-input" aria-label={t.searchLabel} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.searchPlaceholder} />
            <select className="skuup-admin-input" aria-label={t.period} value={period} onChange={(event) => setPeriod(event.target.value)}>
              <option value="">{t.allPeriods}</option>
              {rafflePeriods.map((value) => <option value={value} key={value}>{value}</option>)}
            </select>
          </div>
          <div className="skuup-raffle-status-filters" role="group" aria-label={t.filterLabel}>
            {raffleStatusFilters.map((filter) => <button key={filter.value} type="button" className={`skuup-admin-neon-filter skuup-raffle-status-filter ${statusFilter === filter.value ? "is-active" : ""}`} aria-pressed={statusFilter === filter.value} onClick={() => setStatusFilter(filter.value)}>{filter.label}</button>)}
          </div>
        </div>
        {createOpen && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !creating) setCreateOpen(false); }}>
          <section ref={createDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-raffle-create-modal" role="dialog" aria-modal="true" aria-labelledby="raffle-create-title">
            <button type="button" className="skuup-admin-modal-close" aria-label={langue === "en" ? "Close new draw" : "Fermer la création du tirage"} onClick={() => !creating && setCreateOpen(false)}>×</button>
            <p className="skuup-kicker">{t.control}</p>
            <h2 className="skuup-admin-modal-title" id="raffle-create-title">{langue === "en" ? "New draw" : "Nouveau tirage"}</h2>
            <form className="skuup-raffle-create-form" onSubmit={(event) => void submitCreate(event)}>
              <label>{langue === "en" ? "Title" : "Titre"}<input required maxLength={160} value={createForm.titre} onChange={(event) => setCreateForm({ ...createForm, titre: event.target.value })} /></label>
              <label>{langue === "en" ? "Description" : "Description"}<textarea required maxLength={2000} rows={3} value={createForm.description} onChange={(event) => setCreateForm({ ...createForm, description: event.target.value })} /></label>
              <div className="skuup-raffle-create-dates">
                <label>{langue === "en" ? "Opening date" : "Date d’ouverture"}<input type="datetime-local" required value={createForm.dateOuverture} onChange={(event) => setCreateForm({ ...createForm, dateOuverture: event.target.value })} /></label>
                <label>{langue === "en" ? "Draw date" : "Date du tirage"}<input type="datetime-local" required value={createForm.dateTirage} onChange={(event) => setCreateForm({ ...createForm, dateTirage: event.target.value })} /></label>
              </div>
              <p className="skuup-raffle-randomness-note">{t.stepDescription}</p>
              <fieldset>
                <legend>{langue === "en" ? "Prize" : "Lot associé"}</legend>
                <label>{langue === "en" ? "Prize name" : "Nom du lot"}<input required maxLength={160} value={createForm.lots[0].nom} onChange={(event) => setCreateForm({ ...createForm, lots: [{ ...createForm.lots[0], nom: event.target.value }] })} /></label>
                <div className="skuup-raffle-create-dates">
                  <label>{langue === "en" ? "Estimated value" : "Valeur estimée"}<input required inputMode="numeric" pattern="[0-9]+" maxLength={32} value={createForm.lots[0].valeurEstimee} onChange={(event) => setCreateForm({ ...createForm, lots: [{ ...createForm.lots[0], valeurEstimee: event.target.value }] })} /></label>
                  <label>{langue === "en" ? "Quantity" : "Quantité"}<input type="number" required min={1} step={1} value={createForm.lots[0].quantite} onChange={(event) => setCreateForm({ ...createForm, lots: [{ ...createForm.lots[0], quantite: Number(event.target.value) }] })} /></label>
                </div>
                <label>{langue === "en" ? "Supplier" : "Fournisseur"}<input required maxLength={160} value={createForm.lots[0].fournisseur} onChange={(event) => setCreateForm({ ...createForm, lots: [{ ...createForm.lots[0], fournisseur: event.target.value }] })} /></label>
              </fieldset>
              <div className="skuup-admin-modal-actions"><button type="button" className="skuup-button skuup-button-outline" disabled={creating} onClick={() => setCreateOpen(false)}>{langue === "en" ? "Cancel" : "Annuler"}</button><button type="submit" className="skuup-button skuup-button-primary" disabled={creating}>{creating ? "…" : langue === "en" ? "Create draw" : "Créer le tirage"}</button></div>
            </form>
          </section>
        </div>}
        {editOpen && selected && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingEdit) setEditOpen(false); }}>
          <section ref={editDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-raffle-create-modal" role="dialog" aria-modal="true" aria-labelledby="raffle-edit-title">
            <button type="button" className="skuup-admin-modal-close" aria-label={langue === "en" ? "Close draw editor" : "Fermer la modification du tirage"} onClick={() => !savingEdit && setEditOpen(false)}>×</button>
            <p className="skuup-kicker">{t.control}</p>
            <h2 className="skuup-admin-modal-title" id="raffle-edit-title">{langue === "en" ? "Edit draw" : "Modifier le tirage"}</h2>
            <form className="skuup-raffle-create-form" onSubmit={(event) => void submitEdit(event)}>
              <label>{langue === "en" ? "Title" : "Titre"}<input required maxLength={160} value={editForm.titre} onChange={(event) => setEditForm({ ...editForm, titre: event.target.value })} /></label>
              <label>{langue === "en" ? "Description" : "Description"}<textarea required maxLength={2000} rows={3} value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} /></label>
              <label>{langue === "en" ? "Draw date" : "Date du tirage"}<input type="datetime-local" required value={editForm.dateTirage} min={new Date(new Date(selected.dateOuverture).getTime() - new Date(selected.dateOuverture).getTimezoneOffset() * 60_000).toISOString().slice(0, 16)} onChange={(event) => setEditForm({ ...editForm, dateTirage: event.target.value })} /></label>
              {editForm.lots.map((lot, index) => <fieldset key={`${selected.id}-lot-${index}`}>
                <legend>{langue === "en" ? `Prize ${index + 1}` : `Lot ${index + 1}`}{editForm.lots.length > 1 && <button type="button" className="skuup-button skuup-button-outline" onClick={() => setEditForm({ ...editForm, lots: editForm.lots.filter((_, lotIndex) => lotIndex !== index) })}>{langue === "en" ? "Remove" : "Retirer"}</button>}</legend>
                <label>{langue === "en" ? "Prize name" : "Nom du lot"}<input required maxLength={160} value={lot.nom} onChange={(event) => setEditForm({ ...editForm, lots: editForm.lots.map((entry, lotIndex) => lotIndex === index ? { ...entry, nom: event.target.value } : entry) })} /></label>
                <div className="skuup-raffle-create-dates">
                  <label>{langue === "en" ? "Estimated value" : "Valeur estimée"}<input required maxLength={32} value={lot.valeurEstimee} onChange={(event) => setEditForm({ ...editForm, lots: editForm.lots.map((entry, lotIndex) => lotIndex === index ? { ...entry, valeurEstimee: event.target.value } : entry) })} /></label>
                  <label>{langue === "en" ? "Quantity" : "Quantité"}<input type="number" required min={1} step={1} value={lot.quantite} onChange={(event) => setEditForm({ ...editForm, lots: editForm.lots.map((entry, lotIndex) => lotIndex === index ? { ...entry, quantite: Number(event.target.value) } : entry) })} /></label>
                </div>
                <label>{langue === "en" ? "Supplier" : "Fournisseur"}<input required maxLength={160} value={lot.fournisseur} onChange={(event) => setEditForm({ ...editForm, lots: editForm.lots.map((entry, lotIndex) => lotIndex === index ? { ...entry, fournisseur: event.target.value } : entry) })} /></label>
              </fieldset>)}
              <button type="button" className="skuup-button skuup-button-outline" onClick={() => setEditForm({ ...editForm, lots: [...editForm.lots, { nom: "", valeurEstimee: "", quantite: 1, fournisseur: "" }] })}>{langue === "en" ? "Add a prize" : "Ajouter un lot"}</button>
              <div className="skuup-admin-modal-actions"><button type="button" className="skuup-button skuup-button-outline" disabled={savingEdit} onClick={() => setEditOpen(false)}>{langue === "en" ? "Cancel" : "Annuler"}</button><button type="submit" className="skuup-button skuup-button-primary" disabled={savingEdit}>{savingEdit ? "…" : langue === "en" ? "Save changes" : "Enregistrer les modifications"}</button></div>
            </form>
          </section>
        </div>}
        <div className="skuup-raffle-admin-grid skuup-raffle-admin-grid-wide">
            <section className={`skuup-premium-panel skuup-raffle-admin-list${!dataLoaded && !loading ? " is-load-error" : ""}`} aria-busy={loading}>
              {dataLoaded && items.length > 0 && <p className="skuup-raffles-scroll-hint" aria-hidden="true">{langue === "en" ? "Swipe horizontally to see all columns" : "Faites défiler horizontalement pour voir toutes les colonnes"}<span>›</span></p>}
              <div className={`skuup-admin-scroll-area skuup-raffles-table-wrap${!dataLoaded && !loading ? " is-load-error" : ""}`} tabIndex={0} aria-label={langue === "en" ? "Draw list, scrollable" : "Liste des tirages, défilable"} aria-busy={loading}>
                {loading ? (
                  <p role="status" aria-label={t.loading} className="skuup-admin-inline-empty">{t.loadingDescription}</p>
                ) : !dataLoaded ? (
                  <button type="button" className="skuup-button skuup-button-outline skuup-raffle-retry" onClick={() => { setLoading(true); void listerTiragesAdmin().then((loaded) => { setItems(loaded); setSelectedId(loaded[0]?.id ?? null); setDataLoaded(true); }).catch(() => publierNotificationDashboard(t.title, t.loadError, "error")).finally(() => setLoading(false)); }}>{langue === "en" ? "Retry" : "Réessayer"}</button>
                ) : !items.length ? (
                  <div className="skuup-admin-inline-empty"><strong>{t.empty}</strong><p>{t.emptyDescription}</p></div>
                ) : visible.length === 0 ? (
                  <div className="skuup-admin-inline-empty"><strong>{t.noMatch}</strong></div>
                ) : <table className="skuup-raffles-table">
                  <thead><tr><th>{langue === "en" ? "No." : "N°"}</th><th>{langue === "en" ? "Draw title" : "Titre du tirage"}</th><th>{langue === "en" ? "Date" : "Date"}</th><th>{langue === "en" ? "Status" : "Statut"}</th><th>{langue === "en" ? "Prizes" : "Lots"}</th><th>{langue === "en" ? "Actions" : "Actions"}</th></tr></thead>
                  <tbody>{visible.map((item, index) => <tr className={selected?.id === item.id ? "is-selected" : undefined} key={item.id}>
                    <td>#{index + 1}</td><td><strong>{item.titre}</strong></td>
                    <td>{formatDate(item.dateTirage, langue)}</td>
                    <td><span className={`skuup-status-badge skuup-raffle-status-${statusTone(item.statut)}`}><span className="skuup-raffle-status-dot" aria-hidden="true" />{statusLabel(item.statut, langue)}</span></td>
                    <td>{item.lots.length} {item.lots.length === 1 ? t.lots : t.lotsPlural}</td>
                    <td><button type="button" className="skuup-button skuup-button-outline" onClick={(event) => { detailReturnTriggerRef.current = event.currentTarget; setSelectedId(item.id); setDetailOpen(true); }}>{t.manage}</button></td>
                  </tr>)}</tbody>
                </table>}
                {!loading && items.length > 0 && !visible.length && (
                  <p className="skuup-admin-inline-empty">{t.noMatch}</p>
                )}
              </div>
            </section>
            {drawTarget && <div className="skuup-admin-modal-backdrop skuup-raffle-execution-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !drawing) setDrawTarget(null); }}>
              <section ref={drawDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-admin-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="raffle-execution-confirm-title" aria-describedby="raffle-execution-confirm-description">
                <p className="skuup-kicker">{t.title}</p>
                <h2 className="skuup-admin-modal-title" id="raffle-execution-confirm-title">{t.confirmTitle}</h2>
                <p id="raffle-execution-confirm-description">{t.confirm(drawTarget.title)}</p>
                <p>{t.confirmHelp}</p>
                <div className="skuup-admin-confirmation-actions">
                  <button type="button" className="skuup-button skuup-button-outline" onClick={() => setDrawTarget(null)} disabled={drawing}>{t.cancel}</button>
                  <button type="button" className="skuup-button skuup-button-primary" onClick={() => void confirmDraw()} disabled={drawing}>{drawing ? "…" : t.confirmAction}</button>
                </div>
              </section>
            </div>}
            {deliveryTarget && <div className="skuup-admin-modal-backdrop skuup-raffle-execution-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !closingWinnerId) setDeliveryTarget(null); }}>
              <section ref={deliveryDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-admin-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="raffle-delivery-confirm-title" aria-describedby="raffle-delivery-confirm-description">
                <p className="skuup-kicker">{langue === "en" ? "Winner follow-up" : "Suivi des gagnants"}</p>
                <h2 className="skuup-admin-modal-title" id="raffle-delivery-confirm-title">{langue === "en" ? "Confirm prize delivery" : "Confirmer la remise du lot"}</h2>
                <p id="raffle-delivery-confirm-description">{langue === "en" ? `Confirm that “${deliveryTarget.lotNom}” was effectively delivered. This starts its 12-month retention period.` : `Confirme que le lot « ${deliveryTarget.lotNom} » a bien été remis. Cette confirmation démarre sa durée de conservation de 12 mois.`}</p>
                <div className="skuup-admin-confirmation-actions">
                  <button type="button" className="skuup-button skuup-button-outline" onClick={() => setDeliveryTarget(null)} disabled={closingWinnerId !== null}>{langue === "en" ? "Cancel" : "Annuler"}</button>
                  <button type="button" className="skuup-button skuup-button-primary" onClick={() => void confirmWinnerDelivery()} disabled={closingWinnerId !== null}>{closingWinnerId ? "…" : (langue === "en" ? "Confirm delivery" : "Confirmer la remise")}</button>
                </div>
              </section>
            </div>}
            {selected && detailOpen && (
              <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailOpen(false); }}>
              <div ref={detailDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-raffle-admin-main skuup-raffle-admin-modal" role="dialog" aria-modal="true" aria-label={`${t.manageKicker}: ${selected.titre}`}>
                <button className="skuup-admin-modal-close" type="button" aria-label={t.closeDetail} onClick={() => setDetailOpen(false)}>×</button>
                <header className="skuup-raffle-detail-heading">
                  <div>
                    <p className="skuup-kicker">{t.manageKicker}</p>
                    <div className="skuup-raffle-detail-title">
                      <h2>{selected.titre}</h2>
                      <span className="skuup-status-badge">
                        {statusLabel(selected.statut, langue)}
                      </span>
                    </div>
                    <p>
                      {t.draw} #{selected.id} · {t.opened}{" "}
                      {formatDate(selected.dateOuverture, langue)}
                    </p>
                  </div>
                  <div className="skuup-admin-panel-actions">
                    <button
                      className="skuup-button skuup-button-outline"
                      type="button"
                    >
                      <span className="inline-flex items-center gap-2">{t.seeAnnouncement}<SkkupIcon name="arrowUpRight" size={16} /></span>
                    </button>
                    {selected.statut === "OUVERT" && <button className="skuup-button skuup-button-outline" type="button" onClick={openEdit}>{langue === "en" ? "Edit draw" : "Modifier le tirage"}</button>}
                  </div>
                </header>
                <div className="skuup-raffle-detail-grid">
                  <div className="skuup-raffle-detail-primary">
                    <section className="skuup-premium-panel skuup-raffle-prize-card">
                      <div className="skuup-raffle-prize-media">
                        {selected.lots[0]?.imageUrl ? (
                          <Image
                            src={selected.lots[0].imageUrl}
                            alt={selected.lots[0].nom}
                            width={640}
                            height={360}
                          />
                        ) : (
                          <span className="skuup-raffle-lot-placeholder" role="img" aria-label={t.noImage}>{t.noImage}</span>
                        )}
                      </div>
                      <div className="skuup-raffle-prize-copy">
                        <div className="skuup-raffle-section-heading">
                          <div>
                            <p className="skuup-kicker">{t.mainPrize}</p>
                            <h2>
                              {selected.lots[0]?.nom ?? t.noPrize}
                            </h2>
                          </div>
                          <span className="skuup-status-badge">
                            {selected.lots.length} {selected.lots.length > 1 ? t.lotsPlural : t.lots}
                          </span>
                        </div>
                        <p>
                          {selected.description ||
                            t.noDescription}
                        </p>
                        <div className="skuup-raffle-fact-row">
                          <span>
                            {t.estimatedValue}
                            <strong>
                              {selected.lots[0]?.valeurEstimee ??
                                (langue === "en" ? "Not provided" : "Non renseignée")}
                            </strong>
                          </span>
                          <span>
                            {t.quantity}
                            <strong>
                              {selected.lots[0]?.quantite ?? (langue === "en" ? "Not provided" : "Non renseignée")}
                            </strong>
                          </span>
                          <span>
                            {t.supplier}
                            <strong>
                              {selected.lots[0]?.fournisseur ?? (langue === "en" ? "Not provided" : "Non renseigné")}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </section>
                    <section className="skuup-premium-panel skuup-raffle-period-card">
                      <div className="skuup-raffle-section-heading">
                        <div>
                          <p className="skuup-kicker">{t.participationPeriod}</p>
                          <h2>{t.drawDates}</h2>
                        </div>
                      </div>
                      <div className="skuup-raffle-fact-row">
                        <span>
                          {t.start}
                          <strong className="inline-flex items-center gap-1"><SkkupIcon name="clock" size={16} />{formatDate(selected.dateOuverture, langue)}</strong>
                        </span>
                        <span>
                          {t.draw}
                          <strong className="inline-flex items-center gap-1"><SkkupIcon name="clock" size={16} />{formatDate(selected.dateTirage, langue)}</strong>
                        </span>
                        <span>
                          {t.entries}
                          <strong>
                            {selected._count.tickets.toLocaleString(t.locale)}
                          </strong>
                        </span>
                      </div>
                    </section>
                    <section
                      className="skuup-raffle-kpi-strip"
                      aria-label={t.title}
                    >
                      <div>
                        <span className="skuup-raffle-kpi-icon">
                          <SkkupIcon name="userGroup" size={41} sizes="2.55rem" />
                        </span>
                        <strong>
                          {selected._count.tickets.toLocaleString(t.locale)}
                        </strong>
                        <small>{t.validatedEntries}</small>
                      </div>
                      <div>
                        <span className="skuup-raffle-kpi-icon">
                          <SkkupIcon name="gift" size={41} sizes="2.55rem" />
                        </span>
                        <strong>{selected.lots.length}</strong>
                        <small>{t.associatedLots}</small>
                      </div>
                      <div>
                        <span className="skuup-raffle-kpi-icon">
                          <SkkupIcon name="trophy" size={41} sizes="2.55rem" />
                        </span>
                        <strong>{selected._count.winners}</strong>
                        <small>{t.publishedWinners}</small>
                      </div>
                    </section>
                    {(selected.winners ?? []).length > 0 && <section className="skuup-premium-panel skuup-raffle-delivery-panel" aria-label={langue === "en" ? "Prize delivery" : "Remise des lots"}>
                      <div className="skuup-raffle-section-heading">
                        <div>
                          <p className="skuup-kicker">{langue === "en" ? "Winner follow-up" : "Suivi des gagnants"}</p>
                          <h2>{langue === "en" ? "Prize delivery" : "Remise des lots"}</h2>
                        </div>
                      </div>
                      <ul className="skuup-raffle-delivery-list">
                        {(selected.winners ?? []).map((winner, index) => <li key={winner.id}>
                          <span>{langue === "en" ? `Winner ${index + 1} · ${winner.lot.nom}` : `Gagnant ${index + 1} · ${winner.lot.nom}`}</span>
                          {winner.remiseClotureeAt ? <time dateTime={winner.remiseClotureeAt}>{langue === "en" ? "Delivered on " : "Remis le "}{formatDate(winner.remiseClotureeAt, langue)}</time> : <button className="skuup-button skuup-button-outline" type="button" disabled={selected.statut !== "TIRE" || closingWinnerId !== null} onClick={() => setDeliveryTarget({ id: winner.id, lotNom: winner.lot.nom })}>{langue === "en" ? "Confirm delivery" : "Confirmer la remise"}</button>}
                        </li>)}
                      </ul>
                      {selected.statut !== "TIRE" && <p>{langue === "en" ? "Delivery can only be closed after the draw." : "La remise ne peut être clôturée qu’après le tirage."}</p>}
                    </section>}
                    <div className="skuup-raffle-admin-bottom">
                      <section className="skuup-premium-panel">
                        <div className="skuup-raffle-section-heading">
                          <div>
                            <p className="skuup-kicker">{t.eligibility}</p>
                            <h2>{t.configuredRules}</h2>
                          </div>
                          <span className="skuup-status-badge">
                            {t.apiData}
                          </span>
                        </div>
                        {checks.map((check) => (
                          <p
                            className={`skuup-raffle-check-row ${check.ready ? "is-ready" : "is-pending"}`}
                            key={check.label}
                          >
                            <span aria-hidden="true"><SkkupIcon name={check.ready ? "check" : "warning"} size={16} /></span>
                            {check.label}
                          </p>
                        ))}
                      </section>
                      <section className="skuup-premium-panel">
                        <div className="skuup-raffle-section-heading">
                          <div>
                            <p className="skuup-kicker">{t.linkedPrizes}</p>
                            <h2>{t.linkedPrizes}</h2>
                          </div>
                        </div>
                        {selected.lots.length ? (
                          <div className="skuup-raffle-admin-lots">
                            {selected.lots.map((lot) => (
                              <article key={lot.id}>
                                {lot.imageUrl ? (
                                  <Image src={lot.imageUrl} alt="" width={48} height={48} />
                                ) : (
                                  <span className="skuup-raffle-lot-placeholder">
                                    <SkkupIcon name="gift" size={17} />
                                  </span>
                                )}
                                <div>
                                  <strong>{lot.nom}</strong>
                                  <span>
                                    ×{lot.quantite} · {lot.valeurEstimee}
                                  </span>
                                  <small>{lot.fournisseur}</small>
                                </div>
                              </article>
                            ))}
                          </div>
                        ) : (
                          <p className="skuup-admin-inline-empty">
                            {t.noLinkedPrizes}
                          </p>
                        )}
                      </section>
                    </div>
                  </div>
                  <aside className="skuup-raffle-detail-aside">
                    <section className="skuup-premium-panel skuup-raffle-progress">
                      <div className="skuup-raffle-section-heading">
                        <div>
                          <p className="skuup-kicker">{t.progress}</p>
                          <h2>{t.preparation}</h2>
                        </div>
                        <strong>{completion}%</strong>
                      </div>
                      <div className="skuup-raffle-steps">
                        <span className="is-current">
                          1
                          <small>
                            {t.checks}
                            <br />
                            {t.prerequisite}
                          </small>
                        </span>
                        <span>
                          2
                          <small>
                            {t.prepare}
                            <br />
                            le tirage
                          </small>
                        </span>
                        <span>
                          3
                          <small>
                            {t.draw}
                            <br />
                            {t.drawResults}
                          </small>
                        </span>
                      </div>
                      <div className="skuup-raffle-progress-bar">
                        <span style={{ width: `${completion}%` }} />
                      </div>
                      <div className="skuup-raffle-action-card">
                        <h3>{t.stepVerify}</h3>
                        <p>{t.stepDescription}</p>
                        {selected.randomnessProtocolVersion === "drand-quicknet-v1" || selected.statut === "RONDE_MANQUEE" ? (
                          <>
                            <p role="status" className="skuup-raffle-randomness-status">
                              {selected.statut === "TIRE"
                                ? t.protocolVerified
                                : selected.statut === "EN_ATTENTE_BEACON"
                                  ? t.protocolPendingBeacon
                                  : selected.statut === "RONDE_MANQUEE"
                                    ? t.protocolMissed
                                : selected.participantsFrozenAt
                                  ? t.protocolFrozen
                                  : t.protocolWaiting}
                            </p>
                            <dl className="skuup-raffle-randomness-details">
                              <div><dt>{t.seedCommitment}</dt><dd><code style={{ overflowWrap: "anywhere" }}>{selected.engagementGraine ?? "—"}</code></dd></div>
                              <div><dt>{t.drandNetwork}</dt><dd><code style={{ overflowWrap: "anywhere" }}>{selected.drandChainHash ?? "—"}</code></dd></div>
                              <div><dt>{t.drandRound}</dt><dd>{selected.drandRound ?? "—"}</dd></div>
                              <div><dt>{t.drandScheduled}</dt><dd>{selected.drandScheduledAt ? formatDate(selected.drandScheduledAt, langue) : "—"}</dd></div>
                              <div><dt>{t.participantSnapshot}</dt><dd>{selected.participantsFrozenAt ? `${t.participantsFrozen} · ${formatDate(selected.participantsFrozenAt, langue)}` : t.participantFreezePending}</dd></div>
                              {selected.participantsFrozenAt && <>
                                <div><dt>{t.participantCount}</dt><dd>{selected.nombreParticipants?.toLocaleString(t.locale) ?? "—"}</dd></div>
                                <div><dt>{t.participantHash}</dt><dd><code style={{ overflowWrap: "anywhere" }}>{selected.empreinteParticipants ?? "—"}</code></dd></div>
                              </>}
                              {selected.statut === "TIRE" && <>
                                <div><dt>{t.beaconValue}</dt><dd><code style={{ overflowWrap: "anywhere" }}>{selected.beaconRandomness ?? "—"}</code></dd></div>
                                <div><dt>{t.beaconSignature}</dt><dd><code style={{ overflowWrap: "anywhere" }}>{selected.beaconSignature ?? "—"}</code></dd></div>
                                <div><dt>{t.algorithmVersion}</dt><dd>{selected.drawAlgorithmVersion ?? "—"}</dd></div>
                              </>}
                            </dl>
                          </>
                        ) : (
                          <p role="status" className="skuup-raffle-randomness-status">{t.legacyProtocol}</p>
                        )}
                        <button
                          className="skuup-button skuup-button-primary"
                          type="button"
                          disabled={selected.statut !== "OUVERT" || selected.randomnessProtocolVersion !== "drand-quicknet-v1"}
                          onClick={() => void draw()}
                        >
                          {selected.statut === "OUVERT" && selected.randomnessProtocolVersion === "drand-quicknet-v1"
                            ? t.execute
                            : t.notExecutable}
                        </button>
                      </div>
                    </section>
                    {!checks.every((check) => check.ready) && (
                      <section className="skuup-raffle-warning">
                        <SkkupIcon name="shield" size={22} />
                        <div>
                          <h3>{t.validationPoints}</h3>
                          {checks
                            .filter((check) => !check.ready)
                            .map((check) => (
                              <p key={check.label}>{check.label}</p>
                            ))}
                        </div>
                      </section>
                    )}
                    <section className="skuup-premium-panel skuup-raffle-timeline">
                      <div className="skuup-raffle-section-heading">
                        <div>
                            <p className="skuup-kicker">{t.traceability}</p>
                            <h2>{t.drawLog}</h2>
                        </div>
                      </div>
                      {historyLoading ? (
                        <p className="skuup-admin-inline-empty" role="status">
                          {t.historyLoading}
                        </p>
                      ) : history.length ? (
                        <ol>
                          {history.map((entry) => (
                            <li key={entry.id}>
                              <span className="skuup-raffle-timeline-dot" />
                              <div>
                                <strong>{formatDate(entry.executedAt, langue)}</strong>
                                <span>{t.verifiableExecution}</span>
                                <small>{entry.resultHash}</small>
                              </div>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="skuup-admin-inline-empty">
                          {t.noHistory}
                        </p>
                      )}
                    </section>
                  </aside>
                </div>
              </div>
              </div>
            )}
          </div>
      </div>
    </Shell>
  );
}
