import { act, cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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
  expect(screen.getByRole("status").getAttribute("data-placement")).toBe("responsive");

  act(() => vi.advanceTimersByTime(5000));

  const alert = screen.getByRole("alert");
  expect(alert.textContent).toContain("Réessaie.");
  expect(alert.getAttribute("aria-live")).toBe("assertive");

  act(() => vi.advanceTimersByTime(5000));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
});

test("réserve le toast dans le flux mobile pour ne masquer aucun bloc", () => {
  const css = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
  const mobileRules = css.match(/@media \(max-width: 900px\)\s*\{([^]*?)\n\}/)?.[1] ?? "";
  expect(mobileRules).toMatch(/\.skuup-viewer-notification-toast\s*\{[^}]*position:\s*static/);
  expect(mobileRules).toMatch(/\.skuup-viewer-notification-toast\s*\{[^}]*inset:\s*auto/);
  expect(mobileRules).toMatch(/\.skuup-viewer-notification-toast\s*\{[^}]*transform:\s*none/);
  expect(mobileRules).not.toMatch(/inset-block-end:\s*\.75rem/);
  expect(mobileRules).toMatch(/body:has\(\.skuup-viewer-notification-toast\) \.skuup-dashboard-host\s*\{[^}]*block-size:\s*calc\(100dvh - var\(--dashboard-toast-flow-reservation\)\)/);
  expect(mobileRules).toMatch(/body:has\(\.skuup-viewer-notification-toast\) \.skuup-dashboard-host > \.skuup-premium-dashboard-shell\.skuup-dashboard-shared-frame\s*\{[^}]*height:\s*calc\(100dvh - var\(--dashboard-toast-flow-reservation\)\)/);
  expect(mobileRules).toMatch(/body:has\(\.skuup-viewer-notification-toast\) \.skuup-dashboard-host \.skuup-premium-dashboard-content\s*\{[^}]*overflow-y:\s*auto/);
  expect(mobileRules).toMatch(/body:has\(\.skuup-viewer-notification-toast\) \.skuup-dashboard-host\s*\{[^}]*min-block-size:\s*0;[^}]*overflow:\s*hidden;/);
  expect(mobileRules).toMatch(/body:has\(\.skuup-viewer-notification-toast\) \.skuup-dashboard-host:has\(\.skuup-premium-dashboard-shell:not\(\.skuup-premium-admin-shell\)\)\s*\{[^}]*min-block-size:\s*0 !important;[^}]*overflow:\s*hidden !important;/);
});
