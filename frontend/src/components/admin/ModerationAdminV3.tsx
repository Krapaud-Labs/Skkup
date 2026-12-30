"use client";

import { useEffect, useMemo, useState } from "react";
import { ErreurApi } from "@/lib/api";
import {
  detailSignalement,
  listerSignalements,
  modifierSignalement,
  type SignalementAdmin,
} from "@/lib/admin";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import { Shell } from "@/components/admin/AdminSectionPage";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";

type StatusTab = "ALL" | SignalementAdmin["statut"];

function detectionLabel(type: string, en = false) {
  if (type === "HEARTBEAT_INTERVAL_IDENTIQUE") {
    return en ? "Repeated heartbeat interval" : "Intervalle de heartbeat répété";
  }
  return type;
}

function statusLabel(status: SignalementAdmin["statut"], en = false) {
  return status === "OUVERTE"
      ? en
      ? "Open"
      : "Ouverte"
    : status === "EXAMINEE"
      ? en
        ? "Examined"
        : "Examiné"
      : en
        ? "Ignored"
        : "Ignoré";
}

function reportId(id: string) {
  return id.replace(/^#+/, "").slice(-6).toUpperCase();
}

function receivedAtLabel(value: string, locale: string, en: boolean) {
  const date = new Date(value);
  const now = new Date();
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const daysAgo = Math.round((today - day) / 86_400_000);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  if (daysAgo === 0) return en ? `Today at ${time}` : `Aujourd’hui à ${time}`;
  if (daysAgo === 1) return en ? `Yesterday at ${time}` : `Hier à ${time}`;
  return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(date);
}

function statusClass(status: SignalementAdmin["statut"]) {
  return status === "OUVERTE"
    ? "skuup-status-badge-open"
    : status === "EXAMINEE"
      ? "skuup-status-badge-examined"
      : "skuup-status-badge-ignored";
}

export function ModerationAdminV3() {
  const { langue } = useLanguage();
  const en = langue === "en";
  const text = {
    title: en ? "Fraud alerts" : "Alertes anti-fraude",
    reports: en ? "Fraud alerts" : "Alertes anti-fraude",
    followedUsers: en ? "Affected users" : "Utilisateurs concernés",
    kpiTotal: en ? "Total alerts" : "Alertes totales",
    kpiOpen: en ? "Open" : "Ouvertes",
    kpiExamined: en ? "Examined" : "Examinés",
    kpiIgnored: en ? "Ignored" : "Ignorés",
    kpiUsers: en ? "Affected users" : "Utilisateurs concernés",
    preview: en ? "Fraud alert details" : "Détail de l’alerte anti-fraude",
    filters: en ? "Alert filters" : "Filtres des alertes",
    search: en ? "Search an alert" : "Rechercher une alerte",
    placeholder: en
      ? "Alert, username or identifier"
      : "Alerte, pseudo ou identifiant",
    status: en ? "Status" : "Statut",
    typeReason: en ? "Detection type" : "Type de détection",
    all: en ? "All" : "Tous",
    empty: en
      ? "No alert was returned by the contract."
      : "Aucune alerte renvoyée par le contrat.",
    listHeading: en ? "Alert list" : "Liste des alertes",
    reportObject: en ? "Detection" : "Détection",
    reportedBy: en ? "User" : "Utilisateur",
    target: en ? "Session" : "Session",
    previous: en ? "Previous page" : "Page précédente",
    next: en ? "Next page" : "Page suivante",
    detail: en ? "Fraud alert detail" : "Détail de l’alerte anti-fraude",
    loading: en
      ? "Loading details and evidence…"
      : "Chargement du détail et des preuves…",
    details: en ? "Alert details" : "Détails de l’alerte",
    userData: en ? "Associated user" : "Utilisateur associé",
    user: en ? "User" : "Utilisateur",
    email: en ? "Email" : "E-mail",
    received: en ? "Received on" : "Reçu le",
    evidence: en ? "Alert details" : "Détails de l’alerte",
    noDetails: en
      ? "No detail was provided by the contract."
      : "Aucun détail fourni dans le contrat.",
    session: en ? "Session" : "Session",
    platform: en ? "Platform" : "Plateforme",
    stream: en ? "Stream" : "Flux",
    view: en ? "View" : "Voir",
    closeDialog: en ? "Close alert details" : "Fermer le détail de l’alerte",
    timeline: en ? "Alert timeline" : "Historique de l’alerte",
    noActions: en ? "No treatment recorded." : "Aucun traitement enregistré.",
    note: en ? "Moderation note" : "Note de modération",
    notePlaceholder: en
      ? "Note visible only to the moderation team"
      : "Note visible uniquement par l’équipe de modération",
    markReviewed: en ? "Mark as reviewed" : "Marquer comme traitée",
    close: en ? "Ignore" : "Ignorer",
    emptyDetail: en ? "Select an alert" : "Sélectionnez une alerte",
    emptyDetailText: en
      ? "Evidence and information appear only after reading the API contract."
      : "Les preuves et informations s’afficheront uniquement après lecture du contrat API.",
    loadError: en
      ? "Unable to load alerts."
      : "Impossible de charger les alertes.",
    loadingReports: en ? "Loading alerts…" : "Chargement des alertes…",
    detailError: en
      ? "Unable to load alert details."
      : "Impossible de charger le détail de l’alerte.",
    updateError: en
      ? "Unable to process the alert."
      : "Traitement de l’alerte impossible.",
    reviewedMessage: en ? "Alert marked as reviewed." : "Alerte marquée comme traitée.",
    ignoredMessage: en ? "Alert ignored." : "Alerte ignorée.",
    forbidden: en
      ? "This action is restricted to authorised administrators."
      : "Cette action est réservée aux administrateurs autorisés.",
    retry: en ? "Try again" : "Réessayer",
    locale: en ? "en-US" : "fr-FR",
  };
  const [items, setItems] = useState<SignalementAdmin[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [tab, setTab] = useState<StatusTab>("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingReports, setLoadingReports] = useState(true);
  const [reportsLoaded, setReportsLoaded] = useState(false);
  const messageErreur = (exception: unknown, fallback: string) =>
    exception instanceof ErreurApi && exception.statut === 403
      ? text.forbidden
      : fallback;

  useEffect(() => {
    void listerSignalements()
      .then((loaded) => { setItems(loaded); setSelectedItemId(loaded[0]?.id ?? null); setReportsLoaded(true); })
      .catch((exception) => {
        const fallback =
          exception instanceof ErreurApi && exception.statut === 403
            ? text.forbidden
            : text.loadError;
        publierNotificationDashboard(text.title, fallback, "error");
      })
      .finally(() => setLoadingReports(false));
  }, [text.forbidden, text.loadError, text.title]);
  const counts = useMemo(
    () => ({
      all: items.length,
      open: items.filter((item) => item.statut === "OUVERTE").length,
      examined: items.filter((item) => item.statut === "EXAMINEE").length,
      ignored: items.filter((item) => item.statut === "IGNOREE").length,
    }),
    [items],
  );
  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (tab === "ALL" || item.statut === tab) &&
          (!query.trim() ||
            `${item.id} ${item.type} ${item.user.pseudo} ${item.user.email}`
              .toLocaleLowerCase()
              .includes(query.trim().toLocaleLowerCase())),
      ),
    [items, query, tab],
  );
  const visible = filtered;
  const selectedPreview = visible.find((item) => item.id === selectedItemId) ?? visible[0] ?? null;
  async function updatePreview(item: SignalementAdmin, status: "EXAMINEE" | "IGNOREE") {
    setLoading(true);
    try {
      const current = await detailSignalement(item.id);
      const next = await modifierSignalement(current.id, status);
      setItems((all) => all.map((candidate) => (candidate.id === next.id ? { ...candidate, ...next } : candidate)));
      publierNotificationDashboard(text.title, status === "EXAMINEE" ? text.reviewedMessage : text.ignoredMessage);
    } catch (exception) {
      const message = messageErreur(exception, text.updateError);
      publierNotificationDashboard(text.title, message, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Shell section="moderation" title={text.title}>
      <div className="skuup-moderation-admin-v3">
        <div className="skuup-moderation-kpis" aria-label={text.title}>
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="flag" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{text.kpiTotal}</span>
            <strong>{loadingReports || !reportsLoaded ? "…" : counts.all}</strong>
          </article>
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="clock" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{text.kpiOpen}</span>
            <strong>{loadingReports || !reportsLoaded ? "…" : counts.open}</strong>
          </article>
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="eye" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{text.kpiExamined}</span>
            <strong>{loadingReports || !reportsLoaded ? "…" : counts.examined}</strong>
          </article>
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="statusCheck" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{text.kpiIgnored}</span>
            <strong>{loadingReports || !reportsLoaded ? "…" : counts.ignored}</strong>
          </article>
        </div>
        <section
          id="moderation-workspace"
          className="skuup-moderation-workspace skuup-moderation-workspace-master-detail"
        >
          <div className="skuup-premium-panel skuup-moderation-list">
            <h2 className="skuup-moderation-list-title"><SkkupIcon name="flag" size={26} />{text.listHeading}</h2>
            <div className="skuup-moderation-filters">
              <label>
                <span className="inline-flex items-center gap-1"><SkkupIcon name="magnifier" size={16} />{text.search}</span>
                <input
                  className="skuup-admin-input"
                  aria-label={text.search}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={text.placeholder}
                />
              </label>
              <div className="skuup-moderation-status-tabs" role="group" aria-label={text.status}>
                {([
                  ["ALL", text.all, counts.all],
                  ["OUVERTE", statusLabel("OUVERTE", en), counts.open],
                  ["EXAMINEE", statusLabel("EXAMINEE", en), counts.examined],
                  ["IGNOREE", statusLabel("IGNOREE", en), counts.ignored],
                ] as [StatusTab, string, number][]).map(([value, label, count]) => (
                  <button key={value} type="button" className={`skuup-admin-neon-filter ${tab === value ? "is-active" : ""}`} aria-pressed={tab === value} onClick={() => setTab(value)}>
                    {label} <span>({loadingReports || !reportsLoaded ? "…" : count})</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="skuup-moderation-record-columns" aria-hidden="true">
              <span>#</span><span>{text.reportObject}</span><span>{text.reportedBy}</span><span>{text.target}</span><span>{text.status}</span>
            </div>
            <div className="skuup-moderation-records skuup-admin-scroll-area" tabIndex={0} aria-label={en ? "Fraud alerts, scrollable" : "Alertes anti-fraude, défilables"} aria-busy={loadingReports}>
              {loadingReports ? <p role="status" className="skuup-admin-inline-empty">{text.loadingReports}</p> : !reportsLoaded ? <button className="skuup-button skuup-button-outline" type="button" onClick={() => { setLoadingReports(true); void listerSignalements().then((loaded) => { setItems(loaded); setSelectedItemId(loaded[0]?.id ?? null); setReportsLoaded(true); }).catch((exception) => { const message = messageErreur(exception, text.loadError); publierNotificationDashboard(text.title, message, "error"); }).finally(() => setLoadingReports(false)); }}>{en ? "Retry" : "Réessayer"}</button> : visible.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={selectedPreview?.id === item.id}
                  className={`skuup-moderation-record ${selectedPreview?.id === item.id ? "is-selected" : ""}`}
                  onClick={() => setSelectedItemId(item.id)}
                >
                  <span className="skuup-moderation-record-id">
                    #{reportId(item.id)}
                  </span>
                  <span className="skuup-moderation-record-subject"><SkkupIcon name="flag" size={22} />{detectionLabel(item.type, en)}</span>
                  <span>{item.user.pseudo}</span>
                  <span>{item.watchSession ? `${item.watchSession.platform} · ${item.watchSession.id} · ${item.watchSession.statut}` : "—"}</span>
                  <span className={`skuup-status-badge ${statusClass(item.statut)}`}>
                    {statusLabel(item.statut, en)}
                  </span>
                </button>
              ))}
              {!loadingReports && reportsLoaded && !visible.length && (
                <p className="skuup-admin-inline-empty">{text.empty}</p>
              )}
            </div>
          </div>
          <aside className="skuup-premium-panel skuup-moderation-preview" aria-labelledby="moderation-preview-title">
            {selectedPreview ? <>
              <div className="skuup-admin-panel-heading">
                <div>
                  <p className="skuup-kicker">{text.preview}</p>
                  <h2 id="moderation-preview-title">#{reportId(selectedPreview.id)}</h2>
                </div>
                <span className={`skuup-status-badge ${statusClass(selectedPreview.statut)}`}>{statusLabel(selectedPreview.statut, en)}</span>
              </div>
              <dl className="skuup-moderation-preview-facts">
                <div><dt>{text.user}</dt><dd>{selectedPreview.user.pseudo} (ID : {selectedPreview.user.id})</dd></div>
                <div><dt>{text.target}</dt><dd>{selectedPreview.watchSession ? `${selectedPreview.watchSession.platform} · ${selectedPreview.watchSession.id}${selectedPreview.watchSession.streamExternalId ? ` · ${selectedPreview.watchSession.streamExternalId}` : ""} · ${selectedPreview.watchSession.statut}` : "—"}</dd></div>
                <div><dt>{text.typeReason}</dt><dd>{detectionLabel(selectedPreview.type, en)}</dd></div>
                <div><dt>{text.received}</dt><dd>{receivedAtLabel(selectedPreview.createdAt, text.locale, en)}</dd></div>
              </dl>
              <section className="skuup-moderation-preview-evidence">
                <h3>{text.evidence}</h3>
                <p>{selectedPreview.details || text.noDetails}</p>
              </section>
              {selectedPreview.statut === "OUVERTE" && <div className="skuup-moderation-preview-actions"><button type="button" className="skuup-button skuup-button-primary" disabled={loading} onClick={() => void updatePreview(selectedPreview, "EXAMINEE")}>{text.markReviewed}</button><button type="button" className="skuup-button skuup-button-outline" disabled={loading} onClick={() => void updatePreview(selectedPreview, "IGNOREE")}>{text.close}</button></div>}
            </> : <>
              <p className="skuup-kicker">{text.preview}</p>
              <h2 id="moderation-preview-title">{loadingReports ? text.loadingReports : text.empty}</h2>
            </>}
          </aside>

        </section>
      </div>
    </Shell>
  );
}
