"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function PublicRouteModal({ title, children, size = "default", onClose }: { title: string; children: ReactNode; size?: "default" | "compact"; onClose?: () => void }) {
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
    const first = dialogRef.current?.querySelector<HTMLElement>("input:not([disabled]), textarea:not([disabled]), select:not([disabled])")
      ?? dialogRef.current?.querySelector<HTMLElement>("button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])");
    (first ?? closeRef.current)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); closeModal(); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) { event.preventDefault(); closeRef.current?.focus(); return; }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === firstItem || !dialogRef.current.contains(document.activeElement))) { event.preventDefault(); lastItem.focus(); }
      else if (!event.shiftKey && (document.activeElement === lastItem || !dialogRef.current.contains(document.activeElement))) { event.preventDefault(); firstItem.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [closeModal, router]);

  const closeLabel = langue === "en" ? "Close" : "Fermer";
  return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
    <section ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`relative flex max-h-[min(94dvh,60rem)] w-full ${size === "compact" ? "h-fit max-w-2xl" : "max-w-4xl"} flex-col overflow-y-auto overscroll-contain rounded-3xl border border-violet-300/50 bg-[linear-gradient(145deg,#211735,#100d20)] text-white shadow-[0_0_40px_rgba(168,85,247,.22)]`}>
      <button ref={closeRef} type="button" onClick={closeModal} aria-label={closeLabel} className="absolute right-3 top-3 z-10 inline-flex size-10 items-center justify-center rounded-full border border-violet-300/50 bg-slate-950/70 text-white hover:border-fuchsia-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-300">×</button>
      {children}
    </section>
  </div>;
}
