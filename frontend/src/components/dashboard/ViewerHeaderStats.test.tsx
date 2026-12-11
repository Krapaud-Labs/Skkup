import { render, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Profil } from "@/lib/dashboard";

const { langue, recupererTicketsTirage } = vi.hoisted(() => ({
  langue: { value: "fr" as "fr" | "en" },
  recupererTicketsTirage: vi.fn(),
}));

vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: langue.value }) }));
vi.mock("@/lib/dashboard", () => ({ recupererTicketsTirage }));

import { ViewerHeaderStatsProvider } from "./ViewerHeaderStats";

beforeEach(() => {
  vi.clearAllMocks();
  langue.value = "fr";
  recupererTicketsTirage.mockResolvedValue({ total: 3 });
});

test("ne recharge pas le compteur de tickets au changement de langue", async () => {
  const profil = { id: "viewer-1", soldePoints: 100, streakActuel: 2 } as Profil;
  const rendu = render(<ViewerHeaderStatsProvider profil={profil}><span>Stats</span></ViewerHeaderStatsProvider>);
  await waitFor(() => expect(recupererTicketsTirage).toHaveBeenCalledOnce());

  langue.value = "en";
  rendu.rerender(<ViewerHeaderStatsProvider profil={profil}><span>Stats</span></ViewerHeaderStatsProvider>);

  expect(recupererTicketsTirage).toHaveBeenCalledOnce();
});
