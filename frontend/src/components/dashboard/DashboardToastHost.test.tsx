import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ecouterNotificationsDashboard, publierNotificationDashboard } from "@/lib/dashboard-notifications";
import { DashboardToastHost } from "./DashboardToastHost";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

beforeEach(() => {
  const unsubscribe = ecouterNotificationsDashboard(() => undefined);
  unsubscribe();
});

test("affiche chaque succès et erreur en popup accessible, dans l’ordre", () => {
  vi.useFakeTimers();
  render(<DashboardToastHost langue="fr" />);

  act(() => {
    publierNotificationDashboard("Succès", "Action terminée.");
    publierNotificationDashboard("Erreur", "Réessaie.", "error");
  });

  expect(screen.getByRole("status").textContent).toContain("Action terminée.");
  expect(screen.queryByRole("alert")).toBeNull();

  act(() => vi.advanceTimersByTime(5000));

  const alert = screen.getByRole("alert");
  expect(alert.textContent).toContain("Réessaie.");
  expect(alert.getAttribute("aria-live")).toBe("assertive");
});
