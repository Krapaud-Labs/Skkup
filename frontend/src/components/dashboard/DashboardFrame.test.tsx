import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { DashboardFrame } from "./DashboardFrame";

test("le menu de navigation mobile s’ouvre au clavier et se ferme après sélection", async () => {
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <DashboardFrame
      navigationLabel="Navigation"
      brand={<span>Skkup</span>}
      navigation={<nav><a href="/dashboard/users" onClick={(event) => event.preventDefault()}>Utilisateurs</a></nav>}
      topbar={<div>Topbar</div>}
    >
      <p>Page</p>
    </DashboardFrame>,
  );

  const disclosure = screen.getByText("Navigation").closest("details") as HTMLDetailsElement;
  const summary = screen.getByText("Navigation").closest("summary") as HTMLElement;
  await waitFor(() => expect(disclosure.open).toBe(false));
  summary.focus();
  fireEvent.click(summary);
  expect(disclosure.open).toBe(true);
  fireEvent.click(screen.getByRole("link", { name: "Utilisateurs" }));
  expect(disclosure.open).toBe(false);
  vi.unstubAllGlobals();
});
