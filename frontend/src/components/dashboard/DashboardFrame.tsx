"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { SkkupIcon } from "@/components/ui/SkkupIcon";

interface DashboardFrameProps {
  admin?: boolean;
  animate?: boolean;
  navigationLabel: string;
  mainLabel?: string;
  mainLabelledBy?: string;
  mainLive?: "polite" | "off";
  brand: ReactNode;
  navigation: ReactNode;
  topbar: ReactNode;
  children: ReactNode;
}

/** Cadre visuel commun Viewer/Admin. Chaque espace conserve sa navigation et ses permissions. */
export function DashboardFrame({
  admin = false,
  animate = false,
  navigationLabel,
  mainLabel,
  mainLabelledBy,
  mainLive,
  brand,
  navigation,
  topbar,
  children,
}: DashboardFrameProps) {
  const reduceMotion = useReducedMotion();
  const [mobileNavigation, setMobileNavigation] = useState(false);
  const mobileNavigationRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 900px)");
    const update = () => setMobileNavigation(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const closeAfterNavigation = (event: MouseEvent<HTMLDivElement>) => {
    if (mobileNavigation && (event.target as HTMLElement).closest("a")) {
      if (mobileNavigationRef.current) mobileNavigationRef.current.open = false;
    }
  };

  return (
    <div className="skuup-dashboard-host">
      <div
        className={`skuup-premium-dashboard-shell skuup-dashboard-shared-frame${admin ? " skuup-premium-admin-shell skuup-admin-shell-v3" : ""}`}
      >
        <aside
          className="skuup-premium-dashboard-nav"
          aria-label={navigationLabel}
        >
          {brand}
          <details
            ref={mobileNavigationRef}
            className="skuup-dashboard-mobile-navigation"
            open={!mobileNavigation}
          >
            <summary aria-label={navigationLabel}>
              <span>{navigationLabel}</span>
              <SkkupIcon name="chevronDown" size={18} />
            </summary>
            <div className="skuup-dashboard-mobile-navigation-content" onClick={closeAfterNavigation}>
              {navigation}
            </div>
          </details>
        </aside>
        <motion.main
          className="skuup-premium-dashboard-content"
          aria-label={mainLabel}
          aria-labelledby={mainLabelledBy}
          aria-live={mainLive}
          initial={animate && !reduceMotion ? { opacity: 0, y: 12 } : false}
          animate={animate ? { opacity: 1, y: 0 } : undefined}
          transition={animate ? { duration: 0.28, ease: "easeOut" } : undefined}
        >
          {topbar}
          {children}
        </motion.main>
      </div>
    </div>
  );
}
