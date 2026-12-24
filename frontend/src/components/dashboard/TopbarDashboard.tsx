"use client";

import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { MenuCompteDashboard } from "@/components/dashboard/MenuCompteDashboard";
import {
  ecouterStatutTirageDashboard,
  publierNotificationDashboard,
} from "@/lib/dashboard-notifications";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import {
  compterAnnoncesNonLuesViewer,
  recupererAnnoncesViewer,
  type AnnonceViewer,
  type Profil,
} from "@/lib/dashboard";
import { connecterTempsReel, EVENEMENT_TIRAGE_STATUT } from "@/lib/temps-reel";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const CLE_ANNONCES_LUES = "skkup-dashboard-read-announcements-v1";
const TAILLE_LOT_ANNONCES_LUES = 1000;
const DUREE_ANNONCES_LUES_MS = 365 * 24 * 60 * 60 * 1000;
const cleAnnoncesLuesPourProfil = (profilId: string) =>
  `${CLE_ANNONCES_LUES}:${encodeURIComponent(profilId)}`;

type StockageAnnoncesLues = { version: 2; datesLecture: Record<string, number> };

function lireAnnoncesLues(value: unknown, maintenant = Date.now()): Set<string> {
  if (Array.isArray(value)) {
    return new Set(
      value.filter((id): id is string => typeof id === "string" && id.length <= 64),
    );
  }
  if (!value || typeof value !== "object") return new Set();
  const stockage = value as Partial<StockageAnnoncesLues>;
  if (stockage.version !== 2 || !stockage.datesLecture || typeof stockage.datesLecture !== "object") {
    return new Set();
  }
  return new Set(
    Object.entries(stockage.datesLecture)
      .filter(([id, date]) => id.length <= 64 && Number.isFinite(date) && maintenant - date < DUREE_ANNONCES_LUES_MS && maintenant >= date)
      .map(([id]) => id),
  );
}

function serialiserAnnoncesLues(
  value: unknown,
  ids: Set<string>,
  maintenant = Date.now(),
): StockageAnnoncesLues {
  const source = value && typeof value === "object" && !Array.isArray(value)
    ? value as Partial<StockageAnnoncesLues>
    : null;
  const precedentes = source?.version === 2 && source.datesLecture ? source.datesLecture : {};
  const datesLecture: Record<string, number> = {};
  for (const id of ids) {
    if (!id || id.length > 64) continue;
    const date = precedentes[id];
    datesLecture[id] = Number.isFinite(date) && maintenant - date < DUREE_ANNONCES_LUES_MS && maintenant >= date
      ? date
      : maintenant;
  }
  return { version: 2, datesLecture };
}

async function calculerTotalAnnoncesNonLues(
  readIds: string[],
): Promise<number> {
  const idsUniques = [
    ...new Set(readIds.filter((id) => id.trim().length > 0 && id.length <= 64)),
  ];
  const lots: string[][] = [];
  for (
    let index = 0;
    index < idsUniques.length;
    index += TAILLE_LOT_ANNONCES_LUES
  ) {
    lots.push(idsUniques.slice(index, index + TAILLE_LOT_ANNONCES_LUES));
  }
  if (lots.length === 0) lots.push([]);

  let nombrePublie: number | null = null;
  let empreintePubliee: string | null = null;
  let nombreLuPublie = 0;
  for (const lot of lots) {
    const resultat = await compterAnnoncesNonLuesViewer(lot);
    const empreinte =
      typeof resultat.publishedSetFingerprint === "string"
        ? resultat.publishedSetFingerprint.toLowerCase()
        : "";
    if (
      !Number.isSafeInteger(resultat.publishedCount) ||
      resultat.publishedCount < 0 ||
      !Number.isSafeInteger(resultat.readPublishedCount) ||
      resultat.readPublishedCount < 0 ||
      resultat.readPublishedCount > lot.length ||
      resultat.readPublishedCount > resultat.publishedCount ||
      !/^[a-f0-9]{64}$/.test(empreinte)
    ) {
      throw new Error("Réponse de comptage des annonces invalide.");
    }
    if (
      (nombrePublie !== null && nombrePublie !== resultat.publishedCount) ||
      (empreintePubliee !== null && empreintePubliee !== empreinte)
    ) {
      throw new Error("Le jeu des annonces publiées a changé entre les lots.");
    }
    nombrePublie = resultat.publishedCount;
    empreintePubliee = empreinte;
    nombreLuPublie += resultat.readPublishedCount;
    if (
      !Number.isSafeInteger(nombreLuPublie) ||
      nombreLuPublie > nombrePublie
    ) {
      throw new Error("Le total des annonces lues est incohérent.");
    }
  }
  return Math.max(0, (nombrePublie ?? 0) - nombreLuPublie);
}

export function TopbarDashboard({
  profil,
  title,
  notificationLabel = "Notifications",
  admin = false,
}: {
  profil: Profil | null;
  title?: string;
  notificationLabel?: string;
  admin?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [annonces, setAnnonces] = useState<AnnonceViewer[]>([]);
  const [annoncesChargeesPour, setAnnoncesChargeesPour] = useState<
    string | null
  >(null);
  const [annoncesLues, setAnnoncesLues] = useState<Set<string>>(
    () => new Set(),
  );
  const [annoncesLuesHydrateesPour, setAnnoncesLuesHydrateesPour] = useState<
    string | null
  >(null);
  const [compteurAnnonces, setCompteurAnnonces] = useState<{
    profilId: string;
    signatureLectures: string;
    versionActualisation: number;
    valeur: number;
  } | null>(null);
  const [actualisationCompteurAnnonces, setActualisationCompteurAnnonces] =
    useState(0);
  const [chargement, setChargement] = useState(false);
  const [chargementSuivant, setChargementSuivant] = useState(false);
  const [curseurSuivant, setCurseurSuivant] = useState<string | null>(null);
  const [erreurEtape, setErreurEtape] = useState<"annonces" | "page-suivante" | null>(null);
  const [annonceSelectionnee, setAnnonceSelectionnee] =
    useState<AnnonceViewer | null>(null);
  const dialogueAnnonce = useRef<HTMLDivElement>(null);
  const boutonNotifications = useRef<HTMLButtonElement>(null);
  const popoverNotifications = useRef<HTMLElement>(null);
  const [positionPopover, setPositionPopover] = useState<{
    left: number;
    top: number;
    maxHeight: number;
  } | null>(null);
  const requeteAnnonces = useRef(0);
  const requeteCompteurAnnonces = useRef(0);
  const prechargementAnnoncesPour = useRef<string | null>(null);
  const focusARestaurer = useRef<HTMLElement | null>(null);
  const { langue } = useLanguage();
  const langueCourante = useRef(langue);
  useEffect(() => {
    langueCourante.current = langue;
  }, [langue]);
  const pathname = usePathname();
  const cleAnnoncesLues = profil?.id
    ? cleAnnoncesLuesPourProfil(profil.id)
    : null;
  const annoncesLuesHydratees =
    cleAnnoncesLues !== null && annoncesLuesHydrateesPour === cleAnnoncesLues;
  const signatureLectures = useMemo(
    () => JSON.stringify([...annoncesLues].sort()),
    [annoncesLues],
  );
  const annoncesChargees = Boolean(
    profil?.id && annoncesChargeesPour === profil.id,
  );
  const annoncesActuelles = annoncesChargees ? annonces : [];
  const curseurAnnoncesActuel = annoncesChargees ? curseurSuivant : null;
  const compteurConnuPourProfil = Boolean(
    profil?.id &&
    annoncesLuesHydratees &&
    compteurAnnonces !== null &&
    compteurAnnonces.profilId === profil.id &&
    compteurAnnonces.signatureLectures === signatureLectures &&
    compteurAnnonces.versionActualisation === actualisationCompteurAnnonces,
  );
  const notificationsNonLues = compteurConnuPourProfil
    ? compteurAnnonces!.valeur
    : 0;
  const libelleNotifications =
    compteurConnuPourProfil && notificationsNonLues > 0
      ? `${notificationLabel}, ${notificationsNonLues} ${langue === "en" ? `unread notification${notificationsNonLues === 1 ? "" : "s"}` : `notification${notificationsNonLues > 1 ? "s" : ""} non lue${notificationsNonLues > 1 ? "s" : ""}`}`
      : notificationLabel;

  useEffect(() => {
    if (!cleAnnoncesLues) {
      return;
    }

    let stockageBrut: unknown = [];
    try {
      stockageBrut = JSON.parse(window.localStorage.getItem(cleAnnoncesLues) ?? "[]");
    } catch {
      stockageBrut = [];
    }
    const annoncesLuesDepuisStockage = lireAnnoncesLues(stockageBrut);
    const temporisateur = window.setTimeout(() => {
      setAnnoncesLues(annoncesLuesDepuisStockage);
      setAnnoncesLuesHydrateesPour(cleAnnoncesLues);
    }, 0);
    return () => window.clearTimeout(temporisateur);
  }, [cleAnnoncesLues]);

  useEffect(() => {
    if (!cleAnnoncesLues || !annoncesLuesHydratees) return;
    try {
      window.localStorage.setItem(
        cleAnnoncesLues,
        JSON.stringify(serialiserAnnoncesLues(
          JSON.parse(window.localStorage.getItem(cleAnnoncesLues) ?? "[]"),
          annoncesLues,
        )),
      );
    } catch {
      // La lecture reste mémorisée en mémoire si le stockage local échoue.
    }
  }, [annoncesLues, annoncesLuesHydratees, cleAnnoncesLues]);

  function marquerAnnonceLue(id: string) {
    setAnnoncesLues((courantes) =>
      courantes.has(id) ? courantes : new Set(courantes).add(id),
    );
  }

  useEffect(() => {
    const profilId = profil?.id;
    if (!profilId || !annoncesLuesHydratees) return;

    const idRequete = ++requeteCompteurAnnonces.current;
    const signatureCourante = signatureLectures;
    const versionActualisationCourante = actualisationCompteurAnnonces;
    void calculerTotalAnnoncesNonLues([...annoncesLues])
      .then((valeur) => {
        if (idRequete === requeteCompteurAnnonces.current) {
          setCompteurAnnonces({
            profilId,
            signatureLectures: signatureCourante,
            versionActualisation: versionActualisationCourante,
            valeur,
          });
        }
      })
      .catch(() => {
        // Sans réponse exacte, le badge reste masqué et l’erreur est coalescée
        // par le bus si le rafraîchissement temps réel recommence.
        publierNotificationDashboard(
          "Notifications",
          langueCourante.current === "en" ? "Unable to refresh the unread notification count." : "Impossible d’actualiser le nombre de notifications non lues.",
          "error",
        );
      });

    return () => {
      requeteCompteurAnnonces.current += 1;
    };
  }, [
    actualisationCompteurAnnonces,
    annoncesLues,
    annoncesLuesHydratees,
    profil?.id,
    signatureLectures,
  ]);

  const chargerAnnonces = useCallback(async ({
    actualiserCompteur = true,
  }: { actualiserCompteur?: boolean } = {}) => {
    const profilId = profil?.id;
    if (!profilId) return;
    if (actualiserCompteur)
      setActualisationCompteurAnnonces((courant) => courant + 1);
    const idRequete = ++requeteAnnonces.current;
    setChargement(true);
    setErreurEtape(null);
    try {
      const resultat = await recupererAnnoncesViewer();
      if (idRequete === requeteAnnonces.current) {
        setAnnonces(resultat.items);
        setCurseurSuivant(resultat.nextCursor);
        setAnnoncesChargeesPour(profilId);
      }
    } catch {
      if (idRequete === requeteAnnonces.current) {
        setErreurEtape("annonces");
        publierNotificationDashboard(
          langueCourante.current === "en" ? "Announcements" : "Annonces",
          langueCourante.current === "en" ? "Unable to load announcements." : "Impossible de charger les annonces.",
          "error",
        );
      }
    } finally {
      if (idRequete === requeteAnnonces.current) setChargement(false);
    }
  }, [profil?.id]);

  useEffect(() => {
    const profilId = profil?.id;
    if (
      !profilId ||
      !annoncesLuesHydratees ||
      prechargementAnnoncesPour.current === profilId
    )
      return;
    prechargementAnnoncesPour.current = profilId;
    const temporisateur = window.setTimeout(
      () => void chargerAnnonces({ actualiserCompteur: false }),
      0,
    );
    return () => {
      window.clearTimeout(temporisateur);
      requeteAnnonces.current += 1;
      if (prechargementAnnoncesPour.current === profilId)
        prechargementAnnoncesPour.current = null;
    };
  }, [annoncesLuesHydratees, chargerAnnonces, profil?.id]);

  useLayoutEffect(() => {
    if (!ouvert) return;
    const positionner = () => {
      const bouton = boutonNotifications.current;
      const popover = popoverNotifications.current;
      if (!bouton || !popover) return;
      const rem = Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
      const marge = rem * 0.75;
      const ancre = bouton.getBoundingClientRect();
      const dimensions = popover.getBoundingClientRect();
      const largeur = Math.min(dimensions.width, window.innerWidth - marge * 2);
      const hauteurMax = Math.max(0, Math.min(window.innerHeight * 0.7, 34 * rem, window.innerHeight - marge * 2));
      const gauche = Math.min(
        window.innerWidth - marge - largeur,
        Math.max(marge, ancre.right - largeur),
      );
      const hauteur = Math.min(dimensions.height, hauteurMax);
      const dessous = ancre.bottom + 8;
      const dessus = ancre.top - hauteur - 8;
      const haut =
        dessous + hauteur <= window.innerHeight - marge
          ? dessous
          : dessus >= marge
            ? dessus
            : Math.max(marge, window.innerHeight - marge - hauteur);
      setPositionPopover((courante) =>
        courante?.left === gauche &&
        courante.top === haut &&
        courante.maxHeight === hauteurMax
          ? courante
          : { left: gauche, top: haut, maxHeight: hauteurMax },
      );
    };
    positionner();
    window.addEventListener("resize", positionner);
    window.addEventListener("scroll", positionner, true);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(positionner);
    if (boutonNotifications.current)
      observer?.observe(boutonNotifications.current);
    if (popoverNotifications.current)
      observer?.observe(popoverNotifications.current);
    return () => {
      window.removeEventListener("resize", positionner);
      window.removeEventListener("scroll", positionner, true);
      observer?.disconnect();
    };
  }, [
    annonces,
    chargement,
    chargementSuivant,
    curseurSuivant,
    erreurEtape,
    ouvert,
  ]);

  function basculerNotifications() {
    if (ouvert) {
      requeteAnnonces.current += 1;
      setOuvert(false);
      setChargement(false);
      setChargementSuivant(false);
      return;
    }
    setOuvert(true);
    setChargementSuivant(false);
    if (annoncesLuesHydratees && !chargement) void chargerAnnonces();
  }

  async function chargerPageSuivante() {
    if (!curseurSuivant || chargementSuivant) return;
    const curseur = curseurSuivant;
    const idRequete = requeteAnnonces.current;
    setChargementSuivant(true);
    setErreurEtape(null);
    try {
      const resultat = await recupererAnnoncesViewer(curseur);
      if (idRequete === requeteAnnonces.current) {
        setAnnonces((courantes) => {
          const ids = new Set(courantes.map((annonce) => annonce.id));
          return [
            ...courantes,
            ...resultat.items.filter((annonce) => !ids.has(annonce.id)),
          ];
        });
        setCurseurSuivant(resultat.nextCursor);
      }
    } catch {
      if (idRequete === requeteAnnonces.current) {
        setErreurEtape("page-suivante");
        publierNotificationDashboard(
          langue === "en" ? "Announcements" : "Annonces",
          langue === "en" ? "Unable to load more announcements." : "Impossible de charger les annonces suivantes.",
          "error",
        );
      }
    } finally {
      if (idRequete === requeteAnnonces.current) setChargementSuivant(false);
    }
  }

  useEffect(() => {
    if (!profil?.id || admin) return;
    const actualiserAnnonces = () => void chargerAnnonces();
    if (pathname === "/dashboard")
      return ecouterStatutTirageDashboard(actualiserAnnonces);

    const socket = connecterTempsReel();
    socket.on(EVENEMENT_TIRAGE_STATUT, actualiserAnnonces);
    return () => {
      socket.off(EVENEMENT_TIRAGE_STATUT, actualiserAnnonces);
      socket.disconnect();
    };
  }, [admin, chargerAnnonces, pathname, profil?.id]);

  useEffect(() => {
    if (!ouvert) return;

    const popover = popoverNotifications.current;
    const premierControle = popover?.querySelector<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    );
    (premierControle ?? popover)?.focus();
  }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;

    function fermerAuClicExterieur(event: PointerEvent) {
      const cible = event.target;
      if (!(cible instanceof Node)) return;
      if (
        boutonNotifications.current?.contains(cible) ||
        popoverNotifications.current?.contains(cible)
      )
        return;
      requeteAnnonces.current += 1;
      setOuvert(false);
      setChargement(false);
      setChargementSuivant(false);
    }

    function fermerAvecEchap(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      requeteAnnonces.current += 1;
      setOuvert(false);
      setChargement(false);
      setChargementSuivant(false);
      boutonNotifications.current?.focus();
    }

    document.addEventListener("pointerdown", fermerAuClicExterieur);
    document.addEventListener("keydown", fermerAvecEchap);
    return () => {
      document.removeEventListener("pointerdown", fermerAuClicExterieur);
      document.removeEventListener("keydown", fermerAvecEchap);
    };
  }, [ouvert]);

  function ouvrirAnnonce(annonce: AnnonceViewer) {
    requeteAnnonces.current += 1;
    setChargement(false);
    setChargementSuivant(false);
    setOuvert(false);
    marquerAnnonceLue(annonce.id);
    setAnnonceSelectionnee(annonce);
  }

  function rendreAnnonces() {
    return (
      <>
        {chargement || (!erreurEtape && profil?.id && !annoncesChargees) ? (
          <p role="status">{langue === "en" ? "Loading announcements…" : "Chargement des annonces…"}</p>
        ) : erreurEtape === "annonces" && annoncesActuelles.length === 0 ? (
          <button type="button" className="skuup-viewer-notification-item" onClick={() => void chargerAnnonces()}>
            {langue === "en" ? "Retry" : "Réessayer"}
          </button>
        ) : annoncesActuelles.length ? (
          annoncesActuelles.map((annonce) => {
            const nonLue =
              annoncesLuesHydratees && !annoncesLues.has(annonce.id);
            const etatLecture =
              langue === "en"
                ? nonLue
                  ? "unread announcement"
                  : "read announcement"
                : nonLue
                  ? "annonce non lue"
                  : "annonce lue";
            return (
              <button
                key={annonce.id}
                type="button"
                className={`skuup-viewer-notification-item ${nonLue ? "is-unread" : "is-read"}`}
                aria-label={`${annonce.titre}, ${etatLecture}`}
                onClick={() => ouvrirAnnonce(annonce)}
              >
                <span className="skuup-viewer-notification-item-heading">
                  <strong>{annonce.titre}</strong>
                  <span className="skuup-viewer-notification-read-state">
                    {langue === "en" ? (nonLue ? "Unread" : "Read") : (nonLue ? "À lire" : "Lue")}
                  </span>
                </span>
                <span className="skuup-viewer-notification-preview">{annonce.texte}</span>
              </button>
            );
          })
        ) : (
          <p role="status">{langue === "en" ? "No announcements available." : "Aucune annonce disponible."}</p>
        )}
        {erreurEtape === "annonces" && annoncesActuelles.length > 0 && (
          <button type="button" className="skuup-viewer-notification-item" onClick={() => void chargerAnnonces()}>
            {langue === "en" ? "Retry" : "Réessayer"}
          </button>
        )}
        {erreurEtape === "page-suivante" && (
          <button type="button" className="skuup-viewer-notification-item" onClick={() => void chargerPageSuivante()}>
            {langue === "en" ? "Retry" : "Réessayer"}
          </button>
        )}
        {curseurAnnoncesActuel && (
          <button
            type="button"
            className="skuup-viewer-notification-item"
            onClick={chargerPageSuivante}
            disabled={chargementSuivant}
          >
            {chargementSuivant
              ? langue === "en" ? "Loading…" : "Chargement…"
              : langue === "en" ? "Load more" : "Charger plus"}
          </button>
        )}
      </>
    );
  }

  useEffect(() => {
    if (!annonceSelectionnee) return;
    const dialogue = dialogueAnnonce.current;
    const precedent = document.activeElement as HTMLElement | null;
    focusARestaurer.current = precedent;
    dialogue?.focus();
    function gererClavier(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAnnonceSelectionnee(null);
        return;
      }
      if (event.key !== "Tab" || !dialogue) return;
      const elements = [
        ...dialogue.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ),
      ];
      if (!elements.length) return;
      const premier = elements[0];
      const dernier = elements[elements.length - 1];
      if (document.activeElement === dialogue) {
        event.preventDefault();
        (event.shiftKey ? dernier : premier).focus();
      } else if (event.shiftKey && document.activeElement === premier) {
        event.preventDefault();
        dernier.focus();
      } else if (!event.shiftKey && document.activeElement === dernier) {
        event.preventDefault();
        premier.focus();
      }
    }
    document.addEventListener("keydown", gererClavier);
    return () => document.removeEventListener("keydown", gererClavier);
  }, [annonceSelectionnee]);

  useEffect(() => {
    if (annonceSelectionnee || !focusARestaurer.current) return;
    const precedent = focusARestaurer.current;
    focusARestaurer.current = null;
    if (precedent !== document.body && precedent.isConnected) precedent.focus();
    else boutonNotifications.current?.focus();
  }, [annonceSelectionnee]);

  return (
    <div className="skuup-viewer-topbar">
      {title && <h1 className="skuup-viewer-topbar-title">{title}</h1>}
      <div className="skuup-viewer-topbar-actions">
        <div className="relative skuup-notification-anchor">
          <button
            ref={boutonNotifications}
            type="button"
            className="skuup-viewer-icon-button"
            aria-label={libelleNotifications}
            aria-expanded={ouvert}
            aria-controls="viewer-notifications"
            onClick={basculerNotifications}
          >
            <SkkupIcon name="notificationBell" size={28} />
            {notificationsNonLues > 0 && (
              <span
                className="skuup-viewer-notification-badge"
                aria-hidden="true"
              >
                {notificationsNonLues > 9 ? "9+" : notificationsNonLues}
              </span>
            )}
          </button>
          {ouvert &&
            typeof document !== "undefined" &&
            createPortal(
              <section
                ref={popoverNotifications}
                id="viewer-notifications"
                className="skuup-viewer-notification-popover"
                aria-label={notificationLabel}
                tabIndex={-1}
                style={{
                  position: "fixed",
                  left: positionPopover?.left ?? 12,
                  top: positionPopover?.top ?? 12,
                  right: "auto",
                  maxHeight:
                    positionPopover?.maxHeight ?? "calc(100dvh - 24px)",
                  visibility: positionPopover ? "visible" : "hidden",
                }}
              >
                <strong>{notificationLabel}</strong>
                <div
                  className="skuup-viewer-notification-list"
                  aria-live="polite"
                >
                  {rendreAnnonces()}
                </div>
              </section>,
              document.body,
            )}
        </div>
        <MenuCompteDashboard profil={profil} />
      </div>
      {annonceSelectionnee &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="skuup-viewer-announcement-backdrop"
            onMouseDown={(event) => {
              if (event.target !== event.currentTarget) return;
              event.preventDefault();
              dialogueAnnonce.current?.focus();
            }}
          >
            <div
              ref={dialogueAnnonce}
              className="skuup-viewer-announcement-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="viewer-announcement-title"
              aria-describedby="viewer-announcement-body"
              tabIndex={-1}
            >
              <header className="skuup-viewer-announcement-header">
                <div className="skuup-viewer-announcement-heading">
                  <p className="skuup-viewer-announcement-kicker">
                    {langue === "en" ? "Announcement" : "Annonce"}
                  </p>
                  <h2 id="viewer-announcement-title">
                    {annonceSelectionnee.titre}
                  </h2>
                </div>
                <button
                  type="button"
                  className="skuup-viewer-announcement-close"
                  aria-label={
                    langue === "en" ? "Close announcement" : "Fermer l’annonce"
                  }
                  onClick={() => setAnnonceSelectionnee(null)}
                >
                  <SkkupIcon name="close" size={16} />
                </button>
              </header>
              <div
                id="viewer-announcement-body"
                className="skuup-viewer-announcement-content"
                tabIndex={0}
              >
                <p>{annonceSelectionnee.texte}</p>
              </div>
              <footer className="skuup-viewer-announcement-footer">
                <button
                  type="button"
                  className="skuup-button skuup-button-primary"
                  onClick={() => setAnnonceSelectionnee(null)}
                >
                  {langue === "en" ? "Close" : "Fermer"}
                </button>
              </footer>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
