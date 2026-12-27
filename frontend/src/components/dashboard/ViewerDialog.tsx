"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";

export function ViewerDialog({ title, closeLabel, onClose, children, className = "", returnFocusRef }: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  returnFocusRef?: { readonly current: HTMLElement | null };
}) {
  const ref = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const trigger = returnFocusRef?.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const dialog = ref.current;
    const controls = () => [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    (controls()[0] ?? dialog)?.focus({ preventScroll: true });
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(); return; }
      if (event.key !== "Tab") return;
      const items = controls();
      if (!items.length) { event.preventDefault(); dialog?.focus(); return; }
      if (event.shiftKey && (document.activeElement === items[0] || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); items.at(-1)?.focus();
      } else if (!event.shiftKey && (document.activeElement === items.at(-1) || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); items[0]?.focus();
      }
    };
    document.addEventListener("keydown", keydown);
    return () => { document.removeEventListener("keydown", keydown); trigger?.focus({ preventScroll: true }); };
  }, [returnFocusRef]);
  if (typeof document === "undefined") return null;
  return createPortal(<div className="skuup-viewer-dialog-backdrop" onClick={(event) => { if (event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}>
    <section ref={ref} className={`skuup-viewer-dialog ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
      <button className="skuup-viewer-dialog-close" type="button" aria-label={closeLabel} onClick={onClose}>×</button>
      <h2>{title}</h2>
      {children}
    </section>
  </div>, document.body);
}
