import { fireEvent, within } from "@testing-library/react";
import { expect } from "vitest";

export function exerciseDialogKeyboard(
  dialog: HTMLElement,
  trigger: HTMLElement,
  closeButton: HTMLElement,
) {
  expect(document.activeElement).toBe(closeButton);
  const focusable = within(dialog).getAllByRole("button").filter(
    (button) => !(button as HTMLButtonElement).disabled,
  );
  const last = focusable[focusable.length - 1];
  expect(last).toBeTruthy();

  fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(last);
  fireEvent.keyDown(last, { key: "Tab" });
  expect(document.activeElement).toBe(closeButton);
  fireEvent.keyDown(closeButton, { key: "Escape" });
  expect(dialog.isConnected).toBe(false);
  expect(document.activeElement).toBe(trigger);
}
