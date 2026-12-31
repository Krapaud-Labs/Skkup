import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ErreurApi } from "@/lib/api";
import { ecouterNotificationsDashboard } from "@/lib/dashboard-notifications";
import { TopbarDashboard } from "@/components/dashboard/TopbarDashboard";
import { DashboardToastHost } from "@/components/dashboard/DashboardToastHost";
import { TableauDeBord } from "./TableauDeBord";
import { imagesForSource, nextImageSource } from "@/test-utils/next-image";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const dashboardShellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");

// next/navigation, l'accès REST et le client temps réel sont simulés :
// ces tests vérifient le rendu et la réaction aux événements, pas les
// appels réseau réels.
const push = vi.fn();
const { useReducedMotion, langue } = vi.hoisted(() => ({
  useReducedMotion: vi.fn(() => false),
  langue: { value: "fr" as "fr" | "en" },
}));

vi.mock("@/components/i18n/LanguageProvider", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/i18n/LanguageProvider")>();
  return { ...original, useLanguage: () => ({ langue: langue.value, definirLangue: vi.fn() }) };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/dashboard",
}));

vi.mock("framer-motion", async (importOriginal) => {
  const original = await importOriginal<typeof import("framer-motion")>();
  return { ...original, useReducedMotion };
});

vi.mock("@/lib/dashboard", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/dashboard")>();
  return {
    ...original,
    recupererProfil: vi.fn(),
    recupererResumeDashboard: vi.fn(),
    recupererCartesAGratter: vi.fn(),
    preparerCarteAGratter: vi.fn(),
    gratterCarte: vi.fn(),
    enregistrerVisiteQuotidienne: vi.fn(),
    recupererTicketsTirage: vi.fn(),
    recupererAnnoncesActives: vi.fn(),
    recupererAnnoncesViewer: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
    recupererTiragesPublics: vi.fn(),
    inscrireTirage: vi.fn(),
    affecterTicketTirage: vi.fn(),
  };
});

// Faux client socket.io : capture les gestionnaires enregistrés par le
// composant pour pouvoir déclencher un événement depuis le test.
const gestionnaires = new Map<string, (donnees: unknown) => void>();
const disconnect = vi.fn();

vi.mock("@/lib/temps-reel", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/temps-reel")>();
  return {
    ...original,
    connecterTempsReel: vi.fn(() => ({
      on: (evenement: string, gestionnaire: (donnees: unknown) => void) => {
        gestionnaires.set(evenement, gestionnaire);
      },
      off: vi.fn(),
      disconnect,
    })),
  };
});

const {
  recupererProfil,
  recupererResumeDashboard,
  recupererCartesAGratter,
  preparerCarteAGratter,
  gratterCarte,
  enregistrerVisiteQuotidienne,
  recupererTicketsTirage,
  recupererAnnoncesActives,
  recupererAnnoncesViewer,
  recupererTiragesPublics,
  inscrireTirage,
  affecterTicketTirage,
} = await import("@/lib/dashboard");

const profilDeBase = {
  id: "user-1",
  email: "viewer@example.com",
  pseudo: "Viewer",
  soldePoints: 120,
  streakActuel: 3,
  streakMax: 5,
  dernierCheckinAt: new Date().toISOString(),
  derniereVisiteAt: new Date().toISOString(),
  createdAt: "2026-01-01T00:00:00.000Z",
};

const dateActiviteRecente = () => new Date().toISOString();

const resumeDashboardDeBase = {
  profil: { id: "user-1", pseudo: "Viewer", soldePoints: 120, streakActuel: 3, streakMax: 5, dernierCheckinAt: dateActiviteRecente(), derniereVisiteAt: dateActiviteRecente() },
  visionnage: { secondesValidees: 0, sessions: 0 },
  activite: { ticketsTirage: 0, cartesAGratterDisponibles: 0 },
  transactionsRecentes: [{ id: "tx-1", type: "VISITE_QUOTIDIENNE" as const, montant: 5, createdAt: dateActiviteRecente(), session: null }],
};

const ticketsDeBase = {
  tickets: [],
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
};

function preparerReponsesParDefaut() {
  vi.mocked(recupererProfil).mockResolvedValue(profilDeBase);
  vi.mocked(recupererResumeDashboard).mockResolvedValue(resumeDashboardDeBase);
  vi.mocked(recupererCartesAGratter).mockResolvedValue([]);
  vi.mocked(recupererTicketsTirage).mockResolvedValue(ticketsDeBase);
  vi.mocked(recupererAnnoncesActives).mockResolvedValue([]);
  vi.mocked(recupererTiragesPublics).mockResolvedValue([]);
  vi.mocked(inscrireTirage).mockResolvedValue({ ticketId: "ticket-new", raffleId: "draw-current" });
  vi.mocked(affecterTicketTirage).mockResolvedValue({ ticketId: "ticket-pending", raffleId: "draw-current" });
}

beforeEach(() => {
  const unsubscribe = ecouterNotificationsDashboard(() => undefined);
  unsubscribe();
  vi.clearAllMocks();
  langue.value = "fr";
  gestionnaires.clear();
  preparerReponsesParDefaut();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TableauDeBord", () => {
  test("ne relance pas les GET du tableau de bord au changement de langue", async () => {
    const rendu = render(<TableauDeBord />);
    expect(await screen.findByRole("heading", { name: "Ton espace de progression" })).toBeDefined();
    await waitFor(() => expect(recupererCartesAGratter).toHaveBeenCalledOnce());
    expect(recupererProfil).toHaveBeenCalledOnce();
    expect(recupererResumeDashboard).toHaveBeenCalledOnce();
    expect(recupererTicketsTirage).toHaveBeenCalledOnce();

    langue.value = "en";
    rendu.rerender(<TableauDeBord />);

    expect(await screen.findByRole("heading", { name: "Your progress space" })).toBeDefined();
    expect(recupererProfil).toHaveBeenCalledOnce();
    expect(recupererResumeDashboard).toHaveBeenCalledOnce();
    expect(recupererTicketsTirage).toHaveBeenCalledOnce();
    expect(recupererCartesAGratter).toHaveBeenCalledOnce();
  });

  test("désactive toutes les transitions du cockpit lorsque reduced-motion est actif", async () => {
    useReducedMotion.mockReturnValue(true);
    render(<TableauDeBord />);

    const heading = await screen.findByRole("heading", { name: "Ton espace de progression" });
    expect(imagesForSource(heading, "/assets/dashboard/icons/activity.png")).toHaveLength(0);
    expect(useReducedMotion).toHaveBeenCalled();
  });
  for (const viewport of [
    { name: "mobile", width: 320 },
    { name: "desktop", width: 1280 },
  ]) {
    test(`conserve les régions et actions accessibles en ${viewport.name}`, async () => {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: viewport.width });
      render(<TableauDeBord />);

      expect(await screen.findByRole("heading", { name: "Ton espace de progression" })).toBeDefined();
      expect(screen.queryByRole("region", { name: "Extension à associer" })).toBeNull();
      expect(screen.getByRole("heading", { name: "Cartes à gratter" })).toBeDefined();
      expect(screen.getByRole("heading", { name: "Activité récente" })).toBeDefined();
    });
  }

  test("affiche le solde de points et la série une fois les données chargées", async () => {
    render(<TableauDeBord />);

    expect((await screen.findAllByText("120")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("3 jours")).toBeDefined();
    const emptyDrawCopy = screen.getByText("Aucun tirage ouvert.");
    const emptyDrawState = emptyDrawCopy.closest(".skuup-viewer-v3-neutral-state");
    expect(emptyDrawState?.querySelector(".skuup-viewer-v3-empty-icon img")).not.toBeNull();
    expect(emptyDrawState?.querySelector(".skuup-viewer-v3-empty-copy strong")).toBe(emptyDrawCopy);
    expect(screen.getByText("Aucune carte dans ton inventaire.")).toBeTruthy();
    expect(screen.queryByText(/En direct|À jour|Mis à jour/)).toBeNull();
    const hero = screen.getByRole("banner", { name: "Ton espace de progression" });
    const kpis = hero.closest(".skuup-viewer-v3-overview-shell")?.querySelector(".skuup-viewer-v3-kpis");
    const pointsIcon = [...(kpis?.querySelectorAll<HTMLImageElement>("img.skuup-generated-icon") ?? [])].find(
      (image) => image.getAttribute("src")?.includes("points-128.webp") === true,
    );
    expect(pointsIcon?.getAttribute("src")).toBe("/assets/icons/ui/points-128.webp?v=b998798f");
    const streakIcon = kpis?.querySelector<HTMLImageElement>(".skuup-stat-card:nth-child(2) .skuup-stat-icon img.skuup-generated-icon");
    expect(streakIcon?.getAttribute("src")).toBe("/assets/dashboard/icons/calendar-128.webp?v=9427bb23");
    const ticketIcon = [...(kpis?.querySelectorAll<HTMLImageElement>("img.skuup-generated-icon") ?? [])].find(
      (image) => new URL(image.getAttribute("src") ?? "", "http://localhost").searchParams.get("url")?.replace(/[?#].*$/, "") === "/assets/dashboard/icons/raffle-ticket.png",
    );
    expect(new URL(ticketIcon?.getAttribute("src") ?? "", "http://localhost").searchParams.get("url")).toBe("/assets/dashboard/icons/raffle-ticket.png?v=5d2f9ea9");
    expect(kpis?.querySelector("img[src*='skkup-icon-ticket-s.png']")).toBeNull();
    expect(kpis?.querySelector(".skuup-stat-meter, .skuup-stat-progress-label")).toBeNull();
    expect(recupererCartesAGratter).toHaveBeenCalledTimes(1);
    expect(recupererTiragesPublics).toHaveBeenCalledOnce();
  });

  test("affiche l’état vide d’activité sans icône et conserve son texte et son action", async () => {
    vi.mocked(recupererResumeDashboard).mockResolvedValueOnce({
      ...resumeDashboardDeBase,
      transactionsRecentes: [],
    });

    render(<TableauDeBord />);

    const message = await screen.findByText("Aucune activité pour l’instant.");
    const panel = message.closest(".skuup-viewer-v3-activity-panel");
    expect(panel?.querySelector(".skuup-viewer-v3-empty-panel .skuup-viewer-v3-empty-icon")).toBeNull();
    expect(within(panel as HTMLElement).getByText("Les activités apparaîtront ici dès que ton compte aura des événements à afficher.")).toBeTruthy();
    expect(within(panel as HTMLElement).getByRole("link", { name: "Associer l’extension" }).getAttribute("href")).toBe("/dashboard/extension");
    expect(within(panel as HTMLElement).queryByRole("list", { name: "Activité récente" })).toBeNull();
  });

  test("recharge les données après une déconnexion puis une reconnexion", async () => {
    render(<TableauDeBord />);
    await screen.findByRole("heading", { name: "Ton espace de progression" });
    await waitFor(() => expect(screen.getByText("Visite quotidienne", { exact: true })).toBeTruthy());
    act(() => gestionnaires.get("disconnect")?.(undefined));
    await waitFor(() => expect(recupererResumeDashboard).toHaveBeenCalledTimes(2));

    let resolveProfil!: (value: typeof profilDeBase) => void;
    let resolveResume!: (value: typeof resumeDashboardDeBase) => void;
    let resolveTickets!: (value: typeof ticketsDeBase) => void;
    vi.mocked(recupererProfil).mockReturnValueOnce(new Promise((resolve) => { resolveProfil = resolve; }));
    vi.mocked(recupererResumeDashboard).mockReturnValueOnce(new Promise((resolve) => { resolveResume = resolve; }));
    vi.mocked(recupererTicketsTirage).mockReturnValueOnce(new Promise((resolve) => { resolveTickets = resolve; }));
    act(() => gestionnaires.get("connect")?.(undefined));

    await act(async () => {
      resolveProfil(profilDeBase);
      resolveResume(resumeDashboardDeBase);
      resolveTickets(ticketsDeBase);
    });
    await waitFor(() => expect(recupererResumeDashboard).toHaveBeenCalledTimes(3));
    expect(screen.getAllByText("120").length).toBeGreaterThanOrEqual(1);
  });

  test("ne fabrique pas de total nul ni de fraîcheur globale si les tickets initiaux échouent", async () => {
    vi.mocked(recupererTicketsTirage).mockRejectedValueOnce(new ErreurApi("Tickets indisponibles.", 503));
    render(<><DashboardToastHost langue="fr" /><TableauDeBord /></>);

    expect((await screen.findByRole("alert")).textContent).toContain("Les tickets de tirage sont temporairement indisponibles.");
    const ticketsKpi = screen.getAllByText("Tickets de tirage").find((element) => element.closest(".skuup-stat-card"))?.closest(".skuup-stat-card");
    expect(ticketsKpi?.textContent).toContain("…");
    expect(ticketsKpi?.textContent).not.toContain("0");
    expect(screen.queryByText(/En direct|À jour|Mis à jour|Reconnexion/)).toBeNull();
    expect(screen.getByText("Visite quotidienne", { exact: true })).toBeTruthy();
    act(() => gestionnaires.get("disconnect")?.(undefined));
    await waitFor(() => expect(recupererTicketsTirage).toHaveBeenCalledTimes(2));
  });

  test("un connect socket après un REST déjà en vol impose un rattrapage post-connexion", async () => {
    render(<TableauDeBord />);
    await screen.findByRole("heading", { name: "Ton espace de progression" });
    await waitFor(() => expect(screen.getByText("Visite quotidienne", { exact: true })).toBeTruthy());

    let resolveProfil!: (value: typeof profilDeBase) => void;
    let resolveResume!: (value: typeof resumeDashboardDeBase) => void;
    let resolveTickets!: (value: typeof ticketsDeBase) => void;
    vi.mocked(recupererProfil).mockReturnValueOnce(new Promise((resolve) => { resolveProfil = resolve; }));
    vi.mocked(recupererResumeDashboard).mockReturnValueOnce(new Promise((resolve) => { resolveResume = resolve; }));
    vi.mocked(recupererTicketsTirage).mockReturnValueOnce(new Promise((resolve) => { resolveTickets = resolve; }));
    act(() => window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(recupererResumeDashboard).toHaveBeenCalledTimes(2));

    act(() => gestionnaires.get("connect")?.(undefined));
    await act(async () => {
      resolveProfil(profilDeBase);
      resolveResume(resumeDashboardDeBase);
      resolveTickets(ticketsDeBase);
    });

    await waitFor(() => expect(recupererResumeDashboard).toHaveBeenCalledTimes(3));
    expect(screen.getByText("Visite quotidienne", { exact: true })).toBeTruthy();
  });

  test("signale l’échec du rattrapage après connect et conserve les données", async () => {
    render(<><DashboardToastHost langue="fr" /><TableauDeBord /></>);
    await screen.findByRole("heading", { name: "Ton espace de progression" });
    await waitFor(() => expect(screen.getByText("Visite quotidienne", { exact: true })).toBeTruthy());

    vi.mocked(recupererProfil).mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0));
    vi.mocked(recupererResumeDashboard).mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0));
    vi.mocked(recupererTicketsTirage).mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0));
    act(() => gestionnaires.get("connect")?.(undefined));

    await waitFor(() => expect(recupererResumeDashboard).toHaveBeenCalledTimes(2));
    expect(screen.getAllByText("120").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Visite quotidienne", { exact: true })).toBeTruthy();
    expect((await screen.findByRole("alert")).textContent).toContain("L’activité récente est temporairement indisponible.");
  });

  test("rattrape les données au retour réseau après un échec", async () => {
    render(<><DashboardToastHost langue="fr" /><TableauDeBord /></>);
    await screen.findByRole("heading", { name: "Ton espace de progression" });
    await waitFor(() => expect(screen.getByText("Visite quotidienne", { exact: true })).toBeTruthy());

    act(() => gestionnaires.get("disconnect")?.(undefined));
    vi.mocked(recupererProfil).mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0));
    vi.mocked(recupererResumeDashboard).mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0));
    vi.mocked(recupererTicketsTirage).mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0));
    vi.mocked(recupererCartesAGratter).mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0));

    act(() => gestionnaires.get("connect")?.(undefined));
    expect((await screen.findByRole("alert")).textContent).toContain("L’activité récente est temporairement indisponible.");

    act(() => window.dispatchEvent(new Event("online")));
    await waitFor(() => expect(recupererResumeDashboard).toHaveBeenCalledTimes(4));
    expect(screen.getAllByText("120").length).toBeGreaterThanOrEqual(1);
    await userEvent.click(screen.getByRole("button", { name: "Fermer la notification" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Les tickets de tirage sont temporairement indisponibles."));
  });

  test("affiche l’icône pièce devant chaque montant de l’activité récente", async () => {
    render(<TableauDeBord />);

    await screen.findByRole("heading", { name: "Activité récente" });
    const listeActivite = screen.getByRole("list", { name: "Activité récente" });
    const lignes = listeActivite.querySelectorAll(".skuup-viewer-v3-activity-item");

    expect(lignes).toHaveLength(1);
    const detailsVisite = lignes[0].querySelector(".skuup-viewer-v3-activity-copy small")?.textContent ?? "";
    expect(detailsVisite).not.toContain("Session non fournie");
    expect(detailsVisite).not.toContain("Session not provided");
    const pointsIcon = lignes?.[0].querySelector<HTMLImageElement>("img[data-icon='points'].skuup-generated-icon");
    expect(pointsIcon?.getAttribute("src")).toBe("/assets/icons/ui/points-128.webp?v=b998798f");
    expect(lignes?.[0].textContent).toContain("+5");
    const valeur = lignes?.[0].querySelector<HTMLElement>(".skuup-viewer-v3-activity-value");
    expect(valeur?.getAttribute("role")).toBe("group");
    expect(valeur?.getAttribute("aria-label")).toBe("+5 points");
    expect(valeur?.classList.contains("is-neutral")).toBe(false);
    expect(pointsIcon?.closest(".skuup-viewer-v3-activity-value")).toBe(valeur);
  });

  test("ouvre l’activité récente dans une modale accessible depuis le CTA", async () => {
    const user = userEvent.setup();
    render(<TableauDeBord />);
    const trigger = await screen.findByRole("button", { name: "Voir l’activité" });
    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Historique de l’activité" });
    expect(within(dialog).getByText("Visite quotidienne")).toBeTruthy();
    expect(dialog.querySelector(".skuup-viewer-v3-activity-item .skuup-viewer-v3-activity-icon")).toBeTruthy();
    expect(dashboardShellCss).toContain(".skuup-activity-history-dialog .skuup-viewer-v3-activity-item { display: grid;");
    expect(dashboardShellCss).toContain("grid-template-columns: 2rem minmax(0, 1fr) auto;");
    expect(dashboardShellCss).toMatch(/\.skuup-activity-history-dialog \.skuup-viewer-v3-activity-value \{[^}]*color:\s*var\(--dashboard-ink\);/);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Historique de l’activité" })).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  test("restaure le focus au CTA après fermeture de l’activité par le backdrop", async () => {
    const user = userEvent.setup();
    render(<TableauDeBord />);
    const trigger = await screen.findByRole("button", { name: "Voir l’activité" });
    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Historique de l’activité" });
    const backdrop = dialog.closest(".skuup-viewer-dialog-backdrop");

    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop!);

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Historique de l’activité" })).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  test("affiche un achat boutique dans l’activité récente en français avec l’icône points", async () => {
    vi.mocked(recupererResumeDashboard).mockResolvedValue({
      ...resumeDashboardDeBase,
      transactionsRecentes: [{ id: "shop-purchase-1", type: "SHOP_PURCHASE", montant: -100, createdAt: dateActiviteRecente(), session: null }],
    });
    render(<TableauDeBord />);

    expect(await screen.findByText("Achat boutique", { exact: true })).toBeDefined();
    const row = screen.getByText("Achat boutique", { exact: true }).closest(".skuup-viewer-v3-activity-item");
    expect(row?.querySelector(".skuup-viewer-v3-activity-icon img[src*='points-128.webp']")).not.toBeNull();
    expect(row?.textContent).toContain("-100");
  });

  test("localise un achat boutique dans l’activité récente en anglais", async () => {
    langue.value = "en";
    vi.mocked(recupererResumeDashboard).mockResolvedValue({
      ...resumeDashboardDeBase,
      transactionsRecentes: [{ id: "shop-purchase-1", type: "SHOP_PURCHASE", montant: -100, createdAt: dateActiviteRecente(), session: null }],
    });
    render(<TableauDeBord />);

    expect(await screen.findByText("Shop purchase", { exact: true })).toBeDefined();
  });

  test("présente une activité à zéro point avec un libellé neutre et accessible", async () => {
    vi.mocked(recupererResumeDashboard).mockResolvedValue({
      ...resumeDashboardDeBase,
      transactionsRecentes: [{
        id: "watch-session:session-1",
        type: "WATCH_TIME",
        montant: 0,
        createdAt: dateActiviteRecente(),
        session: { platform: "TWITCH", streamExternalId: "channel-1", dureeValideeSecondes: 600 },
      }],
    });
    render(<TableauDeBord />);

    await screen.findByRole("heading", { name: "Activité récente" });
    const ligne = screen.getByRole("list", { name: "Activité récente" }).querySelector(".skuup-viewer-v3-activity-item");
    const valeur = ligne?.querySelector<HTMLElement>(".skuup-viewer-v3-activity-value");

    expect(ligne).not.toBeNull();
    expect(ligne?.querySelector(".skuup-viewer-v3-activity-copy strong")?.textContent).toBe("Temps de visionnage");
    expect(ligne?.querySelector(".skuup-viewer-v3-activity-copy small")?.textContent).toContain("Twitch · 10 min validées");
    expect(valeur?.textContent).toBe("0");
    expect(valeur?.getAttribute("role")).toBe("group");
    expect(valeur?.getAttribute("aria-label")).toBe("0 point, aucun point crédité");
    expect(valeur?.classList.contains("text-accent-cta")).toBe(true);
    expect(valeur?.querySelector("img[data-icon='points']")).not.toBeNull();
  });

  test("référence une carte à gratter sans gain dans l’activité avec la pièce à droite", async () => {
    vi.mocked(recupererResumeDashboard).mockResolvedValue({
      ...resumeDashboardDeBase,
      transactionsRecentes: [{
        id: "scratch-card-no-win-1",
        type: "CARTE_A_GRATTER",
        montant: 0,
        createdAt: dateActiviteRecente(),
        session: null,
      }],
    });
    render(<TableauDeBord />);

    await screen.findByRole("heading", { name: "Activité récente" });
    const ligne = screen.getByRole("list", { name: "Activité récente" }).querySelector(".skuup-viewer-v3-activity-item");
    const valeur = ligne?.querySelector<HTMLElement>(".skuup-viewer-v3-activity-value");
    const pointsIcon = valeur?.querySelector<HTMLImageElement>("img[data-icon='points']");

    expect(ligne?.querySelector(".skuup-viewer-v3-activity-copy strong")?.textContent).toBe("Carte à gratter");
    const detailsCarte = ligne?.querySelector(".skuup-viewer-v3-activity-copy small")?.textContent ?? "";
    expect(detailsCarte).not.toContain("Session non fournie");
    expect(detailsCarte).not.toContain("Session not provided");
    expect(valeur?.textContent).toBe("0");
    expect(valeur?.getAttribute("aria-label")).toBe("0 point, aucun point crédité");
    expect(pointsIcon).not.toBeNull();
    expect(pointsIcon?.closest(".skuup-viewer-v3-activity-value")).toBe(valeur);
    expect(valeur?.classList.contains("text-accent-cta")).toBe(true);
    expect(ligne?.classList.contains("skuup-viewer-v3-activity-item")).toBe(true);
    expect(ligne?.lastElementChild).toBe(valeur);
  });

  test("représente les visites quotidiennes par un calendrier dans l’activité", async () => {
    render(<TableauDeBord />);

    const liste = await screen.findByRole("list", { name: "Activité récente" });
    const visite = within(liste).getByText("Visite quotidienne").closest("li");

    const calendar = visite?.querySelector<HTMLImageElement>(".skuup-viewer-v3-activity-icon img.skuup-generated-icon");
    expect(calendar?.getAttribute("src")).toBe("/assets/dashboard/icons/calendar-128.webp?v=9427bb23");
  });

  test("n’affiche ni compteur ni raccourci dans le bloc des cartes à gratter", async () => {
    render(<TableauDeBord />);

    const titre = await screen.findByRole("heading", { name: "Cartes à gratter" });
    const bloc = titre.closest(".skuup-dashboard-panel");

    expect(bloc?.querySelector(".skuup-dashboard-count")).toBeNull();
    expect(within(bloc as HTMLElement).queryByRole("link", { name: "Voir toutes les cartes" })).toBeNull();
  });

  test("illustre les cartes encore disponibles et garde le compteur des cartes utilisées", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([
      { id: "card-3", userId: "user-1", streakPalier: 3, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null },
      { id: "card-7", userId: "user-1", streakPalier: 7, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null },
      { id: "card-14", userId: "user-1", streakPalier: 14, grattee: true, gainType: "POINTS", gainMontant: 25, createdAt: dateActiviteRecente(), gratteeAt: dateActiviteRecente() },
    ]);

    render(<TableauDeBord />);

    const titre = await screen.findByRole("heading", { name: "Cartes à gratter" });
    const bloc = titre.closest(".skuup-dashboard-panel") as HTMLElement;
    const images = [...bloc.querySelectorAll<HTMLImageElement>(".skuup-viewer-v3-scratch-card-image")];

    expect(images.map(nextImageSource)).toEqual([
      "/assets/dashboard/rewards/scratch-ticket-classic.png",
      "/assets/dashboard/rewards/scratch-ticket-classic.png",
    ]);
    expect(bloc.textContent).toContain("2 cartes dans ton inventaire");
    expect(bloc.textContent).toContain("1 déjà utilisée");
    expect(bloc.querySelector(".skuup-viewer-v3-card-art-list button")).toBeNull();
    expect(within(bloc).getByRole("button", { name: /gratter/i })).toHaveProperty("disabled", false);
  });

  test("affiche une illustration pour chacune des deux cartes de l’inventaire", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([
      { id: "classic-1", userId: "user-1", streakPalier: 7, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null },
      { id: "premium-1", userId: "user-1", streakPalier: 14, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null },
    ]);

    render(<TableauDeBord />);

    const titre = await screen.findByRole("heading", { name: "Cartes à gratter" });
    const bloc = titre.closest(".skuup-dashboard-panel") as HTMLElement;
    const images = [...bloc.querySelectorAll<HTMLImageElement>(".skuup-viewer-v3-scratch-card-image")];

    expect(images.map(nextImageSource)).toEqual([
      "/assets/dashboard/rewards/scratch-ticket-classic.png",
      "/assets/dashboard/rewards/scratch-ticket-premium.png",
    ]);
    expect(bloc.textContent).toContain("2 cartes dans ton inventaire");
  });

  test("affiche le titre Dashboard sans logo S ni KPI dans son bloc", async () => {
    render(<TableauDeBord />);

    const hero = await screen.findByRole("banner", { name: "Ton espace de progression" });
    const logo = hero.querySelector("img[src*='/assets/brand/marks/skkup-s-favicon.png']");
    const title = hero.querySelector("#viewer-dashboard-title");

    expect(logo).toBeNull();
    expect(imagesForSource(title ?? hero, "/assets/dashboard/icons/activity.png")).toHaveLength(0);
    expect(title?.textContent).toBe("Ton espace de progression");
    expect(hero.querySelector(".skuup-kicker")).toBeNull();
    expect(hero.querySelectorAll(".skuup-stat-card")).toHaveLength(0);
    expect(hero.querySelector("img[src*='coin-points-transparent']")).toBeNull();
  });

  test("regroupe le hero et les indicateurs dans un même conteneur", async () => {
    render(<TableauDeBord />);

    const hero = await screen.findByRole("banner", { name: "Ton espace de progression" });
    const overview = hero.closest(".skuup-viewer-v3-overview-shell");

    expect(overview).not.toBeNull();
    expect(overview?.querySelector(".skuup-viewer-v3-hero")).toBe(hero);

    const kpis = overview?.querySelector(".skuup-viewer-v3-kpis");
    expect(kpis).not.toBeNull();
    expect(kpis?.querySelectorAll(".skuup-stat-card")).toHaveLength(3);
    expect(overview?.querySelector(".skuup-viewer-v3-hero")?.compareDocumentPosition(kpis as Node) ?? 0).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  test("ne rend pas la carte extension sur le dashboard principal", async () => {
    render(<TableauDeBord />);

    await screen.findByRole("heading", { name: "Cartes à gratter" });
    expect(screen.queryByRole("region", { name: "Extension à associer" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Gérer l’extension" })).toBeNull();
    expect(document.querySelector(".skuup-viewer-v3-extension")).toBeNull();
  });

  test("redirige vers /connexion si l'utilisateur n'est pas authentifié", async () => {
    vi.mocked(recupererProfil).mockRejectedValue(
      new ErreurApi("Non authentifié.", 401),
    );

    render(<TableauDeBord />);

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/connexion");
    });
  });

  test.skip("affiche les annonces publiques sans modifier leur contenu", async () => {
    vi.mocked(recupererAnnoncesActives).mockResolvedValue([
      {
        id: "annonce-1",
        titre: "Maintenance",
        texte: "Texte libre ADMIN\nConservé tel quel.",
        debutAt: null,
        finAt: null,
      },
    ]);

    render(<TableauDeBord />);

    expect(await screen.findByRole("heading", { name: "Maintenance" })).toBeDefined();
    expect(screen.getByText(/Texte libre ADMIN/)).toBeDefined();
    expect(screen.getByText(/Conservé tel quel/)).toBeDefined();
  });

  test.skip("ouvre une annonce dans une modale accessible", async () => {
    vi.mocked(recupererAnnoncesActives).mockResolvedValue([
      { id: "annonce-1", titre: "Maintenance", texte: "Contenu complet", debutAt: null, finAt: null },
    ]);

    render(<TableauDeBord />);

    fireEvent.click(await screen.findByRole("button", { name: /Maintenance/ }));
    expect(screen.getByRole("dialog", { name: "Maintenance" })).toBeDefined();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Maintenance" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: /Maintenance/ })));
  });

  test.skip("expose l’action métier principale avec un nom clavier explicite", async () => {
    vi.mocked(recupererAnnoncesActives).mockResolvedValue([
      { id: "annonce-1", titre: "Maintenance", texte: "Contenu", debutAt: null, finAt: null },
    ]);

    render(<TableauDeBord />);
    await screen.findByRole("button", { name: /Maintenance/ });
    expect(screen.getByRole("button", { name: "Valider ma visite" })).toBeDefined();
  });

  test.skip("annonce une indisponibilité du flux des annonces", async () => {
    vi.mocked(recupererAnnoncesActives).mockRejectedValue(new ErreurApi("Erreur réseau", 0));

    render(<TableauDeBord />);

    expect((await screen.findByRole("alert")).textContent).toContain("Les annonces sont temporairement indisponibles.");
  });

  test.skip("affiche le chargement indépendant des annonces", async () => {
    vi.mocked(recupererAnnoncesActives).mockImplementation(() => new Promise(() => undefined));

    render(<TableauDeBord />);

    expect(await screen.findByText("Chargement des annonces...")).toBeDefined();
  });

  test("affiche le chargement indépendant de l’activité récente", async () => {
    vi.mocked(recupererResumeDashboard).mockImplementation(() => new Promise(() => undefined));

    render(<TableauDeBord />);

    expect(await screen.findByText("Chargement de l’activité…")).toBeDefined();
  });

  test("garde les panneaux de hasard neutres pendant le chargement des participations", async () => {
    vi.mocked(recupererTicketsTirage).mockImplementation(() => new Promise(() => undefined));

    render(<TableauDeBord />);

    expect(await screen.findByText("Aucun tirage ouvert.")).toBeTruthy();
    expect(await screen.findByText("Aucune carte dans ton inventaire.")).toBeTruthy();
    expect(screen.getByText("Chargement des participations…")).toBeDefined();
    expect(recupererCartesAGratter).toHaveBeenCalledTimes(1);
  });

  test("affiche un grattage actif pour une carte confirmée et garde le suivi API", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([
      { id: "card-1", userId: "user-1", streakPalier: 3, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null },
      { id: "card-2", userId: "user-1", streakPalier: 7, grattee: true, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: dateActiviteRecente() },
    ]);

    render(<TableauDeBord />);

    const actionGrattage = await screen.findByRole("button", { name: "Gratter la carte" });
    expect(actionGrattage).toHaveProperty("disabled", false);
    expect(document.querySelectorAll(".skuup-viewer-v3-card-inventory-summary .sr-only")[0]?.textContent)
      .toBe("1 carte dans ton inventaire · 1 déjà utilisée");
    expect(screen.queryByRole("link", { name: "Consulter les récompenses" })).toBeNull();
    expect(preparerCarteAGratter).not.toHaveBeenCalled();
    expect(gratterCarte).not.toHaveBeenCalled();
    expect(recupererTiragesPublics).toHaveBeenCalledOnce();
  });

  test("conserve l’inventaire confirmé si son actualisation échoue", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValueOnce([
      { id: "card-1", userId: "user-1", streakPalier: 3, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null },
    ]);
    render(<><DashboardToastHost langue="fr" /><TableauDeBord /></>);
    expect(await screen.findByRole("button", { name: "Gratter la carte" })).toHaveProperty("disabled", false);
    expect(document.querySelectorAll(".skuup-viewer-v3-card-inventory-summary .sr-only")[0]?.textContent)
      .toBe("1 carte dans ton inventaire");

    await waitFor(() => expect(gestionnaires.get("scratch-card:unlocked")).toBeDefined());
    vi.mocked(recupererCartesAGratter).mockRejectedValueOnce(new ErreurApi("Indisponible", 503));
    act(() => gestionnaires.get("scratch-card:unlocked")?.(undefined));

    expect((await screen.findByRole("alert")).textContent).toContain("L’inventaire des cartes est temporairement indisponible.");
    expect(document.querySelectorAll(".skuup-viewer-v3-card-inventory-summary .sr-only")[0]?.textContent)
      .toBe("1 carte dans ton inventaire");
  });

  test("ouvre le ticket sélectionné et prépare son résultat via l’API", async () => {
    const card = { id: "card-1", userId: "user-1", streakPalier: 3, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null };
    vi.mocked(recupererCartesAGratter).mockResolvedValue([card]);
    vi.mocked(preparerCarteAGratter).mockResolvedValue({ carte: { ...card, gainType: "points", gainMontant: 5 } });

    render(<TableauDeBord />);
    fireEvent.click(await screen.findByRole("button", { name: "Gratter la carte" }));

    expect(await screen.findByRole("dialog", { name: "Gratte pour découvrir" })).toBeTruthy();
    await waitFor(() => expect(preparerCarteAGratter).toHaveBeenCalledWith("card-1"));
    expect(gratterCarte).not.toHaveBeenCalled();
  });

  test("affiche l’état vide des tirages sans masquer les KPI personnels", async () => {
    render(<TableauDeBord />);

    expect(await screen.findByText("Aucun tirage ouvert.")).toBeTruthy();
    expect(screen.getByText("Aucune carte dans ton inventaire.")).toBeTruthy();
    const emptyInventory = screen.getByText("Aucune carte dans ton inventaire.").closest(".skuup-viewer-v3-card-inventory-empty");
    const emptyInventoryIcon = emptyInventory?.querySelector("img");
    expect(emptyInventoryIcon?.getAttribute("width")).toBe("120");
    expect(emptyInventoryIcon?.getAttribute("height")).toBe("120");
    expect(nextImageSource(emptyInventoryIcon ?? null)).toBe("/assets/dashboard/icons/card-stack-128.webp");
    expect(emptyInventoryIcon?.getAttribute("src")).not.toContain("/_next/image");
    const emptyParticipation = screen.getByText("Aucune participation pour le moment.").closest(".skuup-viewer-v3-empty-panel");
    expect(emptyParticipation?.querySelector("img, svg")).toBeNull();
    expect(document.querySelector(".skuup-viewer-v3-activity-list")?.classList.contains("mt-4")).toBe(false);
    expect(screen.getAllByText("120").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("0")).toBeDefined();
    expect(recupererTiragesPublics).toHaveBeenCalledOnce();
  });

  test("structure les états neutres et rend la liste de participations accessible au clavier", async () => {
    vi.mocked(recupererTicketsTirage).mockResolvedValue({
      tickets: Array.from({ length: 4 }, (_, index) => ({
        ticketId: `ticket-${index + 1}`,
        raffleId: `raffle-${index + 1}`,
        raffleTitre: `Tirage ${index + 1}`,
        raffleStatut: "OUVERT",
        enAttente: false,
        obtenuLe: "2026-10-02T10:00:00.000Z",
        gagnant: false,
        lot: null,
      })),
      page: 1,
      limit: 10,
      total: 4,
      totalPages: 1,
    });

    render(<TableauDeBord />);

    const neutralCopy = await screen.findByText("Aucun tirage ouvert.");
    const neutralState = neutralCopy.closest(".skuup-viewer-v3-neutral-state");
    expect(neutralState?.querySelector(".skuup-viewer-v3-empty-icon")).not.toBeNull();
    expect(neutralCopy.closest(".skuup-viewer-v3-empty-copy")).not.toBeNull();
    expect(screen.queryByText("Indisponible pour le moment")).toBeNull();

    const list = await screen.findByRole("list", { name: "Tes participations" });
    expect(list.getAttribute("tabindex")).toBe("0");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    Object.defineProperty(list, "scrollHeight", { configurable: true, value: 500 });
    Object.defineProperty(list, "clientHeight", { configurable: true, value: 160 });
    list.scrollTop = 0;
    fireEvent.keyDown(list, { key: "End" });
    expect(list.scrollTop).toBe(340);
  });

  test("traduit les statuts beacon dans le suivi des tickets viewer", async () => {
    vi.mocked(recupererTicketsTirage).mockResolvedValue({
      tickets: [
        { ticketId: "ticket-pending", raffleId: "draw-pending", raffleTitre: "Tirage en attente", raffleStatut: "EN_ATTENTE_BEACON", enAttente: false, obtenuLe: "2026-10-02T10:00:00.000Z", gagnant: false, lot: null },
        { ticketId: "ticket-missed", raffleId: "draw-missed", raffleTitre: "Tirage manqué", raffleStatut: "RONDE_MANQUEE", enAttente: false, obtenuLe: "2026-10-02T10:00:00.000Z", gagnant: false, lot: null },
      ],
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    });

    render(<TableauDeBord />);

    expect(await screen.findByText(/En attente du beacon/u)).toBeDefined();
    expect(screen.getByText(/Ronde prévue manquée/u)).toBeDefined();
  });

  test("affiche les participations personnelles et les données du tirage courant", async () => {
    vi.mocked(recupererTicketsTirage).mockResolvedValue({
      tickets: [
        { ticketId: "ticket-current", raffleId: "draw-current", raffleTitre: "Tirage octobre · simulation", raffleStatut: "OUVERT", enAttente: false, obtenuLe: "2026-10-02T10:00:00.000Z", gagnant: false, lot: null },
        { ticketId: "ticket-archive", raffleId: "draw-archive", raffleTitre: "Tirage septembre · archive", raffleStatut: "TIRE", enAttente: false, obtenuLe: "2026-09-02T10:00:00.000Z", gagnant: false, lot: null },
      ], page: 1, limit: 10, total: 4, totalPages: 1,
    });
    vi.mocked(recupererTiragesPublics).mockResolvedValue([{
      id: "draw-current", titre: "Tirage octobre · simulation", description: "Un lot à gagner ce mois-ci.",
      dateOuverture: "2026-10-01T00:00:00.000Z", dateTirage: "2026-10-31T00:00:00.000Z", statut: "OUVERT",
      lots: [{ id: "prize-1", nom: "Carte cadeau", valeurEstimee: "50 €", quantite: 1, fournisseur: "Skkup" }], ticketsDistribues: 12,
    }]);

    render(<TableauDeBord />);

    expect(await screen.findByRole("list", { name: "Tes participations" })).toBeDefined();
    expect(screen.getAllByText("Tirage octobre · simulation")).toHaveLength(2);
    expect(screen.getByText("Tirage septembre · archive")).toBeDefined();
    expect(screen.queryByRole("button", { name: "S’inscrire" })).toBeNull();
    expect(screen.getByText(/1 × Carte cadeau/)).toBeDefined();
    expect(screen.getByText("1 ticket pour ce tirage")).toBeDefined();
    expect(recupererTiragesPublics).toHaveBeenCalledOnce();
  });

  test("affiche un ticket en attente séparément et permet de l’affecter explicitement à un tirage ouvert", async () => {
    vi.mocked(recupererTicketsTirage).mockResolvedValue({
      tickets: [{ ticketId: "ticket-pending", raffleId: null, raffleTitre: null, raffleStatut: null, enAttente: true, obtenuLe: "2026-12-28T10:00:00.000Z", gagnant: false, lot: null }],
      page: 1, limit: 10, total: 1, totalPages: 1,
    });
    vi.mocked(recupererTiragesPublics).mockResolvedValue([{
      id: "draw-open", titre: "Tirage ouvert", description: "", dateOuverture: "2026-12-01T00:00:00.000Z", dateTirage: "2027-01-15T20:00:00.000Z", statut: "OUVERT", lots: [], ticketsDistribues: 0,
    }]);

    render(<TableauDeBord />);

    expect(await screen.findByText("Ticket de tirage en attente")).toBeDefined();
    expect(screen.getByText(/Pas encore affecté à un tirage/)).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter au tirage ouvert" }));

    expect(affecterTicketTirage).toHaveBeenCalledWith("ticket-pending", "draw-open");
    await waitFor(() => expect(screen.queryByText("Ticket de tirage en attente")).toBeNull());
    expect(screen.getAllByText("Tirage ouvert")).toHaveLength(2);
  });

  test("demande le choix du tirage lorsque plusieurs tirages sont ouverts", async () => {
    vi.mocked(recupererTicketsTirage).mockResolvedValue({
      tickets: [{ ticketId: "ticket-pending", raffleId: null, raffleTitre: null, raffleStatut: null, enAttente: true, obtenuLe: "2026-12-28T10:00:00.000Z", gagnant: false, lot: null }],
      page: 1, limit: 10, total: 1, totalPages: 1,
    });
    vi.mocked(recupererTiragesPublics).mockResolvedValue([
      { id: "draw-one", titre: "Premier tirage", description: "", dateOuverture: "2026-12-01T00:00:00.000Z", dateTirage: "2027-01-15T20:00:00.000Z", statut: "OUVERT", lots: [], ticketsDistribues: 0 },
      { id: "draw-two", titre: "Second tirage", description: "", dateOuverture: "2026-12-01T00:00:00.000Z", dateTirage: "2027-02-15T20:00:00.000Z", statut: "OUVERT", lots: [], ticketsDistribues: 0 },
    ]);

    render(<TableauDeBord />);

    const select = await screen.findByRole("combobox", { name: "Choisir un tirage" });
    expect(affecterTicketTirage).not.toHaveBeenCalled();
    await userEvent.selectOptions(select, "draw-two");
    expect(affecterTicketTirage).toHaveBeenCalledWith("ticket-pending", "draw-two");
  });

  test("ignore les tirages fermés dans la carte Prochain tirage", async () => {
    vi.mocked(recupererTiragesPublics).mockResolvedValue([{
      id: "draw-current", titre: "Tirage octobre · simulation", description: "Description longue masquée dans l’aperçu.",
      dateOuverture: "2026-10-01T00:00:00.000Z", dateTirage: "2026-10-31T00:00:00.000Z", statut: "CLOTURE",
      lots: Array.from({ length: 5 }, (_, index) => ({
        id: `prize-${index + 1}`, nom: `Lot ${index + 1}`, valeurEstimee: `${50 + index} €`, quantite: 1, fournisseur: "Skkup",
      })), ticketsDistribues: 12,
    }]);

    render(<TableauDeBord />);

    expect(await screen.findByText("Aucun tirage ouvert.")).toBeTruthy();
    expect(screen.queryByText(/Lot [1-5]/)).toBeNull();
    expect(screen.queryByText("Description longue masquée dans l’aperçu.")).toBeNull();
    expect(screen.queryByRole("link", { name: /Voir les 5 lots/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "S’inscrire" })).toBeNull();
    expect(recupererTiragesPublics).toHaveBeenCalledOnce();
  });

  test("affiche le chargement du tirage indépendamment des autres cartes", async () => {
    vi.mocked(recupererTiragesPublics).mockImplementation(() => new Promise(() => undefined));

    render(<TableauDeBord />);

    expect(await screen.findByText("Chargement du tirage…")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Cartes à gratter" })).toBeDefined();
  });

  test("permet de relancer le chargement du tirage après une erreur", async () => {
    vi.mocked(recupererTiragesPublics)
      .mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0))
      .mockResolvedValueOnce([]);

    render(<TableauDeBord />);

    const message = await screen.findByText("Le tirage en cours est temporairement indisponible.");
    const panneau = message.closest(".skuup-viewer-v3-draws-panel");
    await userEvent.click(within(panneau as HTMLElement).getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByText("Aucun tirage ouvert.")).toBeDefined();
    expect(recupererTiragesPublics).toHaveBeenCalledTimes(2);
  });

  test("affiche le plus proche tirage ouvert, deux lots et confirme l’inscription", async () => {
    vi.mocked(recupererTiragesPublics).mockResolvedValue([
      { id: "draw-late", titre: "Tirage plus tard", description: "", dateOuverture: "2027-01-01T00:00:00.000Z", dateTirage: "2027-03-10T20:00:00.000Z", statut: "OUVERT", lots: [], ticketsDistribues: 0 },
      { id: "draw-closed", titre: "Tirage fermé", description: "", dateOuverture: "2026-12-01T00:00:00.000Z", dateTirage: "2026-12-20T20:00:00.000Z", statut: "CLOTURE", lots: [], ticketsDistribues: 0 },
      { id: "draw-soon", titre: "Tirage prochain", description: "", dateOuverture: "2026-12-01T00:00:00.000Z", dateTirage: "2027-01-15T20:00:00.000Z", statut: "OUVERT", lots: [
        { id: "prize-1", nom: "Console", valeurEstimee: "400", quantite: 1, fournisseur: "Skkup" },
        { id: "prize-2", nom: "Manette", valeurEstimee: "60", quantite: 2, fournisseur: "Partenaire" },
        { id: "prize-3", nom: "Carte cadeau", valeurEstimee: "50", quantite: 1, fournisseur: "Skkup" },
      ], ticketsDistribues: 12 },
    ]);
    vi.mocked(inscrireTirage).mockResolvedValue({ ticketId: "ticket-new", raffleId: "draw-soon" });

    render(<TableauDeBord />);

    expect(await screen.findByText("Tirage prochain")).toBeDefined();
    expect(screen.queryByText("Tirage plus tard")).toBeNull();
    expect(screen.queryByText("Tirage fermé")).toBeNull();
    const carteTirage = document.querySelector(".skuup-viewer-v3-draws-panel");
    expect(carteTirage?.querySelector(".skuup-viewer-v3-draw-open")?.textContent).toBe("En cours");
    expect(carteTirage?.querySelector(".skuup-viewer-v3-draw-title")?.textContent).toBe("Tirage prochain");
    expect(carteTirage?.querySelector("time")?.getAttribute("datetime")).toBe("2027-01-15T20:00:00.000Z");
    expect(carteTirage?.querySelectorAll(".skuup-viewer-v3-draw-prizes li")).toHaveLength(2);
    expect(carteTirage?.querySelector(".skuup-viewer-v3-draw-register")?.classList.contains("skuup-button-primary")).toBe(true);
    expect(screen.getByText("1 × Console")).toBeDefined();
    expect(screen.getByText("2 × Manette")).toBeDefined();
    expect(screen.queryByText("Carte cadeau")).toBeNull();
    expect(screen.getByRole("link", { name: "Voir les 3 lots" }).getAttribute("href")).toBe("/tirages");

    await userEvent.click(screen.getByRole("button", { name: "S’inscrire" }));

    expect(inscrireTirage).toHaveBeenCalledWith("draw-soon");
    expect(await screen.findByText("Inscription confirmée.")).toBeDefined();
    expect(screen.getByText("1 ticket pour ce tirage")).toBeDefined();
  });

  test("signale une inscription déjà existante sans répéter la requête", async () => {
    vi.mocked(recupererTiragesPublics).mockResolvedValue([{
      id: "draw-current", titre: "Tirage ouvert", description: "", dateOuverture: "2026-12-01T00:00:00.000Z", dateTirage: "2027-01-15T20:00:00.000Z", statut: "OUVERT", lots: [], ticketsDistribues: 0,
    }]);
    vi.mocked(inscrireTirage).mockRejectedValue(new ErreurApi("Already registered", 409));

    render(<TableauDeBord />);
    await userEvent.click(await screen.findByRole("button", { name: "S’inscrire" }));

    expect(await screen.findByText("Tu es déjà inscrit à ce tirage.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "S’inscrire" })).toBeNull();
  });

  test("conserve les sections disponibles lorsqu une section secondaire échoue", async () => {
    vi.mocked(recupererResumeDashboard).mockRejectedValue(new ErreurApi("Erreur réseau", 0));

    render(<TableauDeBord />);

    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeDefined();
    expect(screen.queryByText("L’activité récente est temporairement indisponible.")).toBeNull();
    expect(screen.getAllByText("120").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("heading", { name: "Cartes à gratter" })).toBeDefined();
  });

  test("relance le chargement d une section en erreur", async () => {
    vi.mocked(recupererResumeDashboard)
      .mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0))
      .mockResolvedValueOnce(resumeDashboardDeBase);

    render(<TableauDeBord />);

    await screen.findByRole("button", { name: "Réessayer" });
    expect(screen.queryByText("L’activité récente est temporairement indisponible.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByText("Visite quotidienne", { exact: true })).toBeDefined();
  });

  test.skip("retire l erreur des annonces après une reprise réussie", async () => {
    vi.mocked(recupererAnnoncesActives)
      .mockRejectedValueOnce(new ErreurApi("Erreur réseau", 0))
      .mockResolvedValueOnce([{ id: "annonce-1", titre: "Maintenance", texte: "Contenu", debutAt: null, finAt: null }]);

    render(<TableauDeBord />);

    await screen.findByText("Les annonces sont temporairement indisponibles.");
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByRole("heading", { name: "Maintenance" })).toBeDefined();
    expect(screen.queryByText("Les annonces sont temporairement indisponibles.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
  });

  test("met à jour le solde de points en direct sur réception de l'événement WebSocket", async () => {
    render(<TableauDeBord />);

    expect((await screen.findAllByText("120")).length).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(gestionnaires.get("points:updated")).toBeDefined();
    });
    const gestionnairePoints = gestionnaires.get("points:updated");

    act(() => {
      gestionnairePoints?.({ soldePoints: 145, montant: 25, type: "WATCH_TIME" });
    });

    expect((await screen.findAllByText("145")).length).toBeGreaterThanOrEqual(1);
  });

  test("ne présente aucun lien vers le catalogue Streams retiré", async () => {
    render(<TableauDeBord />);

    await screen.findByRole("heading", { name: "Ton espace de progression" });

    expect(screen.queryByRole("region", { name: "Regarde tes streams préférés et gagne des points" })).toBeNull();
    expect(screen.queryByRole("link", { name: /streams|chaînes/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /catalogue/i })).toBeNull();
  });

  test("ne réactive pas les appels de grattage après une mise à jour temps réel", async () => {
    render(<TableauDeBord />);

    expect(await screen.findByText("Aucun tirage ouvert.")).toBeTruthy();
    await waitFor(() => expect(gestionnaires.get("points:updated")).toBeDefined());
    vi.mocked(recupererProfil).mockResolvedValueOnce({ ...profilDeBase, soldePoints: 145 });
    act(() => {
      gestionnaires.get("points:updated")?.({ soldePoints: 145, montant: 25, type: "WATCH_TIME" });
    });

    expect((await screen.findAllByText("145")).length).toBeGreaterThanOrEqual(1);
    expect(recupererCartesAGratter).toHaveBeenCalledTimes(2);
    expect(preparerCarteAGratter).not.toHaveBeenCalled();
    expect(gratterCarte).not.toHaveBeenCalled();
    expect(recupererTiragesPublics).toHaveBeenCalledOnce();
  });

  test("valide automatiquement la visite quotidienne à la connexion", async () => {
    vi.mocked(enregistrerVisiteQuotidienne).mockResolvedValue({
      streakActuel: 14,
      streakMax: 14,
      soldePoints: 120,
      pointsCredites: 0,
      cartesDebloquees: [
        { id: "classic-1", streakPalier: 13 },
        { id: "classic-2", streakPalier: 13 },
        { id: "classic-3", streakPalier: 13 },
        { id: "premium-1", streakPalier: 14 },
      ],
    });
    vi.mocked(recupererProfil).mockResolvedValue({ ...profilDeBase, dernierCheckinAt: "2026-08-16T10:00:00.000Z" });
    render(<><DashboardToastHost langue="fr" /><TopbarDashboard profil={{ ...profilDeBase, role: "VIEWER" }} /><TableauDeBord /></>);

    await waitFor(() => expect(enregistrerVisiteQuotidienne).toHaveBeenCalledTimes(1));
    const confirmation = await screen.findByText("Visite confirmée : 3 cartes à gratter classiques et 1 carte à gratter premium.");
    const toast = confirmation.closest(".skuup-viewer-notification-toast");
    expect(toast?.getAttribute("role")).toBe("status");
    expect(toast?.getAttribute("aria-live")).toBe("polite");
    expect(document.querySelector(".skuup-viewer-v3-hero-copy")?.textContent).not.toContain("Visite confirmée");
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    await waitFor(() => expect(recupererAnnoncesViewer).toHaveBeenCalled());
    expect(document.querySelector(".skuup-viewer-notification-toast")?.textContent).toContain("Visite confirmée : 3 cartes à gratter classiques et 1 carte à gratter premium.");
    expect(screen.getAllByText("120").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("14 jours")).toBeDefined();
  }, 8000);

  test("ne confond pas l’activité du login avec le check-in récompensé", async () => {
    vi.mocked(recupererProfil).mockResolvedValue({
      ...profilDeBase,
      derniereVisiteAt: new Date().toISOString(),
      dernierCheckinAt: null,
    });
    render(<TableauDeBord />);

    await waitFor(() => expect(enregistrerVisiteQuotidienne).toHaveBeenCalledOnce());
  });

  test("utilise le fuseau sauvegardé du compte quand le navigateur a changé de zone", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-17T00:30:00.000Z"));
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      locale: "en-US",
      calendar: "gregory",
      numberingSystem: "latn",
      timeZone: "America/Los_Angeles",
    } as ReturnType<Intl.DateTimeFormat["resolvedOptions"]>);
    vi.mocked(recupererProfil).mockResolvedValue({
      ...profilDeBase,
      timeZone: "Pacific/Kiritimati",
      dernierCheckinAt: "2026-08-16T09:00:00.000Z",
    });
    render(<TableauDeBord />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(enregistrerVisiteQuotidienne).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  test("recharge les cartes après la fin du GET initial si le check-in finit ensuite", async () => {
    let terminerCheckin!: (value: {
      streakActuel: number;
      streakMax: number;
      soldePoints: number;
      pointsCredites: number;
      cartesDebloquees: Array<{ id: string; streakPalier: number }>;
    }) => void;
    vi.mocked(enregistrerVisiteQuotidienne).mockReturnValueOnce(new Promise((resolve) => {
      terminerCheckin = resolve;
    }));
    vi.mocked(recupererCartesAGratter)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: "daily-classic", userId: "user-1", streakPalier: 1, grattee: false, gainType: null, gainMontant: null, createdAt: dateActiviteRecente(), gratteeAt: null },
      ]);
    vi.mocked(recupererProfil).mockResolvedValue({ ...profilDeBase, dernierCheckinAt: "2026-08-16T10:00:00.000Z" });
    render(<><DashboardToastHost langue="fr" /><TableauDeBord /></>);

    expect(await screen.findByText("Aucune carte dans ton inventaire.")).toBeTruthy();
    await waitFor(() => expect(enregistrerVisiteQuotidienne).toHaveBeenCalledOnce());
    await act(async () => {
      terminerCheckin({
        streakActuel: 1,
        streakMax: 1,
        soldePoints: 120,
        pointsCredites: 0,
        cartesDebloquees: [{ id: "daily-classic", streakPalier: 1 }],
      });
    });

    expect(await screen.findByText("1 carte dans ton inventaire")).toBeTruthy();
    expect(recupererCartesAGratter).toHaveBeenCalledTimes(2);
  });

  test("confirme le check-in en anglais avec le type et le nombre de cartes à gratter", async () => {
    langue.value = "en";
    vi.mocked(enregistrerVisiteQuotidienne).mockResolvedValue({
      streakActuel: 1,
      streakMax: 1,
      soldePoints: 120,
      pointsCredites: 0,
      cartesDebloquees: [{ id: "classic-1", streakPalier: 1 }],
    });
    vi.mocked(recupererProfil).mockResolvedValue({ ...profilDeBase, dernierCheckinAt: "2026-08-16T10:00:00.000Z" });
    render(<><DashboardToastHost langue="en" /><TableauDeBord /></>);

    expect(await screen.findByText("Daily visit confirmed: 1 classic scratch card.")).toBeTruthy();
  });

  test("confirme l'enregistrement du check-in quand les cartes à gratter sont suspendues", async () => {
    vi.mocked(enregistrerVisiteQuotidienne).mockResolvedValue({
      streakActuel: 1,
      streakMax: 1,
      soldePoints: 120,
      pointsCredites: 0,
      cartesDebloquees: [],
    });
    vi.mocked(recupererProfil).mockResolvedValue({ ...profilDeBase, dernierCheckinAt: "2026-08-16T10:00:00.000Z" });
    render(<><DashboardToastHost langue="fr" /><TableauDeBord /></>);

    expect(await screen.findByText(
      "Visite confirmée. Aucune carte n’a été retournée. Actualise l’inventaire des cartes.",
    )).toBeTruthy();
  });

  test("explains in English when scratch cards are temporarily suspended", async () => {
    langue.value = "en";
    vi.mocked(enregistrerVisiteQuotidienne).mockResolvedValue({
      streakActuel: 1,
      streakMax: 1,
      soldePoints: 120,
      pointsCredites: 0,
      cartesDebloquees: [],
    });
    vi.mocked(recupererProfil).mockResolvedValue({ ...profilDeBase, dernierCheckinAt: "2026-08-16T10:00:00.000Z" });
    render(<><DashboardToastHost langue="en" /><TableauDeBord /></>);

    expect(await screen.findByText(
      "Daily visit confirmed. No card was returned. Refresh your card inventory.",
    )).toBeTruthy();
  });

  test("garde le grattage neutralisé sans appeler ses endpoints", async () => {
    render(<TableauDeBord />);

    expect(await screen.findByText("Aucun tirage ouvert.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gratter la carte" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Gratter automatiquement" })).toBeNull();
    expect(screen.queryByRole("dialog", { name: "Gratte pour découvrir" })).toBeNull();
    expect(recupererCartesAGratter).toHaveBeenCalledTimes(1);
    expect(preparerCarteAGratter).not.toHaveBeenCalled();
    expect(gratterCarte).not.toHaveBeenCalled();
  });
});
