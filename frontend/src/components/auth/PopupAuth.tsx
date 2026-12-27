"use client";

import { useEffect, useRef } from "react";
import { BoutonCTA } from "@/components/ui/BoutonCTA";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function PopupAuth({
  titre,
  message,
  type = "success",
  bouton,
  onFermer,
  returnFocusTarget,
  boutonSecondaire,
  onActionSecondaire,
}: {
  titre: string;
  message: string;
  type?: "success" | "error";
  bouton: string;
  onFermer: () => void;
  returnFocusTarget?: HTMLElement | null;
  boutonSecondaire?: string;
  onActionSecondaire?: () => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onFermer);

  useEffect(() => {
    closeRef.current = onFermer;
  }, [onFermer]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const first = dialog?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? dialog)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const items = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === firstItem || !dialogRef.current.contains(activeElement))) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && (activeElement === lastItem || !dialogRef.current.contains(activeElement))) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const focusTarget = returnFocusTarget?.isConnected ? returnFocusTarget : previousFocus;
      if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
    };
  }, [returnFocusTarget]);

  return (
    <div className="skuup-public-modal-backdrop skuup-auth-popup-backdrop" role="presentation">
      <section
        ref={dialogRef}
        className={`skuup-auth-popup${type === "error" ? " is-error" : ""}`}
        role={type === "error" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="skuup-auth-popup-title"
        aria-describedby="skuup-auth-popup-message"
        tabIndex={-1}
      >
        <h2 id="skuup-auth-popup-title">{titre}</h2>
        <p id="skuup-auth-popup-message">{message}</p>
        <div className="skuup-auth-popup-actions">
          {boutonSecondaire && onActionSecondaire && (
            <BoutonCTA type="button" variante="secondaire" onClick={onActionSecondaire}>
              {boutonSecondaire}
            </BoutonCTA>
          )}
          <BoutonCTA type="button" onClick={onFermer}>{bouton}</BoutonCTA>
        </div>
      </section>
    </div>
  );
}
