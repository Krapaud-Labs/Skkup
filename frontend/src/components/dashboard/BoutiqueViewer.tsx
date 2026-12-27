"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ErreurApi } from "@/lib/api";
import {
  acheterArticleBoutique,
  listerArticlesBoutique,
  listerMesAchatsBoutique,
  revelerCodeAchatBoutique,
  type ShopItem,
  type ShopPurchase,
} from "@/lib/shop";
import { recupererProfil, type Profil } from "@/lib/dashboard";
import { SkkupIcon, type SkkupIconName } from "@/components/ui/SkkupIcon";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useViewerDataFreshness } from "./useViewerDataFreshness";
import { ViewerDialog } from "./ViewerDialog";
import { formaterDateRelativeAvecHeure } from "@/lib/dashboard-date";
import { publierNotificationDashboard } from "@/lib/dashboard-notifications";

const PAGE_SIZE = 24;
const HISTORY_PAGE_SIZE = 10;

const copy = {
  fr: {
    kicker: "Espace personnel", title: "Boutique", description: "Échange tes points contre des récompenses numériques garanties.", profileAccessError: "Impossible de vérifier ton profil. Recharge la boutique pour réessayer.",
    balance: "Solde de points", points: "points", catalog: "Catalogue des bons numériques et codes promo", catalogDescription: "Choisis un bon numérique ou un code promo et consulte ses détails.", details: "Consultation d’un article", detailsHint: "Retrouve ici les détails de l’article sélectionné.", selectItem: "Sélectionner l’article", chooseItem: "Sélectionne un article du catalogue pour consulter ses détails.", loadingCatalog: "Chargement du catalogue…", retry: "Réessayer",
    loadError: "La boutique est momentanément indisponible.", authError: "Connecte-toi à nouveau pour accéder à la boutique.", forbidden: "L’accès à cette boutique est refusé.",
    empty: "Aucune récompense garantie n’est disponible pour le moment.", staleCatalog: "Le dernier catalogue confirmé reste affiché, mais son actualisation a échoué.", staleHistory: "Les derniers achats confirmés restent affichés, mais leur actualisation a échoué.", typeCode: "Code promo", typeGift: "Bon numérique", typeTicket: "Ticket de tirage",
    stock: (count: number) => count === 1 ? "1 disponible" : `${count} disponibles`, soldOut: "Épuisé", limitReached: "Limite d’achat atteinte", noLimit: "Sans limite par compte",
    remaining: (count: number) => `${count} achat${count > 1 ? "s" : ""} restant${count > 1 ? "s" : ""} pour ton compte`, buy: "Échanger mes points", confirmTitle: "Confirmer l’échange", confirmText: (name: string, cost: number) => `Tu vas échanger ${cost} points contre « ${name} ». Le solde sera débité à la validation.`,
    cancel: "Annuler", confirmBuy: "Confirmer l’achat", purchasing: "Validation…", purchaseDone: (name: string) => `Achat confirmé : ${name}. Consulte-le dans Mes achats.`,
    pointsShort: "Ton solde de points est insuffisant.", conflict: "Cet article n’est plus disponible ou ta limite est atteinte.", unavailable: "Cet article n’est pas disponible.",
    tooMany: "Trop de tentatives. Réessaie dans un instant.", serviceError: "Le service est momentanément indisponible. Tu peux réessayer sans risque de double débit.", genericError: "L’achat n’a pas pu être confirmé. Réessaie.",
    history: "Historique des achats", historyDescription: "Retrouve ici tes derniers achats réalisés en boutique.", viewHistory: "Voir tout l’historique", closeHistory: "Fermer l’historique des achats", historyDialogTitle: "Historique des achats", loadingHistory: "Chargement de tes achats…", historyError: "Impossible de charger tes achats.", noPurchases: "Tes achats confirmés apparaîtront ici.",
    purchasedOn: "Acheté le", price: "Coût", statusReady: "Code prêt à révéler", statusFulfilled: "Ticket attribué", reveal: "Afficher mon code", revealing: "Chargement du code…", hideCode: "Code attribué", revealError: "Impossible de récupérer ce code pour le moment.", revealed: "Code récupéré. Il est affiché dans Mes achats.",
    previous: "Précédente", next: "Suivante", page: (page: number, total: number) => `Page ${page} sur ${total}`,
    ariaCatalog: "Catalogue de la boutique", ariaHistory: "Historique de mes achats", close: "Fermer la confirmation", imageAlt: (name: string) => `Illustration de ${name}`,
    typeLabel: (type: ShopItem["type"]) => type === "PROMO_CODE" ? "Code promo" : type === "GIFT_CARD" ? "Bon numérique" : "Ticket de tirage",
    stockLabel: (count: number) => count === 1 ? "1 ticket ou code disponible" : `${count} tickets ou codes disponibles`,
  },
  en: {
    kicker: "Personal space", title: "Shop", description: "Exchange your points for guaranteed digital rewards.", profileAccessError: "Unable to verify your profile. Reload the shop to try again.",
    balance: "Points balance", points: "points", catalog: "Digital gift cards and promo codes", catalogDescription: "Choose a digital gift card or promo code to review its details.", details: "Item details", detailsHint: "Review the selected item details here.", selectItem: "Select item", chooseItem: "Select an item from the catalogue to review its details.", loadingCatalog: "Loading the shop…", retry: "Try again",
    loadError: "The shop is temporarily unavailable.", authError: "Sign in again to access the shop.", forbidden: "Access to this shop is denied.",
    empty: "No guaranteed rewards are available right now.", staleCatalog: "The last confirmed catalogue remains visible, but its refresh failed.", staleHistory: "Your last confirmed purchases remain visible, but their refresh failed.", typeCode: "Promo code", typeGift: "Digital gift card", typeTicket: "Draw ticket",
    stock: (count: number) => `${count} available`, soldOut: "Sold out", limitReached: "Purchase limit reached", noLimit: "No per-account limit",
    remaining: (count: number) => `${count} purchase${count === 1 ? "" : "s"} remaining for your account`, buy: "Exchange points", confirmTitle: "Confirm exchange", confirmText: (name: string, cost: number) => `You are exchanging ${cost} points for “${name}”. Your balance will be debited when confirmed.`,
    cancel: "Cancel", confirmBuy: "Confirm purchase", purchasing: "Confirming…", purchaseDone: (name: string) => `Purchase confirmed: ${name}. Find it in My purchases.`,
    pointsShort: "You do not have enough points.", conflict: "This item is no longer available or your account limit was reached.", unavailable: "This item is not available.",
    tooMany: "Too many attempts. Try again in a moment.", serviceError: "The service is temporarily unavailable. You can retry without risking a duplicate debit.", genericError: "The purchase could not be confirmed. Try again.",
    history: "Purchase history", historyDescription: "Your latest shop purchases appear here.", viewHistory: "View full history", closeHistory: "Close purchase history", historyDialogTitle: "Purchase history", loadingHistory: "Loading your purchases…", historyError: "Unable to load your purchases.", noPurchases: "Your confirmed purchases will appear here.",
    purchasedOn: "Purchased", price: "Cost", statusReady: "Code ready to reveal", statusFulfilled: "Ticket assigned", reveal: "Reveal my code", revealing: "Loading code…", hideCode: "Assigned code", revealError: "Unable to retrieve this code right now.", revealed: "Code retrieved. It is shown in My purchases.",
    previous: "Previous", next: "Next", page: (page: number, total: number) => `Page ${page} of ${total}`,
    ariaCatalog: "Shop catalogue", ariaHistory: "My purchase history", close: "Close purchase confirmation", imageAlt: (name: string) => `Illustration of ${name}`,
    typeLabel: (type: ShopItem["type"]) => type === "PROMO_CODE" ? "Promo code" : type === "GIFT_CARD" ? "Digital gift card" : "Draw ticket",
    stockLabel: (count: number) => `${count} tickets or codes available`,
  },
} as const;
type BoutiqueCopy = (typeof copy)[keyof typeof copy];

function messageErreur(
  erreur: unknown,
  t: BoutiqueCopy,
  kind: "load" | "history" | "purchase" | "reveal",
) {
  if (kind === "reveal") return t.revealError;
  if (!(erreur instanceof ErreurApi)) return kind === "history" ? t.historyError : kind === "purchase" ? t.genericError : t.loadError;
  if (erreur.statut === 401) return t.authError;
  if (erreur.statut === 403) return t.forbidden;
  if (kind === "purchase") {
    if (erreur.statut === 422) return t.pointsShort;
    if (erreur.statut === 409 || erreur.statut === 404) return t.conflict;
    if (erreur.statut === 429) return t.tooMany;
    if (erreur.statut === 503 || erreur.statut === 0) return t.serviceError;
    return t.genericError;
  }
  return kind === "history" ? t.historyError : t.loadError;
}

function iconArticle(type: ShopItem["type"]): SkkupIconName {
  return type === "GIFT_CARD" ? "giftVoucher" : type === "PROMO_CODE" ? "discountCoupon" : "ticket";
}

function cleIdempotence() {
  return globalThis.crypto.randomUUID();
}

export function BoutiqueViewer() {
  const { langue } = useLanguage();
  const t = copy[langue];
  const traductionsCourantes = useRef(t);
  useEffect(() => { traductionsCourantes.current = t; }, [t]);
  const anglais = langue === "en";
  const [profil, setProfil] = useState<Profil | null>(null);
  const [profilCharge, setProfilCharge] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [imagesProduitIndisponibles, setImagesProduitIndisponibles] = useState<Set<string>>(() => new Set());
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<ShopPurchase[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyTriggerRef = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<ShopItem | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [revealedCodes, setRevealedCodes] = useState<Record<string, string>>({});
  const cancelButton = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      void recupererProfil()
        .then((value) => {
          if (!active) return;
          setProfil(value);
          if (value.role !== "VIEWER" && value.role !== "ADMIN") {
            setProfileError(traductionsCourantes.current.profileAccessError);
            publierNotificationDashboard(traductionsCourantes.current.title, traductionsCourantes.current.profileAccessError, "error");
          } else setProfileError(null);
        })
        .catch(() => {
          if (!active) return;
          setProfileError(traductionsCourantes.current.profileAccessError);
          publierNotificationDashboard(traductionsCourantes.current.title, traductionsCourantes.current.profileAccessError, "error");
        })
        .finally(() => { if (active) setProfilCharge(true); });
    });
    return () => { active = false; };
  }, [profileAttempt]);

  function rechargerProfil() {
    setProfileError(null);
    setProfil(null);
    setProfilCharge(false);
    setProfileAttempt((attempt) => attempt + 1);
  }

  const chargerCatalogue = useCallback(async (page: number) => {
    setCatalogError(null);
    setCatalogLoading(true);
    try {
      const result = await listerArticlesBoutique(page, PAGE_SIZE);
      setItems(result.items);
      setCatalogTotal(result.total);
      setCatalogPage(result.page);
      return true;
    } catch (error: unknown) {
      const message = messageErreur(error, t, "load");
      setCatalogError(message);
      publierNotificationDashboard(t.title, message, "error");
      return false;
    } finally {
      setCatalogLoading(false);
    }
  }, [t]);

  const chargerHistorique = useCallback(async (page: number) => {
    setHistoryError(null);
    setHistoryLoading(true);
    try {
      const result = await listerMesAchatsBoutique(page, HISTORY_PAGE_SIZE);
      setPurchases(result.purchases);
      setHistoryTotal(result.total);
      setHistoryPage(result.page);
      return true;
    } catch (error: unknown) {
      const message = messageErreur(error, t, "history");
      setHistoryError(message);
      publierNotificationDashboard(t.history, message, "error");
      return false;
    } finally {
      setHistoryLoading(false);
    }
  }, [t]);

  const actualiserBoutique = useCallback(async () => {
    let profilActualise: Profil;
    try {
      profilActualise = await recupererProfil();
      setProfil(profilActualise);
      setProfileError(null);
    } catch {
      setProfileError(t.profileAccessError);
      publierNotificationDashboard(t.title, t.profileAccessError, "error");
      return false;
    }
    if (profilActualise.role !== "VIEWER" && profilActualise.role !== "ADMIN") {
      return false;
    }
    const resultats = await Promise.all([
      chargerCatalogue(catalogPage),
      chargerHistorique(historyPage),
    ]);
    return resultats.every(Boolean);
  }, [catalogPage, chargerCatalogue, chargerHistorique, historyPage, t.profileAccessError, t.title]);
  useViewerDataFreshness(
    actualiserBoutique,
    { enabled: profilCharge && (profil?.role === "VIEWER" || profil?.role === "ADMIN") },
  );

  useEffect(() => {
    if (!selected) return;
    if (buying) dialogRef.current?.focus();
    else cancelButton.current?.focus();
    const fermerAvecEchap = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !buying) {
        setSelected(null);
        setPendingKey(null);
      }
      if (event.key === "Tab") {
        const dialog = dialogRef.current;
        const controls = Array.from(dialog?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? []);
        if (!dialog || !controls.length) {
          event.preventDefault();
          dialog?.focus();
          return;
        }
        if (document.activeElement === dialog) {
          event.preventDefault();
          (event.shiftKey ? controls[controls.length - 1] : controls[0]).focus();
        } else if (event.shiftKey && document.activeElement === controls[0]) {
          event.preventDefault();
          controls[controls.length - 1].focus();
        } else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) {
          event.preventDefault();
          controls[0].focus();
        }
      }
    };
    document.addEventListener("keydown", fermerAvecEchap);
    return () => document.removeEventListener("keydown", fermerAvecEchap);
  }, [selected, buying]);

  useEffect(() => {
    if (!selected) triggerRef.current?.focus();
  }, [selected]);

  function fermerConfirmation() {
    if (buying) return;
    setSelected(null);
    setPendingKey(null);
  }

  async function confirmerAchat() {
    if (!selected || selected.type === "RAFFLE_TICKET" || buying) return;
    setBuying(true);
    const idempotencyKey = pendingKey ?? cleIdempotence();
    setPendingKey(idempotencyKey);
    try {
      const result = await acheterArticleBoutique(selected.id, idempotencyKey);
      setProfil((current) => current ? { ...current, soldePoints: result.soldePoints } : current);
      publierNotificationDashboard(t.title, t.purchaseDone(result.purchase.itemName));
      setSelected(null);
      setPendingKey(null);
      await chargerHistorique(historyPage);
      await chargerCatalogue(catalogPage);
    } catch (error: unknown) {
      const message = messageErreur(error, t, "purchase");
      publierNotificationDashboard(t.title, message, "error");
    } finally {
      setBuying(false);
    }
  }

  async function reveler(purchaseId: string) {
    if (revealedCodes[purchaseId] !== undefined || revealingId) return;
    setRevealingId(purchaseId);
    try {
      const result = await revelerCodeAchatBoutique(purchaseId);
      setRevealedCodes((current) => ({ ...current, [purchaseId]: result.code }));
      publierNotificationDashboard(t.title, t.revealed);
    } catch {
      publierNotificationDashboard(t.title, t.revealError, "error");
    } finally {
      setRevealingId(null);
    }
  }

  const catalogPages = Math.max(1, Math.ceil(catalogTotal / PAGE_SIZE));
  const historyPages = Math.max(1, Math.ceil(historyTotal / HISTORY_PAGE_SIZE));
  const guaranteedItems = items.filter((item) => item.type !== "RAFFLE_TICKET");
  const guaranteedPurchases = purchases.filter((purchase) => purchase.itemType !== "RAFFLE_TICKET");
  const selectedItem = guaranteedItems.find((item) => item.id === selectedItemId) ?? guaranteedItems[0] ?? null;

  if (profilCharge && profil?.role !== "VIEWER" && profil?.role !== "ADMIN") {
    return (
      <div className="skuup-viewer-page skuup-dashboard-page skuup-shop-page skuup-secondary-dashboard-page skuup-secondary-shop skuup-shop-profile-error">
        <header className="skuup-dashboard-page-header skuup-secondary-page-title skuup-shop-profile-error-title">
          <p className="skuup-kicker">{t.kicker}</p>
          <h1 className="skuup-dashboard-page-title">{t.title}</h1>
          <button className="skuup-button skuup-button-primary" type="button" onClick={rechargerProfil}>{t.retry}</button>
        </header>
      </div>
    );
  }

  return (
    <div className="skuup-viewer-page skuup-dashboard-page skuup-shop-page skuup-secondary-dashboard-page skuup-secondary-shop">
      <div className="skuup-shop-workspace">
        <section className="skuup-shop-catalog" aria-labelledby="shop-catalog-title" aria-label={t.ariaCatalog}>
          <div className="skuup-viewer-section-heading skuup-shop-catalog-heading">
            <div><h2 id="shop-catalog-title">{t.catalog}</h2><p>{t.catalogDescription}</p></div>
            <section className="skuup-shop-balance skuup-shop-catalog-balance" aria-label={t.balance}>
              <span className="skuup-shop-balance-icon"><SkkupIcon name="points" size={28} /></span>
              <div>{profileError ? <button className="skuup-button skuup-button-outline" type="button" onClick={rechargerProfil}>{t.retry}</button> : profil ? <p className="skuup-shop-balance-value"><strong>{profil.soldePoints.toLocaleString(anglais ? "en-US" : "fr-FR")}</strong> {t.points}</p> : <p role="status">{anglais ? "Loading balance…" : "Chargement du solde…"}</p>}</div>
            </section>
          </div>
          <div className="skuup-shop-catalog-content" tabIndex={0}>
            {catalogError && <div className="skuup-shop-state skuup-shop-state-error"><button className="skuup-button skuup-button-outline" type="button" onClick={() => void chargerCatalogue(catalogPage)}>{t.retry}</button></div>}
            {catalogLoading && items.length === 0 ? <p className="skuup-shop-state" role="status">{t.loadingCatalog}</p> : !catalogError && guaranteedItems.length === 0 ? <p className="skuup-shop-state">{t.empty}</p> : null}
            {guaranteedItems.length > 0 && (
              <div className="skuup-shop-grid" role="group" aria-label={t.ariaCatalog} tabIndex={0}>
                {guaranteedItems.map((item) => {
                  return (
                    <button className={`skuup-shop-card${selectedItem?.id === item.id ? " is-selected" : ""}`} type="button" aria-pressed={selectedItem?.id === item.id} aria-label={`${t.selectItem}: ${item.nom}`} key={item.id} onClick={() => setSelectedItemId(item.id)}>
                      {item.imageUrl && !imagesProduitIndisponibles.has(item.imageUrl) ? <Image className="skuup-shop-image" src={item.imageUrl} alt={t.imageAlt(item.nom)} width={600} height={400} unoptimized loading="lazy" referrerPolicy="no-referrer" onError={() => { setImagesProduitIndisponibles((current) => new Set(current).add(item.imageUrl!)); }} /> : <span className="skuup-shop-image skuup-shop-image-placeholder" aria-hidden="true"><SkkupIcon name={iconArticle(item.type)} size={108} /></span>}
                      <strong className="skuup-shop-card-title">{item.nom}</strong>
                      <span className="skuup-shop-meta"><strong><SkkupIcon name="points" size={17} />{item.costPoints.toLocaleString(anglais ? "en-US" : "fr-FR")}</strong></span>
                    </button>
                  );
                })}
              </div>
            )}
            {!catalogLoading && catalogTotal > PAGE_SIZE && <div className="skuup-shop-pagination"><button className="skuup-button skuup-button-outline" type="button" disabled={catalogPage <= 1} onClick={() => void chargerCatalogue(catalogPage - 1)}>{t.previous}</button><span>{t.page(catalogPage, catalogPages)}</span><button className="skuup-button skuup-button-outline" type="button" disabled={catalogPage >= catalogPages} onClick={() => void chargerCatalogue(catalogPage + 1)}>{t.next}</button></div>}
          </div>
        </section>

        <section className="skuup-shop-detail" aria-labelledby="shop-detail-title">
          <div className="skuup-viewer-section-heading"><div><h2 id="shop-detail-title">{t.details}</h2><p>{t.detailsHint}</p></div></div>
          {selectedItem ? (() => {
            const outOfStock = (selectedItem.availableQuantity ?? 0) <= 0;
            const limitReached = selectedItem.remainingForUser !== null && selectedItem.remainingForUser <= 0;
            const shortOnPoints = profil !== null && profil.soldePoints < selectedItem.costPoints;
            return <div className="skuup-shop-detail-content">
              <div className="skuup-shop-detail-scroll" tabIndex={0}>
                {selectedItem.imageUrl && !imagesProduitIndisponibles.has(selectedItem.imageUrl) ? <Image className="skuup-shop-detail-image" src={selectedItem.imageUrl} alt={t.imageAlt(selectedItem.nom)} width={600} height={400} unoptimized referrerPolicy="no-referrer" onError={() => { setImagesProduitIndisponibles((current) => new Set(current).add(selectedItem.imageUrl!)); }} /> : <div className="skuup-shop-detail-image skuup-shop-image-placeholder" aria-hidden="true"><SkkupIcon name={iconArticle(selectedItem.type)} size={168} /></div>}
                <h3>{selectedItem.nom}</h3>
                <p className="skuup-shop-detail-description">{selectedItem.description}</p>
                <div className="skuup-shop-detail-price"><SkkupIcon name="points" size={28} /><strong>{selectedItem.costPoints.toLocaleString(anglais ? "en-US" : "fr-FR")} {t.points}</strong></div>
                {shortOnPoints && <small className="skuup-shop-hint">{t.pointsShort}</small>}
              </div>
              <button className="skuup-button skuup-button-primary" type="button" disabled={outOfStock || limitReached || shortOnPoints || !profil} onClick={() => {
                if (selectedItem.type === "RAFFLE_TICKET") return;
                triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                setSelected(selectedItem);
                setPendingKey(null);
              }}>{t.buy}</button>
            </div>;
          })() : <div className="skuup-shop-detail-empty" role={catalogLoading ? "status" : undefined}>{catalogLoading ? t.loadingCatalog : t.chooseItem}</div>}
        </section>
      </div>

      <section className="skuup-shop-history" aria-labelledby="shop-history-title" aria-label={t.ariaHistory}>
        <div className="skuup-shop-history-heading"><div className="skuup-viewer-section-heading"><div><h2 id="shop-history-title">{t.history}</h2><p>{t.historyDescription}</p></div></div><button ref={historyTriggerRef} className="skuup-button skuup-button-outline" type="button" onClick={() => setHistoryOpen(true)}>{t.viewHistory}</button></div>
        <div className="skuup-shop-history-content">
          {historyError && <div className="skuup-shop-state skuup-shop-state-error"><button className="skuup-button skuup-button-outline" type="button" onClick={() => void chargerHistorique(historyPage)}>{t.retry}</button></div>}
          {historyLoading && purchases.length === 0 ? <p className="skuup-shop-state" role="status">{t.loadingHistory}</p> : !historyError && guaranteedPurchases.length === 0 ? <p className="skuup-shop-state">{t.noPurchases}</p> : guaranteedPurchases.length > 0 ? (
            <div className="skuup-shop-purchases" tabIndex={0}>
              {guaranteedPurchases.map((purchase) => (
                <article className="skuup-shop-purchase" key={purchase.id}>
                  <div className="skuup-shop-purchase-main"><span className="skuup-shop-purchase-icon" aria-hidden="true"><SkkupIcon name={iconArticle(purchase.itemType)} size={36} /></span><h3>{purchase.itemName}</h3></div>
                  <time className="skuup-shop-purchase-date" dateTime={purchase.createdAt}>{formaterDateRelativeAvecHeure(purchase.createdAt, langue)}</time>
                  <div className="skuup-shop-purchase-delivery">
                    {purchase.status === "READY_TO_REVEAL" ? (
                      revealedCodes[purchase.id] !== undefined ? <div className="skuup-shop-revealed-code"><small>{t.hideCode}</small><code>{revealedCodes[purchase.id]}</code></div> : <button className="skuup-button skuup-button-outline" type="button" disabled={revealingId !== null} onClick={() => void reveler(purchase.id)}>{revealingId === purchase.id ? t.revealing : t.reveal}</button>
                    ) : <span className="skuup-shop-status">{t.statusFulfilled}</span>}
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
        {!historyLoading && historyTotal > HISTORY_PAGE_SIZE && <div className="skuup-shop-pagination"><button className="skuup-button skuup-button-outline" type="button" disabled={historyPage <= 1} onClick={() => void chargerHistorique(historyPage - 1)}>{t.previous}</button><span>{t.page(historyPage, historyPages)}</span><button className="skuup-button skuup-button-outline" type="button" disabled={historyPage >= historyPages} onClick={() => void chargerHistorique(historyPage + 1)}>{t.next}</button></div>}
      </section>

      {historyOpen && <ViewerDialog title={t.historyDialogTitle} closeLabel={t.closeHistory} onClose={() => setHistoryOpen(false)} returnFocusRef={historyTriggerRef} className="skuup-purchase-history-dialog">
        {historyLoading && purchases.length === 0 ? <p role="status">{t.loadingHistory}</p> : historyError && purchases.length === 0 ? <div role="alert"><p>{t.historyError}</p><button className="skuup-button skuup-button-outline" type="button" onClick={() => void chargerHistorique(historyPage)}>{t.retry}</button></div> : guaranteedPurchases.length === 0 ? <p>{t.noPurchases}</p> : <ul className="skuup-viewer-purchase-history-list" aria-label={t.ariaHistory}>
          {guaranteedPurchases.map((purchase) => <li key={purchase.id}>
            <span className="skuup-viewer-purchase-history-icon" aria-hidden="true"><SkkupIcon name={iconArticle(purchase.itemType)} size={30} /></span>
            <span className="skuup-viewer-purchase-history-copy"><strong>{purchase.itemName}</strong><small>{formaterDateRelativeAvecHeure(purchase.createdAt, langue)} · {purchase.costPoints.toLocaleString(anglais ? "en-US" : "fr-FR")} {t.points}</small>
              {revealedCodes[purchase.id] !== undefined && <code>{revealedCodes[purchase.id]}</code>}
            </span>
            {purchase.status === "READY_TO_REVEAL" && revealedCodes[purchase.id] === undefined && <button className="skuup-button skuup-button-outline" type="button" disabled={revealingId !== null} onClick={() => void reveler(purchase.id)}>{revealingId === purchase.id ? t.revealing : t.reveal}</button>}
          </li>)}
        </ul>}
        {!historyLoading && historyTotal > HISTORY_PAGE_SIZE && <div className="skuup-shop-pagination"><button className="skuup-button skuup-button-outline" type="button" disabled={historyPage <= 1} onClick={() => void chargerHistorique(historyPage - 1)}>{t.previous}</button><span>{t.page(historyPage, historyPages)}</span><button className="skuup-button skuup-button-outline" type="button" disabled={historyPage >= historyPages} onClick={() => void chargerHistorique(historyPage + 1)}>{t.next}</button></div>}
      </ViewerDialog>}

      {selected && (
        <div className="skuup-shop-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) fermerConfirmation(); }}>
          <section ref={dialogRef} className="skuup-shop-dialog" role="dialog" aria-modal="true" aria-labelledby="shop-confirm-title" aria-describedby="shop-confirm-description" tabIndex={-1}>
            <button className="skuup-shop-dialog-close" type="button" aria-label={t.close} onClick={fermerConfirmation} disabled={buying}>×</button>
            <p className="skuup-kicker">{t.typeLabel(selected.type)}</p>
            <h2 id="shop-confirm-title">{t.confirmTitle}</h2>
            <p id="shop-confirm-description">{t.confirmText(selected.nom, selected.costPoints)}</p>
            <div className="skuup-shop-dialog-actions"><button ref={cancelButton} className="skuup-button skuup-button-outline" type="button" onClick={fermerConfirmation} disabled={buying}>{t.cancel}</button><button className="skuup-button skuup-button-primary" type="button" onClick={() => void confirmerAchat()} disabled={buying}>{buying ? t.purchasing : t.confirmBuy}</button></div>
          </section>
        </div>
      )}
    </div>
  );
}
