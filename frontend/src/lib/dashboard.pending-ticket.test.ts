import { beforeEach, describe, expect, test, vi } from "vitest";

const { fetchAuthentifie } = vi.hoisted(() => ({ fetchAuthentifie: vi.fn() }));
vi.mock("./auth", () => ({ fetchAuthentifie }));

import { affecterTicketTirage } from "./dashboard";

describe("affecterTicketTirage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchAuthentifie.mockResolvedValue({ ticketId: "ticket/1", raffleId: "draw-1" });
  });

  test("affecte un ticket en attente au tirage choisi avec le contrat documenté", async () => {
    await expect(affecterTicketTirage("ticket/1", "draw-1")).resolves.toEqual({ ticketId: "ticket/1", raffleId: "draw-1" });
    expect(fetchAuthentifie).toHaveBeenCalledWith("/me/raffle-tickets/ticket%2F1/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raffleId: "draw-1" }),
    });
  });
});
