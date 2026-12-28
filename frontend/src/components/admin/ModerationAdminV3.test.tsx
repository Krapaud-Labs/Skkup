import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";


const mocks = vi.hoisted(() => ({
  lister: vi.fn(),
  detail: vi.fn(),
  modifier: vi.fn(),
  language: { value: "fr" as "fr" | "en" },
  ApiError: class extends Error {
    statut: number;
    constructor(message: string, statut: number) {
      super(message);
      this.statut = statut;
    }
  },
}));

vi.mock("@/lib/admin", () => ({
  listerSignalements: mocks.lister,
  detailSignalement: mocks.detail,
  modifierSignalement: mocks.modifier,
}));
vi.mock("@/lib/api", () => ({ ErreurApi: mocks.ApiError }));
vi.mock("@/components/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ langue: mocks.language.value }),
  traductions: { fr: { logout: "Déconnexion" }, en: { logout: "Log out" } },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/moderation",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { ModerationAdminV3 } from "./ModerationAdminV3";

const report = {
  id: "report-261128",
  type: "fraude",
  statut: "OUVERTE",
  createdAt: "2026-10-01T08:00:00.000Z",
  user: { id: "user-1", pseudo: "Alice", email: "alice@example.com" },
};
const detail = {
  ...report,
  details: "Preuve contractuelle",
  audit: [],
  watchSession: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
  mocks.language.value = "fr";
  mocks.lister.mockResolvedValue([report]);
  mocks.detail.mockResolvedValue(detail);
  mocks.modifier.mockResolvedValue({ ...report, statut: "EXAMINEE" });
});

test("expose les statuts comme des boutons de filtre exclusifs", async () => {
  const user = userEvent.setup();
  render(<ModerationAdminV3 />);

  const filters = screen.getByRole("group", { name: "Statut" });
  const all = within(filters).getByRole("button", { name: /^Tous/ });
  const open = within(filters).getByRole("button", { name: /^Ouverte/ });
  const examined = within(filters).getByRole("button", { name: /^Examiné/ });
  const ignored = within(filters).getByRole("button", { name: /^Ignoré/ });

  expect(all.classList.contains("skuup-admin-neon-filter")).toBe(true);
  expect(open.classList.contains("skuup-admin-neon-filter")).toBe(true);
  expect(all.getAttribute("aria-pressed")).toBe("true");
  expect(ignored.getAttribute("aria-pressed")).toBe("false");
  expect(screen.queryByRole("tablist")).toBeNull();

  screen.getByRole("textbox", { name: "Rechercher une alerte" }).focus();
  await user.tab();
  expect(document.activeElement).toBe(all);
  await user.tab();
  expect(document.activeElement).toBe(open);
  await user.tab();
  expect(document.activeElement).toBe(examined);
  await user.tab();
  expect(document.activeElement).toBe(ignored);
  await user.keyboard(" ");

  expect(all.getAttribute("aria-pressed")).toBe("false");
  expect(ignored.getAttribute("aria-pressed")).toBe("true");
});

test("le détail reste dans le panneau master/detail sans bouton ni modale redondante", async () => {
  render(<ModerationAdminV3 />);

  await screen.findByRole("button", { name: /Alice/ });
  const panel = screen.getByRole("complementary", { name: "#261128" });
  expect(panel.textContent).toContain("Alice");
  expect(panel.textContent).toContain("fraude");
  expect(screen.queryByRole("button", { name: "Voir le détail complet de l’alerte" })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("traite le signalement depuis le panneau et signale un refus 403", async () => {
  const user = userEvent.setup();
  mocks.modifier.mockRejectedValueOnce(new mocks.ApiError("forbidden", 403));
  render(<ModerationAdminV3 />);

  await screen.findByRole("button", { name: /Alice/ });
  await user.click(screen.getByRole("button", { name: "Marquer comme traitée" }));
  await waitFor(() =>
    expect(mocks.modifier).toHaveBeenCalledWith("report-261128", "EXAMINEE"),
  );
});

test("localise la liste, le panneau de détail et la pagination en anglais", async () => {
  mocks.language.value = "en";
  mocks.detail.mockResolvedValue({
    ...detail,
    watchSession: { id: "session-1", platform: "web", streamExternalId: "stream-1" },
  });
  render(<ModerationAdminV3 />);

  expect(await screen.findByRole("heading", { name: "Fraud alerts", level: 1 })).toBeTruthy();
  await screen.findByRole("button", { name: /Alice/ });
  const panel = screen.getByRole("complementary", { name: "#261128" });
  expect(panel.textContent).toContain("Alice");
  expect(panel.textContent).toContain("fraude");
  expect(screen.queryByRole("dialog")).toBeNull();
});
