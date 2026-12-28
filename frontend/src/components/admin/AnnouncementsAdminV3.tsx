"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  archiverAnnonce,
  creerAnnonce,
  historiqueAnnonce,
  listerAnnonces,
  modifierAnnonce,
  publierAnnonce,
  restaurerAnnonce,
  type AnnonceAdmin,
  type EvenementAnnonceAdmin,
} from "@/lib/admin";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { Shell } from "@/components/admin/AdminSectionPage";
import { useAdminDialog } from "@/components/admin/useAdminDialog";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const copy = {
  fr: {
    kicker: "Éditorial",
    title: "Annonces",
    description: "Gérez les annonces et consultez leur historique de publication.",
    newAnnouncement: "Nouvelle annonce",
    library: "Bibliothèque éditoriale",
    published: "Annonces publiées",
    all: "Toutes",
    publishedTab: "Publiées",
    drafts: "Brouillons",
    draftStatus: "Brouillon",
    scheduled: "Planifiées",
    expired: "Expirées",
    archived: "Archivées",
    search: "Rechercher une annonce",
    placeholder: "Rechercher un titre ou contenu…",
    period: "Filtrer les annonces par période",
    allPeriods: "Toutes les périodes",
    apiData: "Données API",
    announcement: "Titre de l’annonce",
    status: "Statut",
    publication: "Date",
    created: "Créée",
    action: "Actions",
    open: "Ouvrir",
    view: "Voir",
    closeDialog: "Fermer l’annonce",
    cancel: "Annuler",
    loading: "Chargement des annonces…",
    empty: "Aucune annonce renvoyée par le contrat.",
    retry: "Réessayer",
    editorDetail: "Détail de l’annonce",
    edit: "Édition",
    modify: "Modifier",
    history: "Historique",
    controlledEdit: "Édition contrôlée",
    newResource: "Nouvelle ressource",
    editAnnouncement: "Modifier l’annonce",
    createAnnouncement: "Créer une annonce",
    titleField: "Titre",
    messageField: "Message",
    titleGuidance: "1 à 160 caractères.",
    messageGuidance: "1 à 2 000 caractères.",
    titleRequired: "Saisis un titre avant d’enregistrer.",
    titleTooLong: "Le titre ne peut pas dépasser 160 caractères.",
    messageRequired: "Saisis un message avant d’enregistrer.",
    messageTooLong: "Le message ne peut pas dépasser 2 000 caractères.",
    invalidWindow: "La fin de publication ne peut pas précéder le début.",
    dateOptional: "Facultatif. Sans date, l’annonce n’a pas de limite sur ce côté.",
    start: "Publication",
    end: "Fin de publication",
    saving: "Enregistrement…",
    save: "Enregistrer les modifications",
    create: "Créer l’annonce",
    archive: "Archiver",
    publish: "Publier",
    restore: "Restaurer",
    publicationHistory: "Historique de publication",
    announcementActivity: "Activité de l’annonce",
    noEvents: "Aucun événement renvoyé par le contrat.",
    changeSummary: "Changements constatés",
    administrator: "Administrateur",
    recordedData: "Informations enregistrées",
    fieldActive: "Publication active",
    historyStart: "Début de publication",
    historyEnd: "Fin de publication",
    activeYes: "Oui",
    activeNo: "Non",
    before: "Avant",
    after: "Après",
    messageChanged: "Message modifié",
    expandMessageChange: "Afficher le texte avant et après",
    expandRecordedMessage: "Afficher le texte enregistré",
    noSchedule: "Non planifiée",
    noEndDate: "Aucune date de fin",
    unknownStatus: "Autre statut",
    from: "À partir du",
    until: "Jusqu’au",
    to: "au",
    lastData: "Dernière donnée renvoyée le",
    active: "Publiée",
    archivedStatus: "Archivée",
    loadError: "Impossible de charger les annonces.",
    historyError: "Historique indisponible.",
    saveError: "Enregistrement impossible.",
    statusError: "Modification du statut impossible.",
    forbidden:
      "Cette action est réservée aux comptes administrateurs autorisés.",
    createdMessage: "Annonce créée depuis le contrat administrateur.",
    updatedMessage: "Annonce mise à jour depuis le contrat administrateur.",
    archivedMessage: "Annonce archivée.",
    publishedMessage: "Annonce publiée.",
    restoredMessage: "Annonce restaurée.",
    restoreUnavailable: "Aucun archivage restaurable n’est présent dans l’historique.",
    locale: "fr-FR",
  },
  en: {
    kicker: "Editorial",
    title: "Announcements",
    description: "Manage announcements and review their publication history.",
    newAnnouncement: "New announcement",
    library: "Editorial library",
    published: "Published announcements",
    all: "All",
    publishedTab: "Published",
    drafts: "Drafts",
    draftStatus: "Draft",
    scheduled: "Scheduled",
    expired: "Expired",
    archived: "Archived",
    search: "Search announcements",
    placeholder: "Search a title or message…",
    period: "Filter announcements by period",
    allPeriods: "All periods",
    apiData: "API data",
    announcement: "Announcement title",
    status: "Status",
    publication: "Date",
    created: "Created",
    action: "Actions",
    open: "Open",
    view: "View",
    closeDialog: "Close announcement",
    cancel: "Cancel",
    loading: "Loading announcements…",
    empty: "No announcement was returned by the contract.",
    retry: "Try again",
    editorDetail: "Announcement detail",
    edit: "Edit",
    modify: "Edit",
    history: "History",
    controlledEdit: "Controlled edit",
    newResource: "New resource",
    editAnnouncement: "Edit announcement",
    createAnnouncement: "Create announcement",
    titleField: "Title",
    messageField: "Message",
    titleGuidance: "1 to 160 characters.",
    messageGuidance: "1 to 2,000 characters.",
    titleRequired: "Enter a title before saving.",
    titleTooLong: "The title cannot exceed 160 characters.",
    messageRequired: "Enter a message before saving.",
    messageTooLong: "The message cannot exceed 2,000 characters.",
    invalidWindow: "The publication end cannot be before its start.",
    dateOptional: "Optional. Leave either date empty to keep that side unrestricted.",
    start: "Publication",
    end: "End of publication",
    saving: "Saving…",
    save: "Save changes",
    create: "Create announcement",
    archive: "Archive",
    publish: "Publish",
    restore: "Restore",
    publicationHistory: "Publication history",
    announcementActivity: "Announcement activity",
    noEvents: "No event was returned by the contract.",
    changeSummary: "Recorded changes",
    administrator: "Administrator",
    recordedData: "Recorded information",
    fieldActive: "Publication active",
    historyStart: "Publication starts",
    historyEnd: "Publication ends",
    activeYes: "Yes",
    activeNo: "No",
    before: "Before",
    after: "After",
    messageChanged: "Message changed",
    expandMessageChange: "Show text before and after",
    expandRecordedMessage: "Show recorded text",
    noSchedule: "Not scheduled",
    noEndDate: "No end date",
    unknownStatus: "Other status",
    from: "From",
    until: "Until",
    to: "to",
    lastData: "Last data returned on",
    active: "Published",
    archivedStatus: "Archived",
    loadError: "Unable to load announcements.",
    historyError: "History unavailable.",
    saveError: "Unable to save the announcement.",
    statusError: "Unable to update the status.",
    forbidden: "This action is limited to authorised administrator accounts.",
    createdMessage: "Announcement created through the administration contract.",
    updatedMessage: "Announcement updated through the administration contract.",
    archivedMessage: "Announcement archived.",
    publishedMessage: "Announcement published.",
    restoredMessage: "Announcement restored.",
    restoreUnavailable: "No restorable archive is present in the history.",
    locale: "en-US",
  },
} as const;
type AnnouncementCopy = typeof copy.fr | typeof copy.en;
type AnnouncementFormErrors = Partial<
  Record<"title" | "message" | "window", string>
>;

function validateAnnouncementForm(
  title: string,
  text: string,
  start: string,
  end: string,
  t: AnnouncementCopy,
): AnnouncementFormErrors {
  const errors: AnnouncementFormErrors = {};
  const normalizedTitle = title.trim();
  const normalizedText = text.trim();

  if (!normalizedTitle) errors.title = t.titleRequired;
  else if (normalizedTitle.length > 160) errors.title = t.titleTooLong;

  if (!normalizedText) errors.message = t.messageRequired;
  else if (normalizedText.length > 2000) errors.message = t.messageTooLong;

  if (start && end && new Date(end).getTime() < new Date(start).getTime()) {
    errors.window = t.invalidWindow;
  }

  return errors;
}

function formatDate(
  value: string | null,
  langue: "fr" | "en",
  t: AnnouncementCopy,
) {
  if (!value) return t.noSchedule;
  const formatted = new Intl.DateTimeFormat(langue === "en" ? "en-US" : "fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
  return langue === "fr" ? formatted.replace(", ", " à ") : formatted;
}
function dateTimeLocalValue(value: string | null) {
  if (!value) return "";
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return "";
  const local = new Date(instant.getTime() - instant.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
function displayDateTimeLocal(value: string, locale: string) {
  if (!value) return locale === "fr-FR" ? "JJ/MM/AAAA · HH:MM" : "MM/DD/YYYY · HH:MM AM/PM";
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: locale === "fr-FR" ? "h23" : "h12",
  }).format(new Date(value));
}
function publication(
  item: AnnonceAdmin,
  langue: "fr" | "en",
  t: AnnouncementCopy,
) {
  if (!item.debutAt && !item.finAt) return t.noSchedule;
  if (item.debutAt && item.finAt)
    return `${formatDate(item.debutAt, langue, t)} ${t.to} ${formatDate(item.finAt, langue, t)}`;
  return item.debutAt
    ? `${t.from} ${formatDate(item.debutAt, langue, t)}`
    : `${t.until} ${formatDate(item.finAt, langue, t)}`;
}
function editorialStatus(item: AnnonceAdmin, now = Date.now()) {
  if (item.status === "DRAFT") return "BROUILLON" as const;
  if (item.status === "ARCHIVED") return "ARCHIVÉE" as const;
  const start = item.debutAt ? new Date(item.debutAt).getTime() : null;
  const end = item.finAt ? new Date(item.finAt).getTime() : null;
  if (start !== null && start > now) return "PLANIFIÉE" as const;
  if (end !== null && end < now) return "EXPIRÉE" as const;
  return "PUBLIÉE" as const;
}
function editorialStatusLabel(item: AnnonceAdmin, langue: "fr" | "en") {
  const labels =
    langue === "en"
      ? {
          PUBLIÉE: "Published",
          BROUILLON: "Draft",
          PLANIFIÉE: "Scheduled",
          EXPIRÉE: "Expired",
          ARCHIVÉE: "Archived",
        }
      : {
          PUBLIÉE: "Publiée",
          BROUILLON: "Brouillon",
          PLANIFIÉE: "Planifiée",
          EXPIRÉE: "Expirée",
          ARCHIVÉE: "Archivée",
        };
  return labels[editorialStatus(item)];
}
function editorialStatusIcon(item: AnnonceAdmin): "check" | "audit" | "calendar" | "clock" | "archiveBox" {
  return ({
    PUBLIÉE: "check",
    BROUILLON: "audit",
    PLANIFIÉE: "calendar",
    EXPIRÉE: "clock",
    ARCHIVÉE: "archiveBox",
  } as const)[editorialStatus(item)];
}
function editorialStatusClass(item: AnnonceAdmin) {
  const classes = {
    PUBLIÉE: "published",
    BROUILLON: "draft",
    PLANIFIÉE: "scheduled",
    EXPIRÉE: "expired",
    ARCHIVÉE: "archived",
  } as const;
  return classes[editorialStatus(item)];
}
function eventLabel(event: EvenementAnnonceAdmin, langue: "fr" | "en") {
  const labels = {
    fr: {
      ANNOUNCEMENT_CREATED: "Annonce créée",
      ANNOUNCEMENT_UPDATED: "Annonce modifiée",
      ANNOUNCEMENT_PUBLISHED: "Annonce publiée",
      ANNOUNCEMENT_ARCHIVED: "Annonce archivée",
      ANNOUNCEMENT_RESTORED: "Annonce restaurée",
      ANNOUNCEMENT_CUSTOM_EVENT: "Événement personnalisé",
    },
    en: {
      ANNOUNCEMENT_CREATED: "Announcement created",
      ANNOUNCEMENT_UPDATED: "Announcement updated",
      ANNOUNCEMENT_PUBLISHED: "Announcement published",
      ANNOUNCEMENT_ARCHIVED: "Announcement archived",
      ANNOUNCEMENT_RESTORED: "Announcement restored",
      ANNOUNCEMENT_CUSTOM_EVENT: "Custom event",
    },
  } as const;
  const knownLabel = labels[langue][event.action as keyof (typeof labels)["fr"]];
  if (knownLabel) return knownLabel;

  const actionName = event.action
    .replace(/^ANNOUNCEMENT_/, "")
    .replaceAll("_", " ")
    .toLocaleLowerCase(langue === "fr" ? "fr-FR" : "en-US")
    .replace(/^./, (value) => value.toLocaleUpperCase(langue === "fr" ? "fr-FR" : "en-US"));
  return langue === "fr" ? `Événement : ${actionName.toLocaleLowerCase("fr-FR")}` : actionName;
}

type HistoryField = "titre" | "texte" | "debutAt" | "finAt" | "status" | "actif";
type HistoryFact = {
  field: HistoryField;
  label: string;
  value?: string;
  before?: string;
  after?: string;
};

function metadataRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function historyFieldLabel(field: HistoryField, t: AnnouncementCopy) {
  return ({
    titre: t.titleField,
    texte: t.messageField,
    debutAt: t.historyStart,
    finAt: t.historyEnd,
    status: t.status,
    actif: t.fieldActive,
  })[field];
}

function historyFieldValue(
  field: HistoryField,
  value: unknown,
  langue: "fr" | "en",
  t: AnnouncementCopy,
): string | null {
  if (field === "debutAt" || field === "finAt") {
    if (value === null) return field === "debutAt" ? t.noSchedule : t.noEndDate;
    if (typeof value !== "string") return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : formatDate(value, langue, t);
  }
  if (field === "status") {
    if (typeof value !== "string") return null;
    const labels = langue === "fr"
      ? { DRAFT: "Brouillon", PUBLISHED: "Publiée", ARCHIVED: "Archivée" }
      : { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" };
    return labels[value as keyof typeof labels] ?? t.unknownStatus;
  }
  if (field === "actif") {
    if (typeof value !== "boolean") return null;
    return value ? t.activeYes : t.activeNo;
  }
  return typeof value === "string" ? value : null;
}

function historyFacts(
  event: EvenementAnnonceAdmin,
  langue: "fr" | "en",
  t: AnnouncementCopy,
): HistoryFact[] {
  const metadata = metadataRecord(event.metadata);
  if (!metadata) return [];
  const previous = metadataRecord(metadata.previous);
  const current = metadataRecord(metadata.current);
  const fields: HistoryField[] = ["titre", "texte", "debutAt", "finAt", "status", "actif"];

  if (previous && current) {
    return fields.flatMap((field) => {
      if (!(field in previous) || !(field in current) || Object.is(previous[field], current[field])) return [];
      const before = historyFieldValue(field, previous[field], langue, t);
      const after = historyFieldValue(field, current[field], langue, t);
      if (before === null || after === null) return [];
      return [{ field, label: historyFieldLabel(field, t), before, after }];
    });
  }

  const source = metadataRecord(metadata.changes) ?? current ?? previous ?? metadata;
  return fields.flatMap((field) => {
    if (!(field in source)) return [];
    const value = historyFieldValue(field, source[field], langue, t);
    if (value === null) return [];
    return [{ field, label: historyFieldLabel(field, t), value }];
  });
}

function latestRestorableArchive(events: EvenementAnnonceAdmin[]) {
  const restoredEventIds = new Set(
    events
      .filter((entry) => entry.action === "ANNOUNCEMENT_RESTORED")
      .map((entry) => entry.metadata.sourceEventId)
      .filter((id): id is string => typeof id === "string"),
  );
  return events.find(
    (entry) =>
      entry.action === "ANNOUNCEMENT_ARCHIVED" &&
      !restoredEventIds.has(entry.id),
  );
}
function announcementButtonLabel(t: AnnouncementCopy, title: string) {
  return `${t.open}${t.locale === "fr-FR" ? " l’annonce" : " announcement"} ${title}`;
}

export function AnnouncementsAdminV3() {
  const { langue } = useLanguage();
  const t = copy[langue];
  const [items, setItems] = useState<AnnonceAdmin[]>([]);
  const [selected, setSelected] = useState<AnnonceAdmin | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const viewDialogRef = useAdminDialog<HTMLElement>(viewOpen, () => setViewOpen(false));
  const editorDialogRef = useAdminDialog<HTMLFormElement>(editorOpen, () => !saving && setEditorOpen(false));
  const [history, setHistory] = useState<EvenementAnnonceAdmin[]>([]);
  const [tab, setTab] = useState<"edition" | "historique">(
    "edition",
  );
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [debutAt, setDebutAt] = useState("");
  const [finAt, setFinAt] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("TOUS");
  const [period, setPeriod] = useState("");
  const [loading, setLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<AnnouncementFormErrors>({});
  const savingRef = useRef(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const messageInputRef = useRef<HTMLTextAreaElement>(null);
  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);
  const historyRequestId = useRef(0);

  const chargerHistorique = useCallback(async (id: string) => {
    const requestId = ++historyRequestId.current;
    setHistory([]);
    try {
      const events = await historiqueAnnonce(id);
      if (requestId === historyRequestId.current) setHistory(events);
    } catch (exception: unknown) {
      if (requestId === historyRequestId.current) {
        const message = exception instanceof ErreurApi && exception.statut === 403
          ? t.forbidden
          : t.historyError;
        setError(message);
        publierNotificationDashboard(t.title, message, "error");
      }
    }
  }, [setError, setHistory, t.forbidden, t.historyError, t.title]);

  const selectAnnouncement = useCallback(async (item: AnnonceAdmin) => {
    setSelected(item);
    setTitle(item.titre);
    setText(item.texte);
    setDebutAt(dateTimeLocalValue(item.debutAt));
    setFinAt(dateTimeLocalValue(item.finAt));
    setTab("edition");
    setFormErrors({});
    setError(null);
    setHistory([]);
    setViewOpen(false);
    setEditorOpen(true);
    await chargerHistorique(item.id);
  }, [chargerHistorique, setDebutAt, setEditorOpen, setFinAt, setHistory, setSelected, setTab, setText, setTitle, setViewOpen]);

  const charger = useCallback(async () => {
    setLoading(true);
    setError(null);
    setItems([]);
    setSelected(null);
    historyRequestId.current += 1;
    setHistory([]);
    try {
      const loaded = await listerAnnonces();
      setItems(loaded);
      setSelected(null);
      setDataLoaded(true);
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi && exception.statut === 403
        ? t.forbidden
        : t.loadError;
      setError(message);
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setLoading(false);
    }
  }, [setDataLoaded, setError, setHistory, setItems, setLoading, setSelected, t.forbidden, t.loadError, t.title]);

  useEffect(() => {
    void Promise.resolve().then(charger);
  }, [charger]);
  function newAnnouncement() {
    setSelected(null);
    setTitle("");
    setText("");
    setDebutAt("");
    setFinAt("");
    historyRequestId.current += 1;
    setHistory([]);
    setTab("edition");
    setFormErrors({});
    setError(null);
    setViewOpen(false);
    setEditorOpen(true);
  }
  function viewAnnouncement(item: AnnonceAdmin) {
    setSelected(item);
    setTitle(item.titre);
    setText(item.texte);
    setDebutAt(dateTimeLocalValue(item.debutAt));
    setFinAt(dateTimeLocalValue(item.finAt));
    setViewOpen(true);
    setEditorOpen(false);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (savingRef.current) return;
    setError(null);
    const validationErrors = validateAnnouncementForm(title, text, debutAt, finAt, t);
    setFormErrors(validationErrors);
    const firstInvalid = validationErrors.title
      ? titleInputRef.current
      : validationErrors.message
        ? messageInputRef.current
        : validationErrors.window
          ? endInputRef.current
          : null;
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const dates = {
        ...(debutAt ? { debutAt: new Date(debutAt).toISOString() } : {}),
        ...(finAt ? { finAt: new Date(finAt).toISOString() } : {}),
      };
      const next = selected
        ? await modifierAnnonce(selected.id, {
            titre: title.trim(),
            texte: text.trim(),
            ...dates,
          })
        : ((await creerAnnonce(title.trim(), text.trim(), dates)) as AnnonceAdmin);
      setItems((all) =>
        selected
          ? all.map((item) => (item.id === next.id ? next : item))
          : [next, ...all],
      );
      setSelected(next);
      publierNotificationDashboard(t.title, selected ? t.updatedMessage : t.createdMessage);
      setEditorOpen(false);
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi && exception.statut === 403
        ? t.forbidden
        : t.saveError;
      setError(message);
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function toggle(item: AnnonceAdmin) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      let next: AnnonceAdmin;
      if (item.status === "DRAFT") {
        next = await publierAnnonce(item.id);
        publierNotificationDashboard(t.title, t.publishedMessage);
      } else if (item.status === "PUBLISHED") {
        next = await archiverAnnonce(item.id);
        setItems((all) => all.map((x) => (x.id === item.id ? next : x)));
        setSelected(next);
        publierNotificationDashboard(t.title, t.archivedMessage);
        await chargerHistorique(item.id);
        return;
      } else {
        const archiveEvent = latestRestorableArchive(history);
        if (!archiveEvent) {
          setError(t.restoreUnavailable);
          publierNotificationDashboard(t.title, t.restoreUnavailable, "error");
          return;
        }
        next = await restaurerAnnonce(item.id, archiveEvent.id);
        setItems((all) => all.map((x) => (x.id === item.id ? next : x)));
        setSelected(next);
        publierNotificationDashboard(t.title, t.restoredMessage);
        await chargerHistorique(item.id);
        return;
      }
      setItems((all) => all.map((x) => (x.id === item.id ? next : x)));
      setSelected(next);
      await chargerHistorique(item.id);
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi && exception.statut === 403
        ? t.forbidden
        : t.statusError;
      setError(message);
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  const statusCounts = useMemo(
    () =>
      items.reduce(
        (counts, item) => {
          const key = editorialStatus(item);
          counts[key] += 1;
          return counts;
        },
        { BROUILLON: 0, PUBLIÉE: 0, PLANIFIÉE: 0, ARCHIVÉE: 0, EXPIRÉE: 0 },
      ),
    [items],
  );
  const visibleItems = useMemo(
    () =>
      items.filter((item) => {
        const locale = langue === "en" ? "en-US" : "fr-FR";
        const haystack = `${item.titre} ${item.texte}`.toLocaleLowerCase(
          locale,
        );
        const matchesPeriod =
          !period ||
          [item.debutAt, item.finAt, item.createdAt].some((value) =>
            value?.startsWith(period),
          );
        return (
          (!query.trim() ||
            haystack.includes(query.trim().toLocaleLowerCase(locale))) &&
          (status === "TOUS" || editorialStatus(item) === status) &&
          matchesPeriod
        );
      }),
    [items, langue, period, query, status],
  );
  const shownCount = (value: number) => loading || !dataLoaded ? "…" : value;
  const statusFilters = [
    { value: "TOUS", label: t.all },
    { value: "BROUILLON", label: t.drafts },
    { value: "PUBLIÉE", label: t.publishedTab },
    { value: "PLANIFIÉE", label: t.scheduled },
    { value: "EXPIRÉE", label: t.expired },
    { value: "ARCHIVÉE", label: t.archived },
  ] as const;

  return (
    <Shell section="announcements" title={t.title}>
      <div className="skuup-announcements-page">
        <section
          className="skuup-premium-panel skuup-admin-collection"
          aria-labelledby="announcements-list-title"
        >
          <div className="skuup-admin-panel-heading">
            <div>
              <p className="skuup-kicker">{t.library}</p>
              <h2 id="announcements-list-title">{t.published}</h2>
            </div>
            <span className="skuup-admin-count">
              {shownCount(visibleItems.length)} / {shownCount(items.length)}
            </span>
          </div>
          {error && !editorOpen && (
            <div className="skuup-admin-alert skuup-admin-alert-error">
              <button
                type="button"
                className="skuup-button skuup-button-outline"
                onClick={() => void charger()}
                disabled={loading}
              >
                {t.retry}
              </button>
            </div>
          )}
          <div
            className="skuup-announcement-tabs"
            role="tablist"
            aria-label={t.published}
          >
            <button
              id="announcements-tab-all"
              type="button"
              role="tab"
              aria-controls="announcements-list-panel"
              aria-selected={status === "TOUS"}
              className={status === "TOUS" ? "is-active" : ""}
              onClick={() => setStatus("TOUS")}
            >
              <span className="skuup-announcement-kpi-icon"><SkkupIcon name="megaphone" size={38} /></span>
              <span className="skuup-announcement-kpi-copy"><span>{t.all}</span><strong>{shownCount(items.length)}</strong></span>
            </button>
            <button
              id="announcements-tab-draft"
              type="button"
              role="tab"
              aria-controls="announcements-list-panel"
              aria-selected={status === "BROUILLON"}
              className={status === "BROUILLON" ? "is-active" : ""}
              onClick={() => setStatus("BROUILLON")}
            >
              <span className="skuup-announcement-kpi-icon"><SkkupIcon name="audit" size={38} /></span>
              <span className="skuup-announcement-kpi-copy"><span>{t.drafts}</span><strong>{shownCount(statusCounts.BROUILLON)}</strong></span>
            </button>
            <button
              id="announcements-tab-published"
              type="button"
              role="tab"
              aria-controls="announcements-list-panel"
              aria-selected={status === "PUBLIÉE"}
              className={status === "PUBLIÉE" ? "is-active" : ""}
              onClick={() => setStatus("PUBLIÉE")}
            >
              <span className="skuup-announcement-kpi-icon"><SkkupIcon name="check" size={38} /></span>
              <span className="skuup-announcement-kpi-copy"><span>{t.publishedTab}</span><strong>{shownCount(statusCounts.PUBLIÉE)}</strong></span>
            </button>
            <button
              id="announcements-tab-scheduled"
              type="button"
              role="tab"
              aria-controls="announcements-list-panel"
              aria-selected={status === "PLANIFIÉE"}
              className={status === "PLANIFIÉE" ? "is-active" : ""}
              onClick={() => setStatus("PLANIFIÉE")}
            >
              <span className="skuup-announcement-kpi-icon"><SkkupIcon name="calendar" size={38} /></span>
              <span className="skuup-announcement-kpi-copy"><span>{t.scheduled}</span><strong>{shownCount(statusCounts.PLANIFIÉE)}</strong></span>
            </button>
            <button
              id="announcements-tab-expired"
              type="button"
              role="tab"
              aria-controls="announcements-list-panel"
              aria-selected={status === "EXPIRÉE"}
              className={status === "EXPIRÉE" ? "is-active" : ""}
              onClick={() => setStatus("EXPIRÉE")}
            >
              <span className="skuup-announcement-kpi-icon"><SkkupIcon name="clock" size={38} /></span>
              <span className="skuup-announcement-kpi-copy"><span>{t.expired}</span><strong>{shownCount(statusCounts.EXPIRÉE)}</strong></span>
            </button>
            <button
              id="announcements-tab-archived"
              type="button"
              role="tab"
              aria-controls="announcements-list-panel"
              aria-selected={status === "ARCHIVÉE"}
              className={status === "ARCHIVÉE" ? "is-active" : ""}
              onClick={() => setStatus("ARCHIVÉE")}
            >
              <span className="skuup-announcement-kpi-icon"><SkkupIcon name="archiveBox" size={38} /></span>
              <span className="skuup-announcement-kpi-copy"><span>{t.archived}</span><strong>{shownCount(statusCounts.ARCHIVÉE)}</strong></span>
            </button>
          </div>
          <div
            className="skuup-announcements-toolbar"
            role="search"
            aria-label={t.published}
          >
            <button type="button" className="skuup-button skuup-button-primary" onClick={newAnnouncement}><SkkupIcon name="megaphone" size={24} />{t.newAnnouncement}</button>
            <div className="skuup-announcements-filters">
              <input
                className="skuup-admin-input"
                aria-label={t.search}
                placeholder={t.placeholder}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <select
                className="skuup-admin-input"
                data-announcement-period-filter
                aria-label={t.period}
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              >
                <option value="">{t.allPeriods}</option>
                {Array.from(
                  new Set(
                    items.flatMap((item) =>
                      [item.debutAt, item.finAt]
                        .filter(Boolean)
                        .map((value) => value!.slice(0, 7)),
                    ),
                  ),
                )
                  .sort()
                  .map((value) => (
                    <option value={value} key={value}>
                      {value}
                    </option>
                  ))}
              </select>
            </div>
            <div className="skuup-announcements-status-filters" role="group" aria-label={t.published}>
              {statusFilters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={`skuup-admin-neon-filter skuup-announcement-status-filter ${status === filter.value ? "is-active" : ""}`}
                  aria-pressed={status === filter.value}
                  onClick={() => setStatus(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
          <div className="skuup-announcements-table-panel">
            <div className="skuup-announcements-table-head" aria-hidden="true">
              <span>{t.announcement}</span>
              <span>{t.publication}</span>
              <span>{t.status}</span>
              <span aria-hidden="true" />
            </div>
            <div
              id="announcements-list-panel"
              className="skuup-announcements-record-list skuup-admin-scroll-area"
              role="tabpanel"
              tabIndex={0}
              aria-busy={loading}
              aria-label={langue === "en" ? "Announcements list, scrollable" : "Liste des annonces, défilable"}
              aria-labelledby={`announcements-tab-${status === "TOUS" ? "all" : status === "BROUILLON" ? "draft" : status === "PUBLIÉE" ? "published" : status === "PLANIFIÉE" ? "scheduled" : status === "EXPIRÉE" ? "expired" : "archived"}`}
            >
              {loading ? (
                <p className="skuup-admin-inline-empty" role="status">{t.loading}</p>
              ) : (
                <>
                {visibleItems.length > 0 && <div role="list">{visibleItems.map((item) => (
                  <article
                    className={`skuup-announcement-record ${selected?.id === item.id ? "is-selected" : ""}`}
                    key={item.id}
                    role="listitem"
                  >
                    <button
                      type="button"
                      aria-label={announcementButtonLabel(t, item.titre)}
                      aria-pressed={selected?.id === item.id}
                      className="skuup-announcement-record-select"
                      onClick={() => void selectAnnouncement(item)}
                    >
                      <span className="skuup-announcement-record-main">
                        <SkkupIcon name="megaphone" size={34} aria-hidden="true" />
                        <strong>{item.titre}</strong>
                      </span>
                      <span className="skuup-announcement-record-meta">
                        <time dateTime={item.debutAt ?? item.createdAt}>
                          {formatDate(item.debutAt ?? item.createdAt, langue, t)}
                        </time>
                      </span>
                      <span className="skuup-announcement-record-status">
                        <span className={`skuup-status-badge skuup-announcement-status skuup-announcement-status-${editorialStatusClass(item)}`}>
                          <SkkupIcon name={editorialStatusIcon(item)} size={17} />
                          {editorialStatusLabel(item, langue)}
                        </span>
                      </span>
                    </button>
                    <div className="skuup-announcement-record-actions">
                      <button type="button" aria-label={`${t.view}: ${item.titre}`} className="skuup-button skuup-button-outline" onClick={() => viewAnnouncement(item)}><SkkupIcon name="eye" size={16} />{t.view}</button>
                      <button type="button" aria-label={`${t.modify}: ${item.titre}`} className="skuup-button skuup-button-primary" onClick={() => void selectAnnouncement(item)}>{t.modify}</button>
                    </div>
                  </article>
                ))}</div>}
                {!error && !visibleItems.length && <p className="skuup-admin-inline-empty skuup-announcements-empty-state" role="status">{t.empty}</p>}
                </>
              )}
            </div>
          </div>
        </section>
        {viewOpen && selected && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewOpen(false); }}>
          <section ref={viewDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-announcement-view-modal" role="dialog" aria-modal="true" aria-labelledby="announcement-view-title">
            <button type="button" className="skuup-admin-modal-close" aria-label={t.closeDialog} onClick={() => setViewOpen(false)}>×</button>
            <p className="skuup-kicker">{t.editorDetail}</p>
            <h2 className="skuup-admin-modal-title" id="announcement-view-title">{selected.titre}</h2>
            <p className="skuup-announcement-view-message">{selected.texte}</p>
            <dl className="skuup-announcement-view-facts"><div><dt>{t.status}</dt><dd>{editorialStatusLabel(selected, langue)}</dd></div><div><dt>{t.publication}</dt><dd>{publication(selected, langue, t)}</dd></div><div><dt>{t.created}</dt><dd>{formatDate(selected.createdAt, langue, t)}</dd></div></dl>
            <button type="button" className="skuup-button skuup-button-primary skuup-announcement-view-edit" onClick={() => void selectAnnouncement(selected)}>{t.edit}</button>
          </section>
        </div>}
        {editorOpen && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditorOpen(false); }}>
        <form
          ref={editorDialogRef}
          tabIndex={-1}
          className="skuup-admin-modal skuup-announcement-editor"
          role="dialog"
          aria-modal="true"
          aria-labelledby="announcement-editor-title"
          aria-describedby={error ? "announcement-editor-error" : undefined}
          aria-busy={saving}
          noValidate
          onSubmit={save}
        >
          <button type="button" className="skuup-admin-modal-close" aria-label={t.closeDialog} onClick={() => !saving && setEditorOpen(false)} disabled={saving}>×</button>
          {selected && (
            <div className="skuup-announcement-selected">
              <span
                className="skuup-announcement-selected-mark"
                aria-hidden="true"
              >
                ●
              </span>
              <div>
                <strong>{selected.titre}</strong>
                <span>
                  {t.lastData} {formatDate(selected.createdAt, langue, t)}
                </span>
              </div>
              <span className="skuup-status-badge">
                {selected.status === "DRAFT" ? t.draftStatus : selected.status === "PUBLISHED" ? t.active : t.archivedStatus}
              </span>
            </div>
          )}
          {selected && <div
            className="skuup-announcement-editor-tabs"
            role="tablist"
            aria-label={t.editorDetail}
          >
            <button
              id="announcement-tab-edition"
              type="button"
              role="tab"
              aria-controls="announcement-editor-panel"
              aria-selected={tab === "edition"}
              className={tab === "edition" ? "is-active" : ""}
              onClick={() => setTab("edition")}
            >
              {t.edit}
            </button>
            <button
              id="announcement-tab-history"
              type="button"
              role="tab"
              aria-controls="announcement-editor-panel"
              aria-selected={tab === "historique"}
              className={tab === "historique" ? "is-active" : ""}
              onClick={() => setTab("historique")}
              disabled={!selected}
            >
              {t.history}
            </button>
          </div>}
          <div
            id="announcement-editor-panel"
            className={`skuup-announcement-editor-panel${tab === "edition" ? " is-editing" : ""}`}
            role="tabpanel"
            aria-labelledby={selected ? `announcement-tab-${tab === "edition" ? "edition" : "history"}` : "announcement-editor-title"}
          >
            {tab === "edition" ? (
              <>
                <p className="skuup-kicker">
                  {selected ? t.controlledEdit : t.newResource}
                </p>
                <h2 className="skuup-admin-modal-title" id="announcement-editor-title">
                  {selected ? t.editAnnouncement : t.createAnnouncement}
                </h2>
                <div className="skuup-announcement-editor-fields">
                <div className="skuup-admin-field">
                  <label htmlFor="announcement-title">{t.titleField}</label>
                  <input
                    ref={titleInputRef}
                    className="skuup-admin-input"
                    id="announcement-title"
                    name="titre"
                    required
                    maxLength={160}
                    autoComplete="off"
                    aria-invalid={formErrors.title ? true : undefined}
                    aria-describedby={formErrors.title ? "announcement-title-error announcement-title-count" : "announcement-title-count"}
                    value={title}
                    disabled={saving}
                    onChange={(event) => {
                      setTitle(event.target.value);
                      setError(null);
                      setFormErrors((current) => ({ ...current, title: undefined }));
                    }}
                  />
                  <span className="skuup-announcement-field-meta">
                    <span id="announcement-title-count">{title.length} / 160 · {t.titleGuidance}</span>
                    {formErrors.title && <span className="skuup-announcement-field-error" id="announcement-title-error">{formErrors.title}</span>}
                  </span>
                </div>
                <div className="skuup-admin-field">
                  <label htmlFor="announcement-message">{t.messageField}</label>
                  <textarea
                    ref={messageInputRef}
                    className="skuup-admin-input min-h-40"
                    id="announcement-message"
                    name="texte"
                    required
                    maxLength={2000}
                    aria-invalid={formErrors.message ? true : undefined}
                    aria-describedby={formErrors.message ? "announcement-message-error announcement-message-count" : "announcement-message-count"}
                    value={text}
                    disabled={saving}
                    onChange={(event) => {
                      setText(event.target.value);
                      setError(null);
                      setFormErrors((current) => ({ ...current, message: undefined }));
                    }}
                  />
                  <span className="skuup-announcement-field-meta">
                    <span id="announcement-message-count">{text.length} / 2 000 · {t.messageGuidance}</span>
                    {formErrors.message && <span className="skuup-announcement-field-error" id="announcement-message-error">{formErrors.message}</span>}
                  </span>
                </div>
                <div className="skuup-announcement-date-grid">
                  <p className="skuup-announcement-date-guidance">{t.dateOptional}</p>
                  <label className="skuup-admin-field">
                    {t.start}
                    <span className="skuup-admin-input skuup-admin-datetime-display">
                      <span aria-hidden="true">{displayDateTimeLocal(debutAt, t.locale)}</span>
                      <input
                        ref={startInputRef}
                        className="skuup-admin-datetime-native"
                        type="datetime-local"
                        lang={t.locale}
                        value={debutAt}
                        aria-label={t.start}
                        aria-invalid={formErrors.window ? true : undefined}
                        aria-describedby={formErrors.window ? "announcement-window-error" : undefined}
                        disabled={saving}
                        onChange={(event) => {
                          setDebutAt(event.target.value);
                          setError(null);
                          setFormErrors((current) => ({ ...current, window: undefined }));
                        }}
                      />
                    </span>
                  </label>
                  <label className="skuup-admin-field">
                    {t.end}
                    <span className="skuup-admin-input skuup-admin-datetime-display">
                      <span aria-hidden="true">{displayDateTimeLocal(finAt, t.locale)}</span>
                      <input
                        ref={endInputRef}
                        className="skuup-admin-datetime-native"
                        type="datetime-local"
                        lang={t.locale}
                        value={finAt}
                        aria-label={t.end}
                        aria-invalid={formErrors.window ? true : undefined}
                        aria-describedby={formErrors.window ? "announcement-window-error" : undefined}
                        disabled={saving}
                        onChange={(event) => {
                          setFinAt(event.target.value);
                          setError(null);
                          setFormErrors((current) => ({ ...current, window: undefined }));
                        }}
                      />
                    </span>
                  </label>
                  {formErrors.window && <p className="skuup-announcement-field-error skuup-announcement-window-error" id="announcement-window-error">{formErrors.window}</p>}
                </div>
                </div>
              </>
            ) : (
              <section
                className="skuup-admin-timeline"
                aria-label={t.history}
              >
                <p className="skuup-kicker">{t.announcementActivity}</p>
                <h2>{t.publicationHistory}</h2>
                {history.length ? (
                  <ol>
                    {history.map((entry) => {
                      const facts = historyFacts(entry, langue, t);
                      const hasBeforeAfter = facts.some((fact) => fact.before !== undefined);
                      return (
                        <li key={entry.id}>
                          <span
                            className="skuup-timeline-dot"
                            aria-hidden="true"
                          />
                          <div className="skuup-announcement-history-entry">
                            <strong>{eventLabel(entry, langue)}</strong>
                            <time dateTime={entry.createdAt}>
                              {formatDate(entry.createdAt, langue, t)}
                            </time>
                            <span>{entry.actor?.pseudo?.trim() || t.administrator}</span>
                            {facts.length > 0 && (
                              <section className="skuup-announcement-history-facts" aria-label={hasBeforeAfter ? t.changeSummary : t.recordedData}>
                                <span className="skuup-announcement-history-facts-title">
                                  {hasBeforeAfter ? t.changeSummary : t.recordedData}
                                </span>
                                <ul>
                                  {facts.map((fact) => (
                                    <li key={fact.field}>
                                      <strong>{fact.label}</strong>
                                      {fact.field === "texte" ? (
                                        <details>
                                          <summary>{fact.before !== undefined ? t.expandMessageChange : t.expandRecordedMessage}</summary>
                                          {fact.before !== undefined && (
                                            <div className="skuup-announcement-history-message">
                                              <strong>{t.before}</strong>
                                              <p>{fact.before}</p>
                                            </div>
                                          )}
                                          <div className="skuup-announcement-history-message">
                                            {fact.before !== undefined && <strong>{t.after}</strong>}
                                            <p>{fact.after ?? fact.value}</p>
                                          </div>
                                        </details>
                                      ) : fact.before !== undefined ? (
                                        <span className="skuup-announcement-history-diff">
                                          <span>{fact.before}</span>
                                          <span aria-hidden="true">→</span>
                                          <span>{fact.after}</span>
                                        </span>
                                      ) : (
                                        <span>{fact.value}</span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </section>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="skuup-admin-inline-empty">{t.noEvents}</p>
                )}
              </section>
            )}
          </div>
          {tab === "edition" && error && <p className="skuup-admin-alert skuup-admin-alert-error skuup-announcement-editor-error" role="alert" id="announcement-editor-error">{error}</p>}
          {tab === "edition" && <div className="skuup-announcement-editor-actions">
            <button type="button" className="skuup-button skuup-button-outline" onClick={() => !saving && setEditorOpen(false)} disabled={saving}>{t.cancel}</button>
            {selected && selected.status !== "ARCHIVED" && (
              <button
                type="button"
                className="skuup-button skuup-button-outline"
                onClick={() => void toggle(selected)}
                disabled={saving}
              >
                <span className="inline-flex items-center gap-1">{selected.status === "DRAFT" ? <SkkupIcon name="megaphone" size={16} /> : <SkkupIcon name="archiveBox" size={16} />}{selected.status === "DRAFT" ? t.publish : t.archive}</span>
              </button>
            )}
            {selected?.status === "ARCHIVED" && (
              <button type="button" className="skuup-button skuup-button-outline" onClick={() => void toggle(selected)} disabled={saving}>
                <span className="inline-flex items-center gap-1"><SkkupIcon name="archiveBox" size={16} />{t.restore}</span>
              </button>
            )}
            <button
              className="skuup-button skuup-button-primary"
              disabled={saving || selected?.status === "ARCHIVED"}
            >
              {saving ? t.saving : selected ? t.save : t.create}
            </button>
          </div>}
        </form></div>}
      </div>
    </Shell>
  );
}
