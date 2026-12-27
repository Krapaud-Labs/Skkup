import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { PopupAuth } from "./PopupAuth";
import { PublicRouteModal } from "@/components/navigation/PublicRouteModal";

const { router } = vi.hoisted(() => ({ router: { back: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/i18n/LanguageProvider", () => ({ useLanguage: () => ({ langue: "fr" }) }));

beforeEach(() => {
  document.body.innerHTML = "";
});

function PopupHarness({ type = "success" }: { type?: "success" | "error" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Ouvrir le message</button>
      {open && <PopupAuth
        titre="Confirmation"
        message="La demande a été traitée."
        type={type}
        bouton="Fermer"
        boutonSecondaire="Retour"
        onActionSecondaire={() => setOpen(false)}
        onFermer={() => setOpen(false)}
      />}
    </>
  );
}

test("place le focus dans le dialogue, piège Tab et Escape restaure le déclencheur", async () => {
  const user = userEvent.setup();
  render(<PopupHarness />);
  const trigger = screen.getByRole("button", { name: "Ouvrir le message" });
  await user.click(trigger);

  const dialog = screen.getByRole("dialog", { name: "Confirmation" });
  const first = screen.getByRole("button", { name: "Retour" });
  const last = screen.getByRole("button", { name: "Fermer" });
  expect(document.activeElement).toBe(first);

  last.focus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(last);

  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Confirmation" })).toBeNull());
  expect(document.activeElement).toBe(trigger);
  expect(dialog.isConnected).toBe(false);
});

test("expose les erreurs comme alertdialog avec les mêmes contrôles clavier", async () => {
  const user = userEvent.setup();
  render(<PopupHarness type="error" />);
  await user.click(screen.getByRole("button", { name: "Ouvrir le message" }));

  const dialog = screen.getByRole("alertdialog", { name: "Confirmation" });
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Retour" }));
  fireEvent.keyDown(document, { key: "Escape" });

  await waitFor(() => expect(dialog.isConnected).toBe(false));
});

test("restaure la cible explicite même si le focus actif a été perdu pendant le POST", async () => {
  const user = userEvent.setup();
  function PendingHarness() {
    const [pending, setPending] = useState(false);
    const [popupOpen, setPopupOpen] = useState(false);
    const [returnTarget, setReturnTarget] = useState<HTMLButtonElement | null>(null);
    const submitTarget = useRef<HTMLButtonElement | null>(null);
    return (
      <>
        <button ref={submitTarget} type="button" disabled={pending}>Continuer</button>
        <button type="button" onClick={() => { setReturnTarget(submitTarget.current); setPending(true); setPopupOpen(true); }}>Ouvrir après envoi</button>
        {popupOpen && <PopupAuth
          titre="Demande prise en compte"
          message="Le service a reçu la demande."
          bouton="Compris"
          returnFocusTarget={returnTarget}
          onFermer={() => { setPending(false); setPopupOpen(false); }}
        />}
      </>
    );
  }

  render(<PendingHarness />);
  await user.click(screen.getByRole("button", { name: "Ouvrir après envoi" }));
  const submitTarget = screen.getByRole("button", { name: "Continuer" });
  expect(submitTarget.hasAttribute("disabled")).toBe(true);
  await user.click(screen.getByRole("button", { name: "Compris" }));

  expect(submitTarget.hasAttribute("disabled")).toBe(false);
  expect(document.activeElement).toBe(submitTarget);
});

test("une erreur au-dessus d’une modale publique piège Tab et Escape ne ferme que l’erreur", async () => {
  const user = userEvent.setup();
  const parentClose = vi.fn();
  function NestedHarness() {
    const [popupOpen, setPopupOpen] = useState(false);
    return (
      <PublicRouteModal title="Formulaire parent" onClose={parentClose}>
        <button type="button" onClick={() => setPopupOpen(true)}>Ouvrir l’erreur</button>
        {popupOpen && <PopupAuth
          titre="Action impossible"
          message="La demande a échoué."
          type="error"
          bouton="Compris"
          boutonSecondaire="Réessayer"
          onActionSecondaire={vi.fn()}
          onFermer={() => setPopupOpen(false)}
        />}
      </PublicRouteModal>
    );
  }

  render(<NestedHarness />);
  const trigger = screen.getByRole("button", { name: "Ouvrir l’erreur" });
  await user.click(trigger);
  const parent = screen.getByRole("dialog", { name: "Formulaire parent" });
  const alert = screen.getByRole("alertdialog", { name: "Action impossible" });
  const first = screen.getByRole("button", { name: "Réessayer" });
  const last = screen.getByRole("button", { name: "Compris" });
  expect(document.activeElement).toBe(first);

  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(last);
  fireEvent.keyDown(document, { key: "Escape" });

  await waitFor(() => expect(alert.isConnected).toBe(false));
  expect(parent.isConnected).toBe(true);
  expect(parentClose).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(trigger);
});
