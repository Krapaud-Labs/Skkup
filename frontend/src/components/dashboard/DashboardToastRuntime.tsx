"use client";

import { useLanguage } from "@/components/i18n/LanguageProvider";
import { DashboardToastHost } from "./DashboardToastHost";

/** Host unique, monté au layout racine pour survivre aux changements de route. */
export function DashboardToastRuntime() {
  const { langue } = useLanguage();
  return <DashboardToastHost langue={langue} />;
}
