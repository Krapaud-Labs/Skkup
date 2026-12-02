"use client";

import { useState } from "react";
import { CodeAppariement } from "@/components/extension/CodeAppariement";
import { SkkupIcon } from "@/components/ui/SkkupIcon";
import Image from "next/image";
import { useLanguage } from "./LanguageProvider";
import { CHROME_WEB_STORE_URL } from "@/lib/extension";

const copy = {
  fr: {
    steps: [["Installer", "Installer l’extension Skkup Viewer."], ["Générer un code", "Générer un code dans l’extension."], ["Associer", "Associer ton navigateur à ton compte."]], association: "Association du navigateur", associationDescription: "Associe ton navigateur à ton compte Skkup Viewer pour utiliser l’extension.", supported: "Plateformes de streaming compatibles", install: "Installation de l’extension", installDescription: "Ajoute l’extension Skkup Viewer à ton navigateur pour profiter de toutes les fonctionnalités.", installAria: "Installer l’extension Skkup depuis le Chrome Web Store", pairing: "Générer un code", connection: "Étapes de connexion", connectionDescription: "Suis ces étapes simples pour finaliser la connexion.", browser: "Chrome pour ordinateur",
  },
  en: {
    steps: [["Install", "Install the Skkup Viewer extension."], ["Generate a code", "Generate a code in the extension."], ["Pair", "Pair your browser with your account."]], association: "Pair your browser", associationDescription: "Pair your browser with your Skkup Viewer account to use the extension.", supported: "Supported platforms", install: "Install the extension", installDescription: "Add Skkup Viewer to your browser to enjoy all its features.", installAria: "Install the Skkup extension from the Chrome Web Store", pairing: "Generate a code", connection: "Connection steps", connectionDescription: "Follow these simple steps to finish pairing.", browser: "Desktop Chrome",
  },
} as const;

export function LocalizedDashboardExtensionPage() {
  const { langue } = useLanguage();
  const t = copy[langue];
  const [freshness, setFreshness] = useState<boolean | null>(null);
  const [devicesOpen, setDevicesOpen] = useState(false);

  return <div className="skuup-dashboard-page skuup-secondary-dashboard-page skuup-extension-page">
    {freshness !== null && <p className={`skuup-extension-freshness${freshness ? " is-fresh" : " is-stale"}`} role="status" aria-live="polite"><span aria-hidden="true" />{freshness ? (langue === "en" ? "Up to date" : "À jour") : (langue === "en" ? "Connection interrupted" : "Vérification interrompue")}</p>}
    <div className="skuup-extension-reference-grid">
      <section tabIndex={0} className="skuup-extension-reference-card skuup-extension-platform-card"><div className="skuup-extension-card-heading"><h2>{t.association}</h2><button type="button" className="skuup-extension-devices-toggle" aria-label={langue === "en" ? "Manage paired browsers" : "Gérer les navigateurs associés"} aria-expanded={devicesOpen} onClick={() => setDevicesOpen(true)}><SkkupIcon name="extension" size={20} aria-hidden="true" /></button></div><p>{t.associationDescription}</p><div className="skuup-extension-browser-art" aria-hidden="true"><Image src="/assets/dashboard/illustrations/extension-laptop-premium.png?v=42e36c83" alt="" width={1254} height={1254} sizes="(max-width: 900px) 80vw, 38vw" loading="eager" /></div><div className="skuup-platform-supported"><SkkupIcon name="check" size={20} /><div className="skuup-platform-details"><p>{t.supported}</p><div className="skuup-platform-grid"><article><Image src="/assets/platforms/twitch.png" alt="" width={24} height={24} /><strong>Twitch</strong></article><article><Image src="/assets/platforms/youtube.png" alt="" width={24} height={24} /><strong>YouTube</strong></article><article><Image src="/assets/platforms/kick.png" alt="" width={24} height={24} /><strong>Kick</strong></article></div><small>{t.browser}</small></div></div></section>
      <section tabIndex={0} className="skuup-extension-reference-card skuup-extension-install-card"><h2>{t.install}</h2><p>{t.installDescription}</p><div className="skuup-extension-install-art" aria-hidden="true"><Image src="/assets/dashboard/illustrations/extension-install-tile.png?v=70cac049" alt="" width={1254} height={1254} sizes="(max-width: 900px) 35vw, 16vw" loading="eager" /></div><a className="skuup-button skuup-button-primary skuup-extension-install-button" data-testid="extension-install-link" href={CHROME_WEB_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label={t.installAria}><SkkupIcon name="arrowUpRight" size={24} />{t.install}</a></section>
      <section tabIndex={0} className="skuup-extension-reference-card skuup-extension-code-card"><h2>{t.pairing}</h2><CodeAppariement onFreshnessChange={setFreshness} devicesOpen={devicesOpen} onDevicesOpenChange={setDevicesOpen} /></section>
      <section tabIndex={0} className="skuup-extension-reference-card skuup-extension-steps-card"><h2>{t.connection}</h2><p>{t.connectionDescription}</p><div className="skuup-extension-step-row" data-testid="extension-step-row">{t.steps.map(([title, description], index) => <div key={title} data-testid={`extension-step-${index + 1}`}><b>{index + 1}</b><strong>{title}</strong><span>{description}</span></div>)}</div></section>
    </div>
  </div>;
}
