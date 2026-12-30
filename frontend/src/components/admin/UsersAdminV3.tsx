"use client";

import { useEffect, useMemo, useState } from "react";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import {
  listerUtilisateursAdmin,
  modifierStatutUtilisateurAdmin,
  recupererResumeUtilisateursAdmin,
  type ResumeUtilisateursAdmin,
  type UtilisateurAdmin,
} from "@/lib/admin";
import { Shell } from "@/components/admin/AdminSectionPage";
import { useAdminDialog } from "@/components/admin/useAdminDialog";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export function UsersAdminV3() {
  const { langue } = useLanguage();
  const en = langue === "en";
  const formatCount = (value: number | null | undefined) =>
    Number.isFinite(value)
      ? new Intl.NumberFormat(en ? "en-US" : "fr-FR").format(value as number)
      : "—";
  const text = {
    title: en ? "Users" : "Utilisateurs",
    disable: en ? "Disable account" : "Désactiver le compte",
    enable: en ? "Enable account" : "Activer le compte",
    empty: en
      ? "No user matches the filters."
      : "Aucun utilisateur ne correspond aux filtres.",
    search: en ? "Search a user" : "Rechercher un utilisateur",
    searchPlaceholder: en ? "Search by username…" : "Rechercher un utilisateur (pseudo)…",
    role: en ? "Role" : "Rôle",
    status: en ? "Status" : "Statut",
    filters: en ? "Filters" : "Filtres",
    openFilters: en ? "Open user filters" : "Ouvrir les filtres utilisateurs",
    all: en ? "All" : "Tous",
    allRoles: en ? "All roles" : "Tous les rôles",
    admin: en ? "Administrator" : "Administrateur",
    member: en ? "User" : "Utilisateur",
    active: en ? "Active" : "Actifs",
    disabled: en ? "Disabled" : "Désactivés",
    newUsers: en ? "New (7 days)" : "Nouveaux (7 jours)",
    account: en ? "Account preview" : "Aperçu du compte",
    accountActivity: en ? "Account activity" : "Activité du compte",
    pseudo: en ? "Username" : "Pseudo",
    points: en ? "Points balance" : "Solde de points",
    scratchCards: en ? "Scratch cards" : "Cartes à gratter",
    raffleTickets: en ? "Raffle tickets" : "Tickets de tirage",
    streak: en ? "Login streak" : "Série de connexion",
    pointsUnit: "pts",
    dayUnit: (count: number) => en
      ? count === 1 ? "day" : "days"
      : count === 1 ? "jour" : "jours",
    loadError: en
      ? "Unable to load users."
      : "Impossible de charger les utilisateurs.",
    loading: en ? "Loading accounts…" : "Chargement des comptes…",
    statusError: en
      ? "Unable to update the status."
      : "Modification du statut impossible.",
    forbidden: en
      ? "This action is restricted to authorised administrators."
      : "Cette action est réservée aux administrateurs autorisés.",
    statusUpdated: (pseudo: string, actif: boolean) => en
      ? `Account ${pseudo} ${actif ? "enabled" : "disabled"}.`
      : `Le compte ${pseudo} a été ${actif ? "activé" : "désactivé"}.`,
    roleLabel: (role: UtilisateurAdmin["role"]) => {
      return role === "ADMIN" ? (en ? "Administrator" : "Administrateur") : (en ? "User" : "Utilisateur");
    },
    activeStatus: en ? "Active" : "Actif",
    disabledStatus: en ? "Disabled" : "Désactivé",
    confirm: (action: string, pseudo: string) =>
      en
        ? `Confirm: ${action} account ${pseudo}?`
        : `Confirmer : ${action} le compte ${pseudo} ?`,
    confirmTitle: en ? "Confirm account status" : "Confirmer le statut du compte",
    confirmHelp: en
      ? "This change affects the user's ability to access Skkup."
      : "Ce changement affecte la capacité de cette personne à accéder à Skkup.",
    cancel: en ? "Cancel" : "Annuler",
    confirmAction: en ? "Confirm" : "Confirmer",
  };
  const [items, setItems] = useState<UtilisateurAdmin[]>([]);
  const [summary, setSummary] = useState<ResumeUtilisateursAdmin | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("TOUS");
  const [status, setStatus] = useState("TOUS");
  const [loading, setLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [reloadAttempt, setReloadAttempt] = useState(0);
  const [pending, setPending] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<UtilisateurAdmin | null>(null);
  const statusDialogRef = useAdminDialog<HTMLElement>(Boolean(statusTarget), () => setStatusTarget(null));
  useEffect(() => {
    void listerUtilisateursAdmin("")
      .then((loaded) => { setItems(loaded); setSelectedId(loaded[0]?.id ?? null); setDataLoaded(true); })
      .catch((exception: unknown) => {
        const message = exception instanceof ErreurApi && exception.statut === 403
          ? text.forbidden
          : text.loadError;
        publierNotificationDashboard(text.title, message, "error");
      })
      .finally(() => setLoading(false));
  }, [reloadAttempt, text.forbidden, text.loadError, text.title]);
  useEffect(() => {
    void recupererResumeUtilisateursAdmin()
      .then(setSummary)
      .catch(() => {
        setSummary(null);
        publierNotificationDashboard(text.title, text.loadError, "error");
      })
      .finally(() => setSummaryLoading(false));
  }, [text.loadError, text.title]);
  const visible = useMemo(
    () =>
      items.filter(
        (item) =>
          `${item.pseudo} ${item.email}`
            .toLocaleLowerCase()
            .includes(query.toLocaleLowerCase()) &&
          (role === "TOUS" || item.role === role) &&
          (status === "TOUS" ||
            (status === "ACTIF" ? item.actif : !item.actif)),
      ),
    [items, query, role, status],
  );
  const selected = visible.find((item) => item.id === selectedId) ?? visible[0] ?? null;
  async function toggle(item: UtilisateurAdmin) {
    setStatusTarget(item);
  }
  async function confirmStatusChange() {
    if (!statusTarget) return;
    const item = statusTarget;
    setStatusTarget(null);
    setPending(item.id);
    try {
      const result = await modifierStatutUtilisateurAdmin(item.id, !item.actif);
      setItems((all) =>
        all.map((current) =>
          current.id === result.id
            ? { ...current, actif: result.actif }
            : current,
        ),
      );
      void recupererResumeUtilisateursAdmin().then(setSummary).catch(() => {
        setSummary(null);
        publierNotificationDashboard(text.title, text.loadError, "error");
      });
      publierNotificationDashboard(text.title, text.statusUpdated(item.pseudo, result.actif));
    } catch (exception: unknown) {
      const message = exception instanceof ErreurApi && exception.statut === 403
        ? text.forbidden
        : exception instanceof ErreurApi
          ? exception.message
          : text.statusError;
      publierNotificationDashboard(text.title, message, "error");
    } finally {
      setPending(null);
    }
  }
  return (
    <Shell section="users" title={text.title}>
      <div className="skuup-users-admin-v3">
        <div className="skuup-users-kpis">
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="userGroup" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{en ? "Total users" : "Utilisateurs total"}</span>
            <strong>{summaryLoading ? "…" : summary?.total != null ? formatCount(summary.total) : "—"}</strong>
          </article>
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="statusCheck" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{en ? "Active accounts" : "Comptes actifs"}</span>
            <strong>{summaryLoading ? "…" : summary?.actifs != null ? formatCount(summary.actifs) : "—"}</strong>
          </article>
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="shield" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{en ? "Disabled accounts" : "Comptes désactivés"}</span>
            <strong>{summaryLoading ? "…" : summary?.desactives != null ? formatCount(summary.desactives) : "—"}</strong>
          </article>
          <article>
            <span className="skuup-admin-kpi-icon"><SkkupIcon name="userNew" size={52} sizes="(max-width: 900px) 2.55rem, 3.25rem" /></span>
            <span>{text.newUsers}</span>
            <strong>{summaryLoading ? "…" : summary?.nouveaux7Jours != null ? formatCount(summary.nouveaux7Jours) : "—"}</strong>
          </article>
        </div>
        <div className="skuup-users-master-detail">
          <section className="skuup-premium-panel skuup-users-table-panel">
            <h2 className="skuup-users-panel-title"><SkkupIcon name="userGroup" size={26} />{en ? "User list" : "Liste des utilisateurs"}</h2>
            <div className="skuup-admin-toolbar">
              <label className="skuup-admin-search">
                <span className="sr-only">{text.search}</span>
                <span className="skuup-users-search-field">
                  <SkkupIcon name="magnifier" size={22} aria-hidden="true" />
                  <input
                    aria-label={text.search}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={text.searchPlaceholder}
                  />
                </span>
              </label>
              <details className="skuup-users-filter-menu">
                <summary aria-label={text.openFilters}>
                  <SkkupIcon name="chevronDown" size={18} aria-hidden="true" />
                  <span>{text.filters}</span>
                </summary>
                <div className="skuup-users-filter-popover" role="group" aria-label={text.filters}>
                  <label className="skuup-admin-filter">
                    {text.role}
                    <select
                      aria-label={text.role}
                      value={role}
                      onChange={(event) => setRole(event.target.value)}
                    >
                      <option value="TOUS">{text.allRoles}</option>
                      <option value="ADMIN">{text.admin}</option>
                      <option value="VIEWER">{text.member}</option>
                    </select>
                  </label>
                  <label className="skuup-admin-filter">
                    {text.status}
                    <select
                      aria-label={text.status}
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                    >
                      <option value="TOUS">{text.all}</option>
                      <option value="ACTIF">{text.active}</option>
                      <option value="INACTIF">{text.disabled}</option>
                    </select>
                  </label>
                </div>
              </details>
            </div>
            <p className="skuup-users-table-scroll-hint" aria-hidden="true">
              {en ? "Swipe horizontally to see every column." : "Faites défiler horizontalement pour voir toutes les colonnes."}
            </p>
            <div className="skuup-users-table-wrap skuup-admin-scroll-area" tabIndex={0} aria-label={en ? "User table" : "Table des utilisateurs"} aria-busy={loading}>
              <table>
                <thead>
                  <tr>
                    <th>{text.pseudo}<SkkupIcon name="chevronDown" size={14} aria-hidden="true" /></th>
                    <th>{text.role}</th>
                    <th>{text.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? <tr><td colSpan={3} role="status">{text.loading}</td></tr> : !dataLoaded ? <tr><td colSpan={3}><button className="skuup-button skuup-button-outline" type="button" onClick={() => { setLoading(true); setReloadAttempt((attempt) => attempt + 1); }}>{en ? "Retry" : "Réessayer"}</button></td></tr> : !visible.length ? (
                    <tr className="skuup-users-empty-row">
                      <td colSpan={3}>
                        <p className="skuup-admin-inline-empty skuup-users-empty-message">{text.empty}</p>
                      </td>
                    </tr>
                  ) : visible.map((item) => (
                    <tr
                      className={selected?.id === item.id ? "is-selected" : undefined}
                      key={item.id}
                    >
                      <td>
                        <button
                          type="button"
                          className="skuup-user-select"
                          onClick={() => setSelectedId(item.id)}
                          aria-current={selected?.id === item.id ? "true" : undefined}
                        >
                          <SkkupIcon name="userAvatar" size={30} aria-hidden="true" />
                          <strong>{item.pseudo}</strong>
                        </button>
                      </td>
                      <td>
                        <span className="skuup-status-badge">
                          <SkkupIcon name="cube" size={16} aria-hidden="true" />
                          {text.roleLabel(item.role)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={
                            item.actif
                              ? "skuup-users-status-active"
                              : "skuup-users-status-off"
                          }
                        >
                          {!item.actif && <SkkupIcon name="userDisabled" size={16} />}
                          <span className="skuup-users-status-dot" aria-hidden="true" />
                          {item.actif ? text.activeStatus : text.disabledStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <aside className="skuup-premium-panel skuup-user-preview" aria-labelledby="user-preview-heading">
            <h2 className="skuup-users-panel-title" id="user-preview-heading"><SkkupIcon name="userAvatar" size={26} />{text.account}</h2>
            {selected ? <>
              <div className="skuup-user-profile-card">
              <div className="skuup-user-preview-identity">
                <span className="skuup-user-preview-avatar" aria-hidden="true"><SkkupIcon name="userAvatar" size={58} /></span>
                <div className="skuup-admin-panel-heading">
                <div>
                  <h3>{selected.pseudo}</h3>
                </div>
                <span className={selected.actif ? "skuup-users-status-active" : "skuup-users-status-off"}>
                  <span className="skuup-users-status-dot" aria-hidden="true" />
                  {selected.actif ? text.activeStatus : text.disabledStatus}
                </span>
                </div>
              </div>
              <dl className="skuup-user-preview-facts skuup-user-preview-facts--identity">
                <div><dt><span className="skuup-user-preview-fact-icon" aria-hidden="true"><SkkupIcon name="userAvatar" size={23} /></span><span>{text.pseudo}</span></dt><dd>{selected.pseudo}</dd></div>
                <div><dt><span className="skuup-user-preview-fact-icon" aria-hidden="true"><SkkupIcon name="cube" size={23} /></span><span>{text.role}</span></dt><dd>{text.roleLabel(selected.role)}</dd></div>
                <div><dt><span className="skuup-user-preview-fact-icon" aria-hidden="true"><SkkupIcon name="statusCheck" size={23} /></span><span>{text.status}</span></dt><dd>{selected.actif ? text.activeStatus : text.disabledStatus}</dd></div>
              </dl>
              <section className="skuup-user-preview-activity" aria-labelledby="user-preview-activity-heading">
                <h3 id="user-preview-activity-heading">{text.accountActivity}</h3>
                <dl className="skuup-user-preview-facts skuup-user-preview-facts--activity">
                  <div><dt><span className="skuup-user-preview-fact-icon" aria-hidden="true"><SkkupIcon name="points" size={23} /></span><span>{text.points}</span></dt><dd>{formatCount(selected.soldePoints)} {text.pointsUnit}</dd></div>
                  <div><dt><span className="skuup-user-preview-fact-icon" aria-hidden="true"><SkkupIcon name="scratchCard" size={23} /></span><span>{text.scratchCards}</span></dt><dd>{formatCount(selected._count.scratchCards)}</dd></div>
                  <div><dt><span className="skuup-user-preview-fact-icon" aria-hidden="true"><SkkupIcon name="ticket" size={23} /></span><span>{text.raffleTickets}</span></dt><dd>{formatCount(selected._count.raffleTickets)}</dd></div>
                  <div><dt><span className="skuup-user-preview-fact-icon" aria-hidden="true"><SkkupIcon name="trendingUp" size={23} /></span><span>{text.streak}</span></dt><dd>{formatCount(selected.streakActuel)} {text.dayUnit(selected.streakActuel)}</dd></div>
                </dl>
              </section>
              </div>
              <div className="skuup-user-preview-actions">
                {selected.actif ? (
                  <button type="button" className="skuup-button skuup-button-outline" disabled={pending === selected.id} onClick={() => void toggle(selected)}><SkkupIcon name="userDisabled" size={18} />{pending === selected.id ? "…" : text.disable}</button>
                ) : (
                  <button type="button" className="skuup-button skuup-button-primary" disabled={pending === selected.id} onClick={() => void toggle(selected)}><SkkupIcon name="play" size={18} />{pending === selected.id ? "…" : text.enable}</button>
                )}
              </div>
            </> : <>
              <p className="skuup-user-preview-empty" role={loading ? "status" : undefined}>{loading ? text.loading : text.empty}</p>
            </>}
          </aside>
        </div>
      </div>
      {statusTarget && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setStatusTarget(null); }}>
        <section ref={statusDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-users-status-dialog" role="dialog" aria-modal="true" aria-labelledby="user-status-dialog-title" aria-describedby="user-status-dialog-description">
          <p className="skuup-kicker">{text.title}</p>
          <h2 className="skuup-admin-modal-title" id="user-status-dialog-title">{text.confirmTitle}</h2>
          <p id="user-status-dialog-description">{text.confirm(statusTarget.actif ? (en ? "disable" : "désactiver") : (en ? "enable" : "réactiver"), statusTarget.pseudo)}</p>
          <p>{text.confirmHelp}</p>
          <div className="skuup-users-status-actions">
            <button type="button" className="skuup-button skuup-button-outline" onClick={() => setStatusTarget(null)} disabled={Boolean(pending)}>{text.cancel}</button>
            <button type="button" className="skuup-button skuup-button-primary" onClick={() => void confirmStatusChange()} disabled={Boolean(pending)}>{pending ? "…" : text.confirmAction}</button>
          </div>
        </section>
      </div>}
    </Shell>
  );
}
