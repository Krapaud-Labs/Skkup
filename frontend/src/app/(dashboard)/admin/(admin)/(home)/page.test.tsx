import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const remplacer = vi.fn();
const recupererProfil = vi.fn();
const recupererResumeDashboardAdmin = vi.fn();
const socketState = vi.hoisted(() => ({ handlers: new Map<string, () => void>() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: remplacer }), usePathname: () => "/admin" }));
vi.mock("@/lib/dashboard", () => ({ recupererProfil }));
vi.mock("@/lib/admin", () => ({ recupererResumeDashboardAdmin }));
vi.mock("@/lib/temps-reel", () => ({
  connecterTempsReel: () => ({
    on: (event: string, handler: () => void) => socketState.handlers.set(event, handler),
    off: vi.fn(),
    disconnect: vi.fn(),
  }),
  EVENEMENT_RESULTAT_TIRAGE: "raffle:result",
  EVENEMENT_TIRAGE_STATUT: "raffle:status",
  EVENEMENT_UTILISATEURS_INSCRITS: "users:count",
}));
vi.mock("@/components/admin/NavigationAdmin", () => ({ NavigationAdmin: () => <nav aria-label="Navigation administration" /> }));

const { default: PageAdministration } = await import("./page");
const resume = { counts: { users: 12, activeUsers: 9, openRaffles: 2, availableLots: 48, activeAnnouncements: 1, openFraudFlags: 3 }, recentActivity: [{ id: "a1", action: "PUBLISH", entityType: "CONTENT", entityId: "faq", createdAt: "2026-10-03T10:00:00Z", actor: { id: "u1", pseudo: "Ada" } }], raffles: [{ id: "r1", titre: "Tirage test", description: "Description contractuelle", dateTirage: "2026-10-10T10:00:00Z", statut: "OUVERT", _count: { tickets: 4 } }], lots: [], announcements: [{ id: "a2", titre: "Annonce test", texte: "Texte contractuel", actif: true, debutAt: null, finAt: null }], fraudFlags: [] };

beforeEach(() => { vi.clearAllMocks(); socketState.handlers.clear(); recupererProfil.mockResolvedValue({ pseudo: "Ada", role: "ADMIN" }); recupererResumeDashboardAdmin.mockResolvedValue(resume); });

describe("PageAdministration", () => {
  test("consomme le résumé et rend le cockpit V3 sans ancien formulaire monolithique", async () => {
    render(<PageAdministration />);
    const title = await screen.findByRole("heading", { name: "Administration Skkup" });
    expect(title.querySelector("img[src='/assets/brand/marks/skkup-s-favicon.png']")).toBeNull();
    await waitFor(() => expect(recupererResumeDashboardAdmin).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("heading", { name: "Tirages à piloter" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Signalements à traiter/ }).every((link) => link.getAttribute("href") === "/admin/moderation")).toBe(true);
    expect(screen.queryByRole("heading", { name: "Nouveau sponsor" })).toBeNull();
    expect(screen.queryByText("PUBLISH")).toBeNull();
    expect(screen.queryByRole("heading", { name: /journal d’audit/i })).toBeNull();
    expect(screen.getByText("Tirage test")).toBeTruthy();
    expect(screen.getByText("Annonce test")).toBeTruthy();
    const drawsKpi = screen.getByRole("link", { name: /Tirages ouverts/ });
    const lotsKpi = screen.getByRole("link", { name: /Lots disponibles/ });
    const sourceOf = (image: HTMLImageElement | null) => {
      const src = image?.getAttribute("src") ?? "";
      const url = new URL(src, "http://localhost");
      return (url.pathname === "/_next/image" ? url.searchParams.get("url") : src)?.replace(/[?#].*$/, "");
    };
    const drawsIcon = drawsKpi.querySelector<HTMLImageElement>(".skuup-admin-kpi-icon img");
    expect(sourceOf(drawsIcon)).toBe("/assets/dashboard/icons/raffle-ticket.png");
    expect(drawsIcon?.getAttribute("width")).toBe("52");
    expect(drawsIcon?.getAttribute("height")).toBe("52");
    expect(drawsIcon?.getAttribute("loading")).toBe("eager");
    expect(drawsIcon?.getAttribute("sizes")).toBe("(max-width: 767px) 48px, 52px");
    expect(drawsIcon?.getAttribute("srcset")).toContain("w=64");
    expect(drawsKpi.querySelector("[data-brand-mark='official-s']")).toBeNull();
    expect(sourceOf(lotsKpi.querySelector("img"))).toBe("/assets/dashboard/icons/prize-cube.png");
    for (const [label, source] of [
      [/Annonces publiées/, "/assets/dashboard/icons/megaphone.png"],
      [/Signalements à traiter/, "/assets/dashboard/icons/flag.png"],
    ] as const) {
      const image = screen.getByRole("link", { name: label }).querySelector<HTMLImageElement>("img.skuup-generated-icon");
      expect(sourceOf(image)).toBe(source);
      expect(image?.getAttribute("width")).toBe("52");
      expect(image?.getAttribute("height")).toBe("52");
      expect(image?.getAttribute("sizes")).toBe("(max-width: 767px) 48px, 52px");
      expect(image?.getAttribute("srcset")).toContain("w=64");
    }
  });
  test("n’affiche pas le journal d’activité lorsque le résumé est vide", async () => {
    recupererResumeDashboardAdmin.mockResolvedValue({ counts: { users: 0, activeUsers: 0, openRaffles: 0, availableLots: 0, activeAnnouncements: 0, openFraudFlags: 0 }, recentActivity: [], raffles: [], lots: [], announcements: [], fraudFlags: [] });
    render(<PageAdministration />);
    await screen.findByRole("heading", { name: "Administration Skkup" });
    expect(screen.queryByText("Aucune activité récente à afficher.")).toBeNull();
    expect(screen.queryByRole("heading", { name: /journal d’audit/i })).toBeNull();
  });
  test("rend les listes défilables du cockpit accessibles au clavier", async () => {
    render(<PageAdministration />);
    await screen.findByRole("heading", { name: "Administration Skkup" });
    for (const label of ["Tirages à piloter", "Signalements", "Lots", "Annonces"]) {
      expect((await screen.findByRole("group", { name: label })).getAttribute("tabindex")).toBe("0");
    }
  });
  test("affiche un chargement puis une erreur récupérable", async () => {
    let reject!: (reason: Error) => void;
    recupererResumeDashboardAdmin.mockReturnValue(new Promise((_, fail) => { reject = fail; }));
    render(<PageAdministration />);
    await waitFor(() => expect(recupererResumeDashboardAdmin).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Chargement du cockpit…")).toBeTruthy();
    expect(screen.getByText("Chargement du cockpit…").closest('[role="status"]')?.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByText("Préparation des indicateurs et des opérations.")).toBeTruthy();
    reject(new Error("API indisponible"));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Impossible de charger le cockpit administrateur.",
      ),
    );
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
  });
  test("n’affiche pas de statut de fraîcheur dans le cockpit", async () => {
    render(<PageAdministration />);
    await screen.findByRole("heading", { name: "Administration Skkup" });
    expect(screen.queryByText(/À jour|En direct|Reconnexion|Mis à jour/)).toBeNull();
  });
});
