import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ErreurApi } from "@/lib/api";
import { CentreRecompenses, progressionPalier } from "./CentreRecompenses";
import { DashboardToastHost } from "./DashboardToastHost";
import { imagesForSource } from "@/test-utils/next-image";

const mockLanguage = vi.hoisted(() => ({ langue: "fr" as "fr" | "en" }));
const realtime = vi.hoisted(() => ({
  handlers: {} as Record<string, () => void>,
  on: vi.fn(),
  off: vi.fn(),
  disconnect: vi.fn(),
}));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => mockLanguage }));
vi.mock("@/lib/temps-reel", () => ({
  connecterTempsReel: () => ({
    on: (event: string, handler: () => void) => {
      realtime.on(event, handler);
      realtime.handlers[event] = handler;
    },
    off: realtime.off,
    disconnect: realtime.disconnect,
  }),
  EVENEMENT_CARTE_DEBLOQUEE: "scratch-card:unlocked",
  EVENEMENT_POINTS_MIS_A_JOUR: "points:updated",
  EVENEMENT_STREAK_MIS_A_JOUR: "streak:updated",
}));
vi.mock("@/lib/dashboard", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/dashboard")>();
  return { ...original, recupererCartesAGratter: vi.fn(), recupererTicketsTirage: vi.fn(), preparerCarteAGratter: vi.fn(), gratterCarte: vi.fn() };
});

const { gratterCarte, preparerCarteAGratter, recupererCartesAGratter, recupererTicketsTirage } = await import("@/lib/dashboard");
const carte = (streakPalier: number) => ({ id: "card-1", userId: "user-1", streakPalier, grattee: false, gainType: "POINTS", gainMontant: 25, createdAt: "2026-10-01T00:00:00.000Z", gratteeAt: null });

beforeEach(() => {
  vi.clearAllMocks();
  realtime.handlers = {};
  mockLanguage.langue = "fr";
  vi.mocked(recupererTicketsTirage).mockResolvedValue({ tickets: [], page: 1, limit: 6, total: 0, totalPages: 1 });
  vi.mocked(preparerCarteAGratter).mockResolvedValue({ carte: carte(7) });
  vi.mocked(gratterCarte).mockResolvedValue({ carte: { ...carte(7), grattee: true, gratteeAt: "2026-11-25T10:00:00.000Z" }, ticketCree: false });
});

describe("CentreRecompenses - preuve de rendu contractuel", () => {
  test("actualise la collection sur les événements Viewer qui modifient les récompenses", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(7)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    await waitFor(() => expect(recupererCartesAGratter).toHaveBeenCalledTimes(1));
    expect(realtime.on).toHaveBeenCalledWith("scratch-card:unlocked", expect.any(Function));
    expect(realtime.on).toHaveBeenCalledWith("points:updated", expect.any(Function));
    expect(realtime.on).toHaveBeenCalledWith("streak:updated", expect.any(Function));

    act(() => realtime.handlers["scratch-card:unlocked"]?.());
    await waitFor(() => expect(recupererCartesAGratter).toHaveBeenCalledTimes(2));
  });

  test("reprend le titre simple et le titre de collection approuvés", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    const title = await screen.findByRole("heading", { level: 1, name: "Récompenses" });
    expect(title.querySelector("img,svg")).toBeNull();
    expect(title.parentElement?.querySelector(".skuup-kicker")).toBeNull();
    expect(await screen.findByRole("heading", { level: 2, name: "Collection de cartes à gratter" })).toBeDefined();
    expect(title.parentElement?.querySelector(".skuup-kicker")).toBeNull();
  });
  test("conserve l'état loading tant que les réponses de collection et tickets ne sont pas disponibles", () => {
    vi.mocked(recupererCartesAGratter).mockImplementation(() => new Promise(() => undefined));
    vi.mocked(recupererTicketsTirage).mockImplementation(() => new Promise(() => undefined));
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    expect(document.querySelector(".skuup-rewards-loading")?.getAttribute("aria-busy")).toBe("true");
  });

  test("affiche l'état vide quand le contrat renvoie une collection sans cartes", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    expect(await screen.findByText("Aucune carte à gratter pour le moment.")).toBeDefined();
    expect(imagesForSource(document, "/assets/dashboard/icons/activity.png")).not.toHaveLength(0);
    expect(screen.getByText("Sélectionne une carte récompense.")).toBeDefined();
    expect(document.querySelector(".skuup-rewards-selected-art")).toBeNull();
  });

  test("affiche zéro ticket quand le total paginé est absent mais la liste est vide", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([]);
    vi.mocked(recupererTicketsTirage).mockResolvedValue({ tickets: [], page: 1, limit: 6 } as never);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    expect(await screen.findByText("0 tickets")).toBeDefined();
  });

  test("rend le détail de la carte sélectionnée avec le ticket entier et son action", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(7)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);
    expect(await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" })).toBeDefined();
    const selected = document.querySelector(".skuup-rewards-selected");
    expect(selected?.querySelector(".skuup-rewards-selected-art .skuup-rewards-ticket-artwork")).not.toBeNull();
    expect(selected?.querySelector(".skuup-rewards-available")?.textContent).toBe("Carte disponible");
    expect(selected?.querySelector(".skuup-rewards-possible strong")?.textContent).toBe("Gains possibles pour ce type de carte");
    expect(screen.queryByText(/grattage est suspendu/i)).toBeNull();
    expect(selected?.querySelector(".skuup-rewards-selected-action")?.textContent).toBe("Gratter la carte");
    const illustration = document.querySelector(".skuup-rewards-selected-art");
    expect(imagesForSource(illustration!, "/assets/dashboard/rewards/scratch-ticket-classic.png")).toHaveLength(1);
    expect(screen.queryByText("Cette carte est disponible selon le contrat de ton compte.")).toBeNull();
  });

  test("utilise l’asset Premium pour les paliers à partir de 14 jours", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(14)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" });
    const detailImage = imagesForSource(document.querySelector(".skuup-rewards-selected")!, "/assets/dashboard/rewards/scratch-ticket-premium.png")[0];
    const collectionImage = imagesForSource(document.querySelector(".skuup-scratch-card")!, "/assets/dashboard/rewards/scratch-ticket-premium.png")[0];
    expect(detailImage).toBeDefined();
    expect(detailImage.getAttribute("src")).toBe("/assets/dashboard/rewards/scratch-ticket-premium.png");
    expect(detailImage.getAttribute("loading")).toBe("eager");
    expect(collectionImage).toBeDefined();
    expect(collectionImage.getAttribute("loading")).toBe("lazy");
    expect(collectionImage.getAttribute("src")).toBe("/assets/dashboard/rewards/scratch-ticket-premium.png");
  });

  test("affiche le badge positif en anglais pour une carte disponible", async () => {
    mockLanguage.langue = "en";
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(7)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    await screen.findByRole("heading", { level: 2, name: "Card details" });
    expect(document.querySelector(".skuup-rewards-available")?.textContent).toBe("Card available");
    expect(screen.getByRole("button", { name: "Select Classic scratch card 1 of 1" })).toBeDefined();
  });

  test.each([
    {
      name: "Classic",
      streakPalier: 7,
      outcomes: ["Aucun gain", "5 points", "10 points", "15 points", "1 carte Classic à gratter supplémentaire"],
      absentOutcome: "Un ticket de tirage",
    },
    {
      name: "Premium",
      streakPalier: 14,
      outcomes: ["30 points", "40 points", "50 points", "Accès au concours"],
      absentOutcome: "1 carte Classic à gratter supplémentaire",
    },
  ])("affiche les gains possibles contractuels d’une carte $name", async ({ streakPalier, outcomes, absentOutcome }) => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(streakPalier)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    const outcomeList = await screen.findByRole("list");
    expect(Array.from(outcomeList.querySelectorAll("li"), (item) => item.textContent)).toEqual(outcomes);
    expect(outcomeList.textContent).not.toContain(absentOutcome);
  });

  test("permet de parcourir les cartes disponibles avec les boutons précédent et suivant", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([
      { ...carte(7), id: "card-older", createdAt: "2026-10-01T00:00:00.000Z" },
      { ...carte(14), id: "card-newer", createdAt: "2026-10-02T00:00:00.000Z" },
    ]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    const previous = await screen.findByRole("button", { name: "Carte précédente" });
    const next = screen.getByRole("button", { name: "Carte suivante" });
    expect(screen.getByRole("button", { name: "Sélectionner Carte à gratter Premium 1 sur 2" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Sélectionner Carte à gratter Classic 2 sur 2" })).toBeDefined();
    expect(previous.hasAttribute("disabled")).toBe(false);
    expect(next.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Carte 2 sur 2")).toBeDefined();

    await userEvent.click(previous);
    expect(screen.getByText("Carte 1 sur 2")).toBeDefined();
    expect(previous.hasAttribute("disabled")).toBe(true);
    expect(next.hasAttribute("disabled")).toBe(false);

    await userEvent.click(next);
    expect(screen.getByText("Carte 2 sur 2")).toBeDefined();
  });

  test("ouvre le modal de grattage avec la préparation API existante", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(7)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    const scratchAction = await screen.findByRole("button", { name: "Gratter la carte" });
    await userEvent.click(scratchAction);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(preparerCarteAGratter).toHaveBeenCalledWith("card-1"));
    expect(dialog.querySelector<HTMLElement>(".skuup-scratch-modal-card")?.style.backgroundImage).toContain("scratch-ticket-classic.png");
    expect(dialog.querySelector<HTMLImageElement>(".skuup-scratch-modal-mask-source")?.getAttribute("src")).toContain("scratch-ticket-classic-foil-mask.png");
    expect(dialog.querySelector<HTMLElement>(".skuup-scratch-zone")?.style.maskImage).toContain("scratch-ticket-classic-foil-mask.png");
    expect(gratterCarte).not.toHaveBeenCalled();
  });

  test("retire toutes les cartes utilisées de la grille et du détail", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([{ ...carte(7), grattee: true }]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    expect(await screen.findByText("Aucune carte à gratter pour le moment.")).toBeDefined();
    expect(document.querySelectorAll(".skuup-rewards-grid .skuup-scratch-card")).toHaveLength(0);
    expect(document.querySelector(".skuup-rewards-card-art.is-used")).toBeNull();
    expect(screen.queryByText("Cette carte a déjà été utilisée.")).toBeNull();
  });

  test("affiche les cartes sans progression de série dans le détail", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(0)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);
    await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" });
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  test("retire les cartes utilisées de la grille sans fausser les KPI", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([
      carte(0),
      { ...carte(0), id: "used-card", grattee: true, gratteeAt: "2026-11-08T00:00:00.000Z" },
    ]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" });
    expect(screen.queryByText("DISPONIBLE")).toBeNull();
    expect(document.querySelectorAll(".skuup-rewards-grid .skuup-scratch-card")).toHaveLength(1);
    expect(document.querySelector(".skuup-rewards-grid.is-sparse")).toBeNull();
    expect(document.querySelector(".skuup-rewards-card-art.is-used")).toBeNull();
    expect(screen.getByText("Collection totale")).toBeDefined();
    expect(screen.getByText("2 cartes")).toBeDefined();
    expect(screen.getByText("Disponibles")).toBeDefined();
    expect(screen.getByText("1 carte")).toBeDefined();
    expect(screen.queryByRole("tab")).toBeNull();
  });

  test("hides used cards from the English grid and keeps collection KPIs accurate", async () => {
    mockLanguage.langue = "en";
    vi.mocked(recupererCartesAGratter).mockResolvedValue([
      carte(0),
      { ...carte(0), id: "used-card", grattee: true, gratteeAt: "2026-11-08T00:00:00.000Z" },
    ]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    await screen.findByRole("heading", { level: 2, name: "Card details" });
    expect(screen.queryByText("AVAILABLE")).toBeNull();
    expect(document.querySelectorAll(".skuup-rewards-grid .skuup-scratch-card")).toHaveLength(1);
    expect(document.querySelector(".skuup-rewards-grid.is-sparse")).toBeNull();
    expect(document.querySelector(".skuup-rewards-card-art.is-used")).toBeNull();
    expect(screen.getByText("Total collection")).toBeDefined();
    expect(screen.getByText("2 cards")).toBeDefined();
    expect(screen.getByText("Available")).toBeDefined();
    expect(screen.getByText("1 card")).toBeDefined();
    expect(screen.queryByRole("tab")).toBeNull();
  });

  test("annonce l'erreur contractuelle quand les données sont absentes", async () => {
    vi.mocked(recupererCartesAGratter).mockRejectedValue(new ErreurApi("Récompenses indisponibles.", 503));
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Récompenses indisponibles."));
  });

  test("permet de relancer le chargement après une erreur API", async () => {
    vi.mocked(recupererCartesAGratter)
      .mockRejectedValueOnce(new ErreurApi("Récompenses indisponibles.", 503))
      .mockResolvedValueOnce([carte(7)]);
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    expect(screen.queryByText("Récompenses indisponibles.")).toBeNull();
    await userEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" })).toBeDefined();
    expect(recupererCartesAGratter).toHaveBeenCalledTimes(2);
  });

  test("conserve les récompenses confirmées quand un rafraîchissement échoue", async () => {
    vi.mocked(recupererCartesAGratter)
      .mockResolvedValueOnce([carte(7)])
      .mockRejectedValueOnce(new ErreurApi("Récompenses indisponibles.", 503));
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    expect(await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" })).toBeDefined();
    await waitFor(() => expect(recupererCartesAGratter).toHaveBeenCalledTimes(1));
    window.dispatchEvent(new Event("focus"));

    expect(screen.queryByText("Récompenses indisponibles.")).toBeNull();
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeDefined();
    expect(screen.queryByText("Les dernières données confirmées restent affichées, mais leur actualisation a échoué.")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Détail d’une carte" })).toBeDefined();
  });

  test("conserve le total des tickets dans le KPI sans panneau redondant", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(0)]);
    vi.mocked(recupererTicketsTirage).mockResolvedValue({
      tickets: [
        { ticketId: "latest", raffleId: "r1", raffleTitre: "Tirage récent", raffleStatut: "TIRE", enAttente: false, obtenuLe: "2026-11-08T10:15:00.000Z", gagnant: true, lot: { id: "prize-1", nom: "Console réelle" } },
        { ticketId: "closed", raffleId: "r2", raffleTitre: "Tirage clôturé", raffleStatut: "CLOTURE", enAttente: false, obtenuLe: "2026-11-07T10:15:00.000Z", gagnant: false, lot: null },
        { ticketId: "open", raffleId: "r3", raffleTitre: "Tirage ouvert", raffleStatut: "OUVERT", enAttente: false, obtenuLe: "2026-11-06T10:15:00.000Z", gagnant: false, lot: null },
        { ticketId: "lost", raffleId: "r4", raffleTitre: "Tirage perdu", raffleStatut: "TIRE", enAttente: false, obtenuLe: "2026-11-05T10:15:00.000Z", gagnant: false, lot: null },
      ],
      page: 1,
      limit: 6,
      total: 4,
      totalPages: 1,
    });

    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" });
    expect(screen.queryByRole("heading", { level: 2, name: "Tickets acquis" })).toBeNull();
    expect(document.querySelector(".skuup-secondary-kpi-strip")?.textContent).toContain("4 tickets");
    expect(document.querySelector(".skuup-rewards-tickets")).toBeNull();
  });

  test("n'affiche aucun lot sans résultat gagnant confirmé par le contrat", async () => {
    vi.mocked(recupererCartesAGratter).mockResolvedValue([carte(0)]);
    vi.mocked(recupererTicketsTirage).mockResolvedValue({
      tickets: [{ ticketId: "open", raffleId: "r1", raffleTitre: "Tirage ouvert", raffleStatut: "OUVERT", enAttente: false, obtenuLe: "2026-11-08T10:15:00.000Z", gagnant: false, lot: { id: "unconfirmed", nom: "Lot non confirmé" } }],
      page: 1,
      limit: 6,
      total: 1,
      totalPages: 1,
    });
    render(<><DashboardToastHost langue={mockLanguage.langue} /><CentreRecompenses /></>);

    await screen.findByRole("heading", { level: 2, name: "Détail d’une carte" });
    expect(document.querySelector(".skuup-secondary-kpi-strip")?.textContent).toContain("1 tickets");
    expect(screen.queryByText("Lot non confirmé")).toBeNull();
  });

  test("borne la progression aux limites du palier", () => {
    expect(progressionPalier(3, 7)).toBe(3);
    expect(progressionPalier(9, 7)).toBe(7);
    expect(progressionPalier(-1, 7)).toBe(0);
  });
});
