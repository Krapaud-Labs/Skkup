"use client";

import { traductions, useLanguage } from "./LanguageProvider";
import { SkkupIcon, type SkkupIconName } from "@/components/ui/SkkupIcon";

type ClePage = "raffles" | "dashboardRaffles" | "rules" | "streams";

const pageIcons: Record<ClePage, SkkupIconName> = {
  raffles: "draws",
  dashboardRaffles: "draws",
  rules: "rules",
  streams: "streams",
};

export function LocalizedPageIntro({ page, dashboardTitleOnly = false, hideDescription = false }: { page: ClePage; dashboardTitleOnly?: boolean; hideDescription?: boolean }) {
  const { langue } = useLanguage();
  const t = traductions[langue].pages[page];
  return (
    <>
      {!dashboardTitleOnly && <p className="skuup-kicker">{t.kicker}</p>}
      <div className="mt-2 flex items-center gap-3">
        {!dashboardTitleOnly && <SkkupIcon name={pageIcons[page]} size={40} />}
        <h1 className="text-4xl font-extrabold text-foreground">{dashboardTitleOnly && page === "rules" ? (langue === "en" ? "Rules" : "Règlement") : t.title}</h1>
      </div>
      {!hideDescription && <p className="mt-3 max-w-2xl text-foreground-muted">{t.description}</p>}
    </>
  );
}
