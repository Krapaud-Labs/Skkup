"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { SkkupIcon, type SkkupIconName } from "@/components/ui/SkkupIcon";
import { Shell } from "@/components/admin/AdminSectionPage";
import { useAdminDialog } from "@/components/admin/useAdminDialog";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ErreurApi } from "@/lib/api";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";
import {
  creerArticleAdmin,
  desactiverArticleAdmin,
  importerCodesAdmin,
  listerAchatsAdmin,
  listerArticlesAdmin,
  modifierArticleAdmin,
  type AdminShopItem,
  type AdminShopPurchase,
  type ShopItemInput,
  type ShopItemType,
} from "@/lib/shop";

const labels = {
  fr: {
    kicker: "Catalogue numérique", title: "Boutique", intro: "Configurez les récompenses et leur prix en points. Les codes importés ne sont jamais affichés dans l’administration.", add: "Ajouter un article", edit: "Modifier", deactivate: "Désactiver", active: "Actif", inactive: "Désactivé", type: "Type", promo: "Code promotionnel", gift: "Bon numérique", ticket: "Ticket de tirage", name: "Nom", description: "Description", image: "URL de l’image (facultatif)", cost: "Prix en points", limit: "Limite par compte", unlimited: "Aucune limite", raffle: "Identifiant du tirage", save: "Enregistrer", cancel: "Annuler", create: "Créer l’article", loading: "Chargement du catalogue…", error: "Impossible de charger la boutique.", saveError: "Enregistrement impossible.", saved: "Article enregistré.", disabled: "Article désactivé.", codes: "Importer des codes", codesHelp: "Un code par ligne. Les valeurs ne seront pas conservées dans la page après l’import.", import: "Importer", importing: "Import…", imported: (a: number, r: number) => `${a} accepté(s), ${r} refusé(s).`, stock: (n: number) => `${n} code(s) disponible(s)`, ticketNoCodes: "Offre de tickets", noItems: "Aucun article dans le catalogue.", purchases: "Achats récents", loadingPurchases: "Chargement des achats…", purchasesError: "Impossible de charger les achats.", noPurchases: "Aucun achat enregistré.", buyer: "Compte", date: "Date", item: "Article", status: "État", price: "Coût en points", scrollHint: "Défilez horizontalement; au clavier, utilisez les flèches gauche et droite pour voir toutes les colonnes.", ready: "Code attribué", fulfilled: "Ticket attribué", page: (p: number, total: number) => `Page ${p} sur ${total}`, previous: "Précédente", next: "Suivante", required: "Ce champ est obligatoire.", codeTypeError: "L’import de codes est réservé aux codes promotionnels et bons numériques.", emptyCodes: "Saisissez au moins un code.", forbidden: "Action réservée aux administrateurs.", confirmation: (name: string) => `Désactiver « ${name} » ?`, confirmationTitle: "Confirmer la désactivation", confirmAction: "Désactiver l’article", disableInfo: "La désactivation empêche les nouveaux achats et conserve l’historique.",
  },
  en: {
    kicker: "Digital catalogue", title: "Shop", intro: "Configure rewards and their points price. Imported codes are never displayed in administration.", add: "Add item", edit: "Edit", deactivate: "Deactivate", active: "Active", inactive: "Disabled", type: "Type", promo: "Promo code", gift: "Digital gift card", ticket: "Draw ticket", name: "Name", description: "Description", image: "Image URL (optional)", cost: "Price in points", limit: "Per-account limit", unlimited: "No limit", raffle: "Draw identifier", save: "Save", cancel: "Cancel", create: "Create item", loading: "Loading catalogue…", error: "Unable to load the shop.", saveError: "Unable to save the item.", saved: "Item saved.", disabled: "Item deactivated.", codes: "Import codes", codesHelp: "One code per line. Values are cleared from the page after import.", import: "Import", importing: "Importing…", imported: (a: number, r: number) => `${a} accepted, ${r} rejected.`, stock: (n: number) => `${n} code(s) available`, ticketNoCodes: "Ticket offer", noItems: "No items in the catalogue.", purchases: "Recent purchases", loadingPurchases: "Loading purchases…", purchasesError: "Unable to load purchases.", noPurchases: "No purchases recorded.", buyer: "Account", date: "Date", item: "Item", status: "Status", price: "Points cost", scrollHint: "Scroll horizontally; use the left and right arrow keys to view all columns.", ready: "Code assigned", fulfilled: "Ticket assigned", page: (p: number, total: number) => `Page ${p} of ${total}`, previous: "Previous", next: "Next", required: "This field is required.", codeTypeError: "Code import is available for promo codes and gift cards only.", emptyCodes: "Enter at least one code.", forbidden: "This action is limited to administrators.", confirmation: (name: string) => `Deactivate “${name}”?`, confirmationTitle: "Confirm deactivation", confirmAction: "Deactivate item", disableInfo: "Deactivation prevents new purchases and preserves purchase history.",
  },
} as const;

const emptyForm = (): ShopItemInput => ({ type: "PROMO_CODE", nom: "", description: "", imageUrl: "", costPoints: 100, active: false, maxPerUser: 1, raffleId: null });
const productTypeIcons: Record<ShopItemType, SkkupIconName> = {
  PROMO_CODE: "discountCoupon",
  GIFT_CARD: "giftVoucher",
  RAFFLE_TICKET: "ticket",
};

export function ShopAdminV3({ initialItemId }: { initialItemId?: string } = {}) {
  const { langue } = useLanguage();
  const t = labels[langue];
  const [items, setItems] = useState<AdminShopItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<ShopItemInput>(emptyForm());
  const [editing, setEditing] = useState<AdminShopItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deactivationTarget, setDeactivationTarget] = useState<AdminShopItem | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const deactivationDialogRef = useAdminDialog<HTMLElement>(Boolean(deactivationTarget), () => !deactivating && setDeactivationTarget(null));
  const [codesFor, setCodesFor] = useState<AdminShopItem | null>(null);
  const [codesText, setCodesText] = useState("");
  const [importing, setImporting] = useState(false);
  const [purchases, setPurchases] = useState<AdminShopPurchase[]>([]);
  const [purchasesLoading, setPurchasesLoading] = useState(true);
  const [purchasesLoaded, setPurchasesLoaded] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [purchasePage, setPurchasePage] = useState(1);
  const [purchaseTotal, setPurchaseTotal] = useState(0);
  const deepLinkAttemptedRef = useRef<string | null>(null);
  const formDialogRef = useAdminDialog<HTMLElement>(formOpen, () => !saving && closeForm());
  const codesDialogRef = useAdminDialog<HTMLElement>(Boolean(codesFor), () => !importing && setCodesFor(null));

  const openEdit = useCallback((item: AdminShopItem) => {
    setEditing(item);
    setForm({ type: item.type, nom: item.nom, description: item.description, imageUrl: item.imageUrl, costPoints: item.costPoints, active: item.active, maxPerUser: item.maxPerUser, raffleId: item.raffleId });
    setFormOpen(true);
  }, []);

  const loadItems = useCallback(async (requestedPage: number) => {
    setLoading(true);
    setLoadError(null);
    const deepLinkItemId = initialItemId && deepLinkAttemptedRef.current !== initialItemId
      ? initialItemId
      : null;
    if (deepLinkItemId) deepLinkAttemptedRef.current = deepLinkItemId;
    try {
      let result = await listerArticlesAdmin(requestedPage, 50);
      let itemToEdit = deepLinkItemId
        ? result.items.find((item) => item.id === deepLinkItemId)
        : undefined;
      if (deepLinkItemId && !itemToEdit) {
        const lastPage = Math.ceil(result.total / result.limit);
        for (let requested = 1; requested <= lastPage; requested += 1) {
          if (requested === result.page) continue;
          const candidatePage = await listerArticlesAdmin(requested, 50);
          itemToEdit = candidatePage.items.find((item) => item.id === deepLinkItemId);
          if (itemToEdit) {
            result = candidatePage;
            break;
          }
        }
      }
      setItems(result.items);
      setTotal(result.total);
      setPage(result.page);
      if (itemToEdit) openEdit(itemToEdit);
    } catch (cause) {
      if (deepLinkItemId) deepLinkAttemptedRef.current = null;
      const message = cause instanceof ErreurApi && cause.statut === 403 ? t.forbidden : t.error;
      setLoadError(message);
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setLoading(false);
    }
  }, [initialItemId, openEdit, t]);

  const loadPurchases = useCallback(async (requestedPage: number) => {
    setPurchaseError(null);
    setPurchasesLoading(true);
    try {
      const result = await listerAchatsAdmin(requestedPage, 25);
      setPurchases(result.items);
      setPurchaseTotal(result.total);
      setPurchasePage(result.page);
      setPurchasesLoaded(true);
    } catch (cause) {
      const message = cause instanceof ErreurApi && cause.statut === 403 ? t.forbidden : t.purchasesError;
      setPurchaseError(message);
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setPurchasesLoading(false);
    }
  }, [t]);

  useEffect(() => { queueMicrotask(() => void loadItems(page)); }, [loadItems, page]);
  useEffect(() => { queueMicrotask(() => void loadPurchases(purchasePage)); }, [loadPurchases, purchasePage]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setFormOpen(true);
  }
  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setForm(emptyForm());
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const payload: ShopItemInput = { ...form, nom: form.nom.trim(), description: form.description.trim(), imageUrl: form.imageUrl?.trim() || null, raffleId: form.type === "RAFFLE_TICKET" ? form.raffleId?.trim() || null : null };
    try {
      if (editing) await modifierArticleAdmin(editing.id, payload);
      else await creerArticleAdmin(payload);
      publierNotificationDashboard(t.title, t.saved);
      setFormOpen(false);
      setEditing(null);
      await loadItems(page);
    } catch (cause) {
      const message = cause instanceof ErreurApi && cause.statut === 403 ? t.forbidden : t.saveError;
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setSaving(false);
    }
  }
  function deactivate(item: AdminShopItem) {
    setDeactivationTarget(item);
  }
  async function confirmDeactivation() {
    if (!deactivationTarget || deactivating) return;
    const item = deactivationTarget;
    setDeactivating(true);
    try {
      await desactiverArticleAdmin(item.id);
      publierNotificationDashboard(t.title, t.disabled);
      await loadItems(page);
    } catch (cause) {
      const message = cause instanceof ErreurApi && cause.statut === 403 ? t.forbidden : t.saveError;
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setDeactivating(false);
      setDeactivationTarget(null);
    }
  }
  async function importCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const codes = [...new Set(codesText.split(/\r?\n/u).map((code) => code.trim()).filter(Boolean))];
    if (!codes.length || !codesFor || codesFor.type === "RAFFLE_TICKET") {
      const message = codesFor?.type === "RAFFLE_TICKET" ? t.codeTypeError : t.emptyCodes;
      publierNotificationDashboard(t.title, message, "error");
      return;
    }
    setImporting(true);
    try {
      const result = await importerCodesAdmin(codesFor.id, codes);
      setCodesText("");
      setCodesFor(null);
      publierNotificationDashboard(t.title, t.imported(result.accepted, result.rejected));
      await loadItems(page);
    } catch (cause) {
      const message = cause instanceof ErreurApi && cause.statut === 403 ? t.forbidden : t.saveError;
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setImporting(false);
    }
  }

  const pages = Math.max(1, Math.ceil(total / 50));
  const purchasePages = Math.max(1, Math.ceil(purchaseTotal / 25));
  const formatDate = (value: string) => new Date(value).toLocaleString(langue === "en" ? "en-US" : "fr-FR", { dateStyle: "medium", timeStyle: "short" });
  return (
    <Shell section="shop" title={t.title}>
      <div className="skuup-admin-shop-page">
        <section className="skuup-admin-shop-catalog" aria-labelledby="shop-admin-catalog-title" aria-busy={loading}>
            <div className="skuup-admin-panel-heading"><h2 id="shop-admin-catalog-title"><SkkupIcon name="inventoryStack" size={42} />{langue === "en" ? "Digital catalogue" : "Catalogue numérique"}</h2><div className="skuup-admin-panel-actions"><button className="skuup-button skuup-button-primary" type="button" onClick={openCreate}>{t.add}</button></div></div>
            {!loading && !loadError && items.length > 0 && <p className="skuup-admin-scroll-hint">{t.scrollHint}</p>}
            {loading ? <p role="status" className="skuup-shop-state skuup-admin-shop-state">{t.loading}</p> : loadError ? <div className="skuup-admin-shop-state"><button type="button" className="skuup-button skuup-button-outline" onClick={() => void loadItems(page)}>{langue === "en" ? "Retry" : "Réessayer"}</button></div> : items.length === 0 ? <p className="skuup-shop-state skuup-admin-shop-state skuup-admin-shop-state-empty">{t.noItems}</p> : <div className="skuup-admin-shop-table-wrap skuup-admin-scroll-area" tabIndex={0} aria-label={langue === "en" ? "Catalogue table, scrollable" : "Table du catalogue, défilable"} onKeyDown={(event) => { const step = Math.max(80, event.currentTarget.clientWidth * (event.shiftKey ? 0.9 : 0.55)); if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); event.currentTarget.scrollBy({ left: event.key === "ArrowRight" ? step : -step, behavior: "smooth" }); } }}><table className="skuup-admin-shop-table"><thead><tr><th scope="col">{t.item}</th><th scope="col">{langue === "en" ? "Points price" : "Prix en points"}</th><th scope="col">{langue === "en" ? "Available codes" : "Codes disponibles"}</th><th scope="col">{t.status}</th><th scope="col" aria-label="Actions" /></tr></thead><tbody>
              {items.map((item) => <tr key={item.id}>
                <td><div className="skuup-admin-shop-product-cell"><SkkupIcon name={productTypeIcons[item.type]} size={52} className="skuup-admin-shop-product-icon" /><span><strong>{item.nom}</strong><small>{item.description}</small></span></div></td>
                <td>{item.costPoints.toLocaleString()}</td>
                <td>{item.type === "RAFFLE_TICKET" ? t.ticketNoCodes : item.availableCodeCount ?? "—"}</td>
                <td><span className={item.active ? "skuup-shop-status" : "skuup-shop-status skuup-shop-status-muted"}><span aria-hidden="true" className="skuup-shop-status-dot" />{item.active ? t.active : t.inactive}</span></td>
                <td><div className="skuup-admin-shop-actions"><button className="skuup-button skuup-button-outline" type="button" onClick={() => openEdit(item)}>{t.edit}</button><button className="skuup-button skuup-button-outline" type="button" disabled={!item.active} onClick={() => void deactivate(item)}>{t.deactivate}</button>{item.type !== "RAFFLE_TICKET" && <button className="skuup-button skuup-button-outline" type="button" onClick={() => { setCodesFor(item); setCodesText(""); }}>{t.codes}</button>}</div></td>
              </tr>)}
            </tbody></table></div>}
        </section>
        {!loading && total > 50 && <div className="skuup-shop-pagination"><button className="skuup-button skuup-button-outline" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t.previous}</button><span>{t.page(page, pages)}</span><button className="skuup-button skuup-button-outline" type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t.next}</button></div>}

        <section className="skuup-admin-shop-purchases" aria-labelledby="shop-admin-purchases-title" aria-busy={purchasesLoading}><div className="skuup-admin-panel-heading"><h2 id="shop-admin-purchases-title"><SkkupIcon name="storeBag" size={42} />{t.purchases}</h2></div>
          {!purchasesLoading && !purchaseError && purchases.length > 0 && <p className="skuup-admin-scroll-hint">{t.scrollHint}</p>}
          {purchasesLoading ? <p role="status" className="skuup-shop-state skuup-admin-shop-state">{t.loadingPurchases}</p> : purchaseError ? <div className="skuup-admin-shop-state"><button className="skuup-button skuup-button-outline" type="button" onClick={() => void loadPurchases(purchasePage)}>{langue === "en" ? "Retry" : "Réessayer"}</button></div> : !purchasesLoaded ? <div className="skuup-admin-shop-state"><button className="skuup-button skuup-button-outline" type="button" onClick={() => void loadPurchases(purchasePage)}>{langue === "en" ? "Retry" : "Réessayer"}</button></div> : purchases.length === 0 ? <p className="skuup-shop-state skuup-admin-shop-state skuup-admin-shop-state-empty">{t.noPurchases}</p> : <div className="skuup-admin-shop-table-wrap skuup-admin-scroll-area" tabIndex={0} aria-label={langue === "en" ? "Recent purchases table, scrollable" : "Table des achats récents, défilable"} onKeyDown={(event) => { const step = Math.max(80, event.currentTarget.clientWidth * (event.shiftKey ? 0.9 : 0.55)); if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); event.currentTarget.scrollBy({ left: event.key === "ArrowRight" ? step : -step, behavior: "smooth" }); } }}><table className="skuup-admin-shop-table skuup-admin-shop-purchases-table"><thead><tr><th scope="col">{t.buyer}</th><th scope="col">{t.item}</th><th scope="col">{t.date}</th><th scope="col">{t.price}</th><th scope="col">{t.status}</th></tr></thead><tbody>{purchases.map((purchase) => <tr key={purchase.id}><td><span className="skuup-admin-shop-buyer"><SkkupIcon name="userAvatar" size={34} />{purchase.pseudo ?? (langue === "en" ? "Anonymized account" : "Compte anonymisé")}</span></td><td><span className="skuup-admin-shop-purchase-item"><SkkupIcon name={productTypeIcons[purchase.itemType]} size={34} className="skuup-admin-shop-purchase-icon" />{purchase.itemName}</span></td><td>{formatDate(purchase.createdAt)}</td><td>{purchase.costPoints.toLocaleString()}</td><td><span className="skuup-shop-status"><span aria-hidden="true" className="skuup-shop-status-dot" />{purchase.status === "READY_TO_REVEAL" ? t.ready : t.fulfilled}</span></td></tr>)}</tbody></table></div>}
          {purchaseTotal > 25 && <div className="skuup-shop-pagination"><button className="skuup-button skuup-button-outline" type="button" disabled={purchasePage <= 1} onClick={() => setPurchasePage(purchasePage - 1)}>{t.previous}</button><span>{t.page(purchasePage, purchasePages)}</span><button className="skuup-button skuup-button-outline" type="button" disabled={purchasePage >= purchasePages} onClick={() => setPurchasePage(purchasePage + 1)}>{t.next}</button></div>}
        </section>
      </div>

      {deactivationTarget && <div className="skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deactivating) setDeactivationTarget(null); }}>
        <section ref={deactivationDialogRef} tabIndex={-1} className="skuup-admin-modal skuup-admin-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="shop-deactivation-title" aria-describedby="shop-deactivation-description">
          <p className="skuup-kicker">{t.title}</p>
          <h2 className="skuup-admin-modal-title" id="shop-deactivation-title">{t.confirmationTitle}</h2>
          <p id="shop-deactivation-description">{t.confirmation(deactivationTarget.nom)}</p>
          <p>{t.disableInfo}</p>
          <div className="skuup-admin-confirmation-actions">
            <button type="button" className="skuup-button skuup-button-outline" onClick={() => setDeactivationTarget(null)} disabled={deactivating}>{t.cancel}</button>
            <button type="button" className="skuup-button skuup-button-primary" onClick={() => void confirmDeactivation()} disabled={deactivating}>{deactivating ? "…" : t.confirmAction}</button>
          </div>
        </section>
      </div>}
      {formOpen && <div className="skuup-shop-dialog-backdrop skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}><section ref={formDialogRef} tabIndex={-1} className="skuup-shop-dialog skuup-admin-modal skuup-admin-shop-dialog" role="dialog" aria-modal="true" aria-labelledby="shop-admin-form-title"><button className="skuup-shop-dialog-close skuup-admin-modal-close" type="button" onClick={closeForm} aria-label={t.cancel} disabled={saving}>×</button><p className="skuup-kicker">{editing ? t.edit : t.add}</p><h2 className="skuup-admin-modal-title" id="shop-admin-form-title">{editing ? t.edit : t.create}</h2><form onSubmit={(event) => void submit(event)} className="skuup-admin-shop-form">
        <label>{t.type}<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as ShopItemType, raffleId: null })} disabled={Boolean(editing)}><option value="PROMO_CODE">{t.promo}</option><option value="GIFT_CARD">{t.gift}</option><option value="RAFFLE_TICKET">{t.ticket}</option></select></label>
        <label>{t.name}<input required maxLength={120} value={form.nom} onChange={(event) => setForm({ ...form, nom: event.target.value })} /></label>
        <label>{t.description}<textarea required maxLength={2000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <label>{t.image}<input type="url" value={form.imageUrl ?? ""} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} /></label>
        <label>{t.cost}<input type="number" min={1} step={1} required value={form.costPoints} onChange={(event) => setForm({ ...form, costPoints: Number(event.target.value) })} /></label>
        <label>{t.limit}<select value={form.maxPerUser ?? ""} onChange={(event) => setForm({ ...form, maxPerUser: event.target.value ? Number(event.target.value) : null })}><option value="">{t.unlimited}</option>{[1, 2, 3, 5, 10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        {form.type === "RAFFLE_TICKET" && <label>{t.raffle}<input required value={form.raffleId ?? ""} onChange={(event) => setForm({ ...form, raffleId: event.target.value })} /></label>}
        <label className="skuup-admin-shop-checkbox"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />{t.active}</label>
        <div className="skuup-shop-dialog-actions"><button className="skuup-button skuup-button-outline" type="button" onClick={closeForm} disabled={saving}>{t.cancel}</button><button className="skuup-button skuup-button-primary" type="submit" disabled={saving}>{saving ? "…" : t.save}</button></div>
      </form></section></div>}

      {codesFor && <div className="skuup-shop-dialog-backdrop skuup-admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !importing) setCodesFor(null); }}><section ref={codesDialogRef} tabIndex={-1} className="skuup-shop-dialog skuup-admin-modal skuup-admin-shop-dialog" role="dialog" aria-modal="true" aria-labelledby="shop-code-import-title"><button className="skuup-shop-dialog-close skuup-admin-modal-close" type="button" onClick={() => !importing && setCodesFor(null)} aria-label={t.cancel} disabled={importing}>×</button><p className="skuup-kicker">{codesFor.nom}</p><h2 className="skuup-admin-modal-title" id="shop-code-import-title">{t.codes}</h2><form onSubmit={(event) => void importCodes(event)} className="skuup-admin-shop-form"><p>{t.codesHelp}</p><label><span className="sr-only">{t.codes}</span><textarea required rows={8} autoComplete="off" spellCheck={false} value={codesText} onChange={(event) => setCodesText(event.target.value)} /></label><div className="skuup-shop-dialog-actions"><button className="skuup-button skuup-button-outline" type="button" onClick={() => !importing && setCodesFor(null)} disabled={importing}>{t.cancel}</button><button className="skuup-button skuup-button-primary" type="submit" disabled={importing}>{importing ? t.importing : t.import}</button></div></form></section></div>}
    </Shell>
  );
}
