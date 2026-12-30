"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { Shell } from "@/components/admin/AdminSectionPage";
import { useAdminDialog } from "@/components/admin/useAdminDialog";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { creerSponsor, listerSponsors, modifierSponsor, supprimerSponsor, type SponsorAdmin } from "@/lib/admin";
import { SkkupIcon } from "@/components/ui/SkkupIcon";

const labels = {
  fr: { kicker: "Vitrine publique", title: "Partenaires", intro: "Ajoutez les partenaires réels de Skkup. Un partenaire reste invisible sur la vitrine tant qu’il n’est pas publié.", add: "Ajouter un partenaire", name: "Nom du partenaire", logo: "URL du logo (facultative)", site: "Site web HTTPS du partenaire (facultatif)", create: "Créer comme brouillon", save: "Enregistrer", cancel: "Annuler", edit: "Modifier", delete: "Supprimer", deleteTitle: "Supprimer ce partenaire ?", deleteDescription: (name: string) => `Le partenaire « ${name} » sera supprimé et disparaîtra de la vitrine.`, deleteLots: (count: number) => count === 1 ? "Le lot associé sera conservé et dissocié du partenaire. Le fournisseur enregistré sur le lot ne changera pas." : `Les ${count} lots associés seront conservés et dissociés du partenaire. Le fournisseur enregistré sur chaque lot ne changera pas.`, deleteNoLots: "Aucun lot n’est associé à ce partenaire.", confirmDelete: "Supprimer définitivement", deleting: "Suppression…", deleted: "Partenaire supprimé.", deleteError: "Impossible de supprimer ce partenaire.", publish: "Publier", unpublish: "Retirer de la vitrine", published: "Publié", draft: "Brouillon", active: "Actif", inactive: "Inactif", count: (n: number) => `${n} lot(s) associé(s)`, empty: "Aucun partenaire enregistré. Ajoutez un partenaire pour commencer.", loading: "Chargement des partenaires…", loadError: "Impossible de charger les partenaires.", saveError: "Impossible d’enregistrer ce partenaire.", saved: "Partenaire enregistré.", required: "Le nom est obligatoire.", noLogo: "Aucun logo fourni", status: "Publication", listTitle: "Liste des partenaires", scrollRegionLabel: "Défilement de la liste des partenaires", kpisLabel: "Indicateurs des partenaires", total: "Partenaires", storefront: "En vitrine", drafts: "Brouillons", linkedLots: "Lots associés" },
  en: { kicker: "Public storefront", title: "Partners", intro: "Add Skkup’s real partners. A partner stays off the storefront until published.", add: "Add a partner", name: "Partner name", logo: "Logo URL (optional)", site: "Partner HTTPS website (optional)", create: "Create as draft", save: "Save", cancel: "Cancel", edit: "Edit", delete: "Delete", deleteTitle: "Delete this partner?", deleteDescription: (name: string) => `Partner “${name}” will be deleted and removed from the storefront.`, deleteLots: (count: number) => count === 1 ? "The linked prize will be kept and detached from this partner. Its saved supplier name will not change." : `${count} linked prizes will be kept and detached from this partner. Their saved supplier names will not change.`, deleteNoLots: "No prizes are linked to this partner.", confirmDelete: "Delete permanently", deleting: "Deleting…", deleted: "Partner deleted.", deleteError: "Unable to delete this partner.", publish: "Publish", unpublish: "Remove from storefront", published: "Published", draft: "Draft", active: "Active", inactive: "Inactive", count: (n: number) => `${n} linked prize(s)`, empty: "No partners saved. Add a partner to get started.", loading: "Loading partners…", loadError: "Unable to load partners.", saveError: "Unable to save this partner.", saved: "Partner saved.", required: "A name is required.", noLogo: "No logo provided", status: "Publication", listTitle: "Partner list", scrollRegionLabel: "Scroll partner list", kpisLabel: "Partner metrics", total: "Partners", storefront: "On storefront", drafts: "Drafts", linkedLots: "Linked prizes" },
} as const;

export function PartnersAdmin() {
  const { langue } = useLanguage();
  const t = labels[langue];
  const [items, setItems] = useState<SponsorAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editing, setEditing] = useState<SponsorAdmin | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deletionTarget, setDeletionTarget] = useState<SponsorAdmin | null>(null);
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [siteUrl, setSiteUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const addPartnerButtonRef = useRef<HTMLButtonElement>(null);
  const focusAddPartnerAfterDelete = useRef(false);
  const formDialogRef = useAdminDialog<HTMLElement>(dialogOpen, () => { if (!saving) closeForm(); });
  const deleteDialogRef = useAdminDialog<HTMLElement>(Boolean(deletionTarget), () => { if (!deleting) setDeletionTarget(null); });

  useEffect(() => {
    if (!deletionTarget && focusAddPartnerAfterDelete.current) {
      focusAddPartnerAfterDelete.current = false;
      addPartnerButtonRef.current?.focus({ preventScroll: true });
    }
  }, [deletionTarget]);

  useEffect(() => {
    let active = true;
    void listerSponsors()
      .then((loaded) => { if (active) { setItems(loaded); setDataLoaded(true); } })
      .catch(() => { if (active) setError(t.loadError); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t.loadError]);

  function openCreate() {
    setEditing(null); setName(""); setLogoUrl(""); setSiteUrl(""); setDialogOpen(true); setNotice(null); setError(null);
  }

  function openEdit(item: SponsorAdmin) {
    setEditing(item); setName(item.nom); setLogoUrl(item.logoUrl ?? ""); setSiteUrl(item.siteUrl ?? ""); setDialogOpen(true); setNotice(null); setError(null);
  }

  function closeForm() {
    if (saving) return;
    setDialogOpen(false);
    setEditing(null);
    setError(null);
  }

  async function deletePartner() {
    if (!deletionTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    setNotice(null);
    try {
      await supprimerSponsor(deletionTarget.id);
      setItems((current) => current.filter((item) => item.id !== deletionTarget.id));
      focusAddPartnerAfterDelete.current = true;
      setDeletionTarget(null);
      publierNotificationDashboard(t.title, t.deleted, "success");
    } catch (caught) {
      setDeleteError(caught instanceof ErreurApi ? caught.message : t.deleteError);
    } finally {
      setDeleting(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) { setError(t.required); return; }
    setSaving(true); setError(null); setNotice(null);
    try {
      const saved = editing
        ? await modifierSponsor(editing.id, { nom: name.trim(), logoUrl: logoUrl.trim() || null, siteUrl: siteUrl.trim() || null })
        : await creerSponsor(name.trim(), logoUrl.trim() || undefined, siteUrl.trim() || undefined);
      setItems((current) => editing ? current.map((item) => item.id === saved.id ? saved : item) : [...current, saved].sort((a, b) => a.nom.localeCompare(b.nom)));
      setEditing(null); setName(""); setLogoUrl(""); setSiteUrl(""); setDialogOpen(false); setNotice(t.saved);
      publierNotificationDashboard(t.title, t.saved, "success");
    } catch (caught) {
      setError(caught instanceof ErreurApi ? caught.message : t.saveError);
    } finally { setSaving(false); }
  }

  async function togglePublication(item: SponsorAdmin) {
    setError(null); setNotice(null);
    try {
      const updated = await modifierSponsor(item.id, { publie: !item.publie });
      setItems((current) => current.map((candidate) => candidate.id === item.id ? updated : candidate));
      setNotice(updated.publie ? t.published : t.draft);
    } catch (caught) {
      setError(caught instanceof ErreurApi ? caught.message : t.saveError);
    }
  }

  const formatCount = (value: number) => new Intl.NumberFormat(langue === "en" ? "en-US" : "fr-FR").format(value);
  const kpis = [
    { label: t.total, value: items.length, icon: "userGroup" as const },
    { label: t.storefront, value: items.filter((item) => item.publie).length, icon: "eye" as const },
    { label: t.drafts, value: items.filter((item) => !item.publie).length, icon: "statusPending" as const },
    { label: t.linkedLots, value: items.reduce((total, item) => total + item._count.lots, 0), icon: "inventoryStack" as const },
  ];

  return <Shell section="partners" title={t.title}>
    <div className="skuup-admin-partners-page">
      <p className="skuup-admin-partners-intro">{t.intro}</p>
      <section className="skuup-admin-partners-kpis" aria-label={t.kpisLabel}>
        {kpis.map((kpi) => <article key={kpi.label}>
          <span className="skuup-admin-kpi-icon" aria-hidden="true"><SkkupIcon name={kpi.icon} size={52} sizes="3.25rem" /></span>
          <span>{kpi.label}</span>
          <strong>{loading || !dataLoaded ? "—" : formatCount(kpi.value)}</strong>
        </article>)}
      </section>
      <section className="skuup-dashboard-panel skuup-admin-partners-panel" aria-labelledby="partners-admin-list-title">
        <div className="skuup-admin-panel-heading">
          <h2 id="partners-admin-list-title">{t.listTitle}</h2>
          <button ref={addPartnerButtonRef} type="button" className="skuup-button skuup-button-primary" onClick={openCreate}>{t.add}</button>
        </div>
        {error && <p className="skuup-admin-alert skuup-admin-alert-error" role="alert">{error}</p>}
        {notice && <p className="skuup-admin-alert skuup-admin-alert-success" role="status">{notice}</p>}
        {loading ? <p className="skuup-admin-partners-empty" role="status">{t.loading}</p> : !dataLoaded ? null : items.length === 0 ? <p className="skuup-admin-partners-empty">{t.empty}</p> : <div className="skuup-admin-partners-list-scroll" role="region" tabIndex={0} aria-label={t.scrollRegionLabel}><ul className="skuup-admin-partners-list">
          {items.map((item) => <li key={item.id} className="skuup-admin-partner-row">
            <div className="skuup-admin-partner-logo" aria-hidden="true">{item.logoUrl ? <Image src={item.logoUrl} alt="" width={52} height={52} unoptimized /> : <span>{item.nom.slice(0, 1).toLocaleUpperCase()}</span>}</div>
            <div className="skuup-admin-partner-details"><h3 title={item.nom} aria-label={item.nom}>{item.nom}</h3><p>{item.publie ? t.published : t.draft} · {item.actif ? t.active : t.inactive} · {t.count(item._count.lots)}</p></div>
            <div className="skuup-admin-partner-actions">
              <button type="button" className="skuup-button skuup-button-outline" onClick={() => openEdit(item)}>{t.edit}</button>
              <button type="button" className="skuup-button skuup-button-outline" onClick={() => void togglePublication(item)}>{item.publie ? t.unpublish : t.publish}</button>
              <button type="button" className="skuup-button skuup-button-outline skuup-admin-partner-delete" onClick={() => { setDeletionTarget(item); setDeleteError(null); setError(null); setNotice(null); }}>{t.delete}</button>
            </div>
          </li>)}
        </ul></div>}
      </section>
      {dialogOpen && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
        <section ref={formDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-admin-partner-dialog" role="dialog" aria-modal="true" aria-labelledby="partners-admin-form-title">
        <button type="button" className="skuup-admin-modal-close" aria-label={t.cancel} onClick={closeForm} disabled={saving}>×</button>
        <h2 className="skuup-admin-modal-title" id="partners-admin-form-title">{editing ? t.edit : t.add}</h2>
        {error && <p className="skuup-admin-alert skuup-admin-alert-error" role="alert">{error}</p>}
        <form className="skuup-admin-partners-form" onSubmit={(event) => void save(event)}>
          <label><span>{t.name}</span><input className="skuup-admin-input" required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label><span>{t.logo}</span><input className="skuup-admin-input" type="url" inputMode="url" placeholder="https://…" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} /></label>
          <label><span>{t.site}</span><input className="skuup-admin-input" type="url" inputMode="url" pattern="https://.+" placeholder="https://…" value={siteUrl} onChange={(event) => setSiteUrl(event.target.value)} /></label>
          <div className="skuup-admin-partner-actions"><button className="skuup-button skuup-button-outline" type="button" onClick={closeForm} disabled={saving}>{t.cancel}</button><button className="skuup-button skuup-button-primary" type="submit" disabled={saving}>{editing ? t.save : t.create}</button></div>
        </form>
        </section>
      </div>}
      {deletionTarget && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setDeletionTarget(null); }}>
        <section ref={deleteDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-admin-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="partner-delete-title" aria-describedby="partner-delete-description">
          <p className="skuup-kicker">{t.title}</p>
          <h2 className="skuup-admin-modal-title" id="partner-delete-title">{t.deleteTitle}</h2>
          <p id="partner-delete-description">{t.deleteDescription(deletionTarget.nom)}</p>
          <p>{deletionTarget._count.lots > 0 ? t.deleteLots(deletionTarget._count.lots) : t.deleteNoLots}</p>
          {deleteError && <p className="skuup-admin-alert skuup-admin-alert-error" role="alert">{deleteError}</p>}
          <div className="skuup-admin-confirmation-actions">
            <button type="button" className="skuup-button skuup-button-outline" onClick={() => setDeletionTarget(null)} disabled={deleting}>{t.cancel}</button>
            <button type="button" className="skuup-button skuup-button-outline skuup-admin-partner-delete" onClick={() => void deletePartner()} disabled={deleting}>{deleting ? t.deleting : t.confirmDelete}</button>
          </div>
        </section>
      </div>}
    </div>
  </Shell>;
}
