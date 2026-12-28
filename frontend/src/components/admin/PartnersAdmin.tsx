"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Shell } from "@/components/admin/AdminSectionPage";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { useAdminDialog } from "@/components/admin/useAdminDialog";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { creerSponsor, listerSponsors, modifierSponsor, type SponsorAdmin } from "@/lib/admin";

const labels = {
  fr: { kicker: "Vitrine publique", title: "Partenaires", intro: "Ajoutez les partenaires réels de Skkup. Un partenaire reste invisible sur la vitrine tant qu’il n’est pas publié.", add: "Ajouter un partenaire", name: "Nom du partenaire", logo: "URL du logo (facultative)", create: "Créer comme brouillon", save: "Enregistrer", cancel: "Annuler", edit: "Modifier", publish: "Publier", unpublish: "Retirer de la vitrine", published: "Publié", draft: "Brouillon", active: "Actif", inactive: "Inactif", count: (n: number) => `${n} lot(s) associé(s)`, empty: "Aucun partenaire enregistré. Ajoutez un partenaire pour commencer.", loading: "Chargement des partenaires…", loadError: "Impossible de charger les partenaires.", saveError: "Impossible d’enregistrer ce partenaire.", saved: "Partenaire enregistré.", required: "Le nom est obligatoire.", noLogo: "Aucun logo fourni", status: "Publication" },
  en: { kicker: "Public storefront", title: "Partners", intro: "Add Skkup’s real partners. A partner stays off the storefront until published.", add: "Add a partner", name: "Partner name", logo: "Logo URL (optional)", create: "Create as draft", save: "Save", cancel: "Cancel", edit: "Edit", publish: "Publish", unpublish: "Remove from storefront", published: "Published", draft: "Draft", active: "Active", inactive: "Inactive", count: (n: number) => `${n} linked prize(s)`, empty: "No partners saved. Add a partner to get started.", loading: "Loading partners…", loadError: "Unable to load partners.", saveError: "Unable to save this partner.", saved: "Partner saved.", required: "A name is required.", noLogo: "No logo provided", status: "Publication" },
} as const;

export function PartnersAdmin() {
  const { langue } = useLanguage();
  const t = labels[langue];
  const [items, setItems] = useState<SponsorAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<SponsorAdmin | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const formDialogRef = useAdminDialog<HTMLElement>(createOpen, () => { if (!saving) setCreateOpen(false); });

  useEffect(() => {
    let active = true;
    void listerSponsors()
      .then((loaded) => { if (active) setItems(loaded); })
      .catch(() => { if (active) setError(t.loadError); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t.loadError]);

  function openCreate() {
    setFormOpen(false); setEditing(null); setName(""); setLogoUrl(""); setCreateOpen(true); setNotice(null); setError(null);
  }

  function openEdit(item: SponsorAdmin) {
    setEditing(item); setName(item.nom); setLogoUrl(item.logoUrl ?? ""); setFormOpen(true); setNotice(null); setError(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) { setError(t.required); return; }
    setSaving(true); setError(null); setNotice(null);
    try {
      const saved = editing
        ? await modifierSponsor(editing.id, { nom: name.trim(), logoUrl: logoUrl.trim() || null })
        : await creerSponsor(name.trim(), logoUrl.trim() || undefined);
      setItems((current) => editing ? current.map((item) => item.id === saved.id ? saved : item) : [...current, saved].sort((a, b) => a.nom.localeCompare(b.nom)));
      setEditing(null); setName(""); setLogoUrl(""); setFormOpen(false); setCreateOpen(false); setNotice(t.saved);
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

  return <Shell section="partners">
    <div className="skuup-admin-partners-page">
      <AdminPageHeader kicker={t.kicker} title={t.title} icon="giftVoucher" description={t.intro} aside={<button type="button" className="skuup-button skuup-button-primary" onClick={openCreate}>{t.add}</button>} />
      <section className="skuup-dashboard-panel skuup-admin-partners-panel" aria-labelledby="partners-admin-list-title">
        <div className="skuup-admin-panel-heading">
          <h2 id="partners-admin-list-title">{t.status}</h2>
          {!loading && <span className="skuup-admin-count">{items.length}</span>}
        </div>
        {error && <p className="skuup-admin-alert skuup-admin-alert-error" role="alert">{error}</p>}
        {notice && <p className="skuup-admin-alert skuup-admin-alert-success" role="status">{notice}</p>}
        {loading ? <p className="skuup-admin-partners-empty" role="status">{t.loading}</p> : items.length === 0 ? <p className="skuup-admin-partners-empty">{t.empty}</p> : <ul className="skuup-admin-partners-list">
          {items.map((item) => <li key={item.id} className="skuup-admin-partner-row">
            <div className="skuup-admin-partner-logo" aria-hidden="true">{item.logoUrl ? <img src={item.logoUrl} alt="" /> : <span>{item.nom.slice(0, 1).toLocaleUpperCase()}</span>}</div>
            <div className="skuup-admin-partner-details"><h3>{item.nom}</h3><p>{item.publie ? t.published : t.draft} · {item.actif ? t.active : t.inactive} · {t.count(item._count.lots)}</p></div>
            <div className="skuup-admin-partner-actions">
              <button type="button" className="skuup-button skuup-button-outline" onClick={() => openEdit(item)}>{t.edit}</button>
              <button type="button" className="skuup-button skuup-button-outline" onClick={() => void togglePublication(item)}>{item.publie ? t.unpublish : t.publish}</button>
            </div>
          </li>)}
        </ul>}
      </section>
      {formOpen && <section className="skuup-dashboard-panel skuup-admin-partners-panel skuup-admin-partners-form-panel" aria-labelledby="partners-admin-form-title">
        <h2 id="partners-admin-form-title">{t.edit}</h2>
        <form className="skuup-admin-partners-form" onSubmit={(event) => void save(event)}>
          <label><span>{t.name}</span><input className="skuup-admin-input" required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label><span>{t.logo}</span><input className="skuup-admin-input" type="url" inputMode="url" placeholder="https://…" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} /></label>
          <div className="skuup-admin-partner-actions"><button className="skuup-button skuup-button-outline" type="button" onClick={() => { setFormOpen(false); setEditing(null); }} disabled={saving}>{t.cancel}</button><button className="skuup-button skuup-button-primary" type="submit" disabled={saving}>{editing ? t.save : t.create}</button></div>
        </form>
      </section>}
      {createOpen && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setCreateOpen(false); }}>
        <section ref={formDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-admin-partner-dialog" role="dialog" aria-modal="true" aria-labelledby="partners-admin-form-title">
        <button type="button" className="skuup-admin-modal-close" aria-label={t.cancel} onClick={() => { if (!saving) setCreateOpen(false); }} disabled={saving}>×</button>
        <h2 className="skuup-admin-modal-title" id="partners-admin-form-title">{editing ? t.edit : t.add}</h2>
        {error && <p className="skuup-admin-alert skuup-admin-alert-error" role="alert">{error}</p>}
        <form className="skuup-admin-partners-form" onSubmit={(event) => void save(event)}>
          <label><span>{t.name}</span><input className="skuup-admin-input" required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label><span>{t.logo}</span><input className="skuup-admin-input" type="url" inputMode="url" placeholder="https://…" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} /></label>
          <div className="skuup-admin-partner-actions"><button className="skuup-button skuup-button-outline" type="button" onClick={() => { setCreateOpen(false); setEditing(null); }} disabled={saving}>{t.cancel}</button><button className="skuup-button skuup-button-primary" type="submit" disabled={saving}>{editing ? t.save : t.create}</button></div>
        </form>
        </section>
      </div>}
    </div>
  </Shell>;
}
