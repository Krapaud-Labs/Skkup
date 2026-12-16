import { useEffect, useRef, type RefObject } from "react";

const SELECTABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function useAdminDialog<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
): RefObject<T | null> {
  const dialogRef = useRef<T | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const dialog = dialogRef.current;
    const getControls = () =>
      [...(dialog?.querySelectorAll<HTMLElement>(SELECTABLE) ?? [])].filter(
        (control) => control.getAttribute("aria-hidden") !== "true",
      );
    const controls = getControls();
    (controls[0] ?? dialog)?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const activeDialog = activeElement instanceof HTMLElement
        ? activeElement.closest<HTMLElement>('[role="dialog"][aria-modal="true"]')
        : null;
      // Some confirmations are intentionally layered over a larger dialog.
      // Only the dialog that currently owns focus may consume Escape or Tab.
      if (activeDialog && activeDialog !== dialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const currentControls = getControls();
      if (!currentControls.length) {
        event.preventDefault();
        dialog?.focus({ preventScroll: true });
        return;
      }
      const first = currentControls[0];
      const last = currentControls[currentControls.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog?.contains(active))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (active === last || !dialog?.contains(active))) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  return dialogRef;
}
