"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { lockDocumentScrollPosition } from "@/components/navigation/lockDocumentScroll";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function PublicRouteModal({ title, children, size = "default", onClose, className = "", lockBackgroundPosition = false }: { title: string; children: ReactNode; size?: "default" | "compact"; onClose?: () => void; className?: string; lockBackgroundPosition?: boolean }) {
  const router = useRouter();
  const { langue } = useLanguage();
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeModal = useCallback(() => {
    if (onClose) { onClose(); return; }
    router.back();
  }, [onClose, router]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    const unlockDocumentScroll = lockBackgroundPosition ? lockDocumentScrollPosition() : null;
    const first = dialogRef.current?.querySelector<HTMLElement>("input:not([disabled]), textarea:not([disabled]), select:not([disabled])")
      ?? dialogRef.current?.querySelector<HTMLElement>("button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])");
    (first ?? closeRef.current)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      const activeElement = document.activeElement;
      const activeDialog = activeElement instanceof HTMLElement
        ? activeElement.closest<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')
        : null;
      if (activeDialog && activeDialog !== dialogRef.current) return;
      if (event.key === "Escape") { event.preventDefault(); closeModal(); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) { event.preventDefault(); closeRef.current?.focus(); return; }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && (activeElement === firstItem || activeElement === closeRef.current || !dialogRef.current.contains(activeElement))) { event.preventDefault(); lastItem.focus(); }
      else if (!event.shiftKey && (activeElement === lastItem || !dialogRef.current.contains(activeElement))) { event.preventDefault(); firstItem.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unlockDocumentScroll?.();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [closeModal, lockBackgroundPosition, router]);

  const closeLabel = langue === "en" ? "Close" : "Fermer";
  return <div className="skuup-public-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
    <section ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`skuup-public-modal${size === "compact" ? " skuup-public-route-modal--compact" : ""}${className ? ` ${className}` : ""}`}>
      <button ref={closeRef} type="button" onClick={closeModal} aria-label={closeLabel} className="skuup-public-modal-close">×</button>
      {children}
    </section>
  </div>;
}
