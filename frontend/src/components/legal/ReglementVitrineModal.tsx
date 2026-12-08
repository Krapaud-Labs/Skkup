"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { lireContenuPublic, type ContenuPublic } from "@/lib/api";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { reglementMarkdown } from "@/content/reglement";
import { reglementMarkdownEn } from "@/content/reglement-en";
import { clauseExtension } from "@/content/reglement-extra";
import { SkkupIcon } from "@/components/ui/SkkupIcon";

function renderMarkdownInline(texte: string) {
  const morceaux = texte.split(/(\[[^\]]+\]\([^\)]+\))/g);
  return morceaux.map((morceau, index) => {
    const lien = morceau.match(/^\[([^\]]+)\]\(([^\)]+)\)$/);
    if (!lien) return <span key={index}>{morceau.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/`([^`]+)`/g, "$1")}</span>;
    const [, label, href] = lien;
    return href.startsWith("/")
      ? <Link key={index} href={href} className="underline decoration-fuchsia-300/70 underline-offset-4">{label}</Link>
      : <a key={index} href={href} target="_blank" rel="noreferrer" className="underline decoration-fuchsia-300/70 underline-offset-4">{label}</a>;
  });
}

function renumeroterArticles(sections: NonNullable<ContenuPublic["sections"]>) {
  let numero = 0;
  return sections.flatMap((section) => {
    const heading = section.heading ?? "";
    if (/^Article\s+1\b/i.test(heading)) return [];
    const article = heading.match(/^Article\s+\d+\b/i);
    if (!article) return [section];
    numero += 1;
    return [{ ...section, heading: heading.replace(article[0], `Article ${numero}`) }];
  });
}

function ManagedRules({ sections, langue }: { sections: NonNullable<ContenuPublic["sections"]>; langue: "fr" | "en" }) {
  return <>{renumeroterArticles(sections).map((section, index) => <article key={`${section.heading}-${index}`} className="mt-7 first:mt-0">
    {section.heading && <h3 className="skuup-vitrine-rules-heading mt-8 border-t border-violet-300/20 pt-5 text-lg font-extrabold text-white first:mt-0 first:border-0 first:pt-0 sm:text-xl">{section.heading}</h3>}
    {/^Article 3\b|^Article 3\./.test(section.heading ?? "") && <p className="skuup-vitrine-rules-paragraph mt-3 text-sm leading-7 text-white/75 sm:text-base">{clauseExtension[langue]}</p>}
    {(section.body ?? "").split(/\n\s*\n/).map((paragraph, paragraphIndex) => <p key={paragraphIndex} className="skuup-vitrine-rules-paragraph mt-3 whitespace-pre-wrap text-sm leading-7 text-white/75 sm:text-base">{paragraph}</p>)}
  </article>)}</>;
}

function FallbackRules({ langue }: { langue: "fr" | "en" }) {
  const markdown = langue === "en" ? reglementMarkdownEn : reglementMarkdown;
  const lines = markdown.split("\n");
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (!list.length) return;
    blocks.push(<ul key={`list-${blocks.length}`} className="skuup-vitrine-rules-list mt-4 ml-6 list-disc space-y-2 text-sm leading-7 text-white/75 marker:text-fuchsia-300 sm:text-base">{list.map((item, index) => <li key={`${index}-${item}`}>{renderMarkdownInline(item)}</li>)}</ul>);
    list = [];
  };
  lines.forEach((line, index) => {
    const text = line.trim();
    if (!text) { flushList(); return; }
    if (text.startsWith("- ")) { list.push(text.slice(2)); return; }
    flushList();
    const heading = text.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      if (heading[1].length === 1) return;
      if (heading[1].length === 2) {
        blocks.push(<h3 key={index} className="skuup-vitrine-rules-heading mt-8 border-t border-violet-300/20 pt-5 text-lg font-extrabold text-white first:mt-0 first:border-0 first:pt-0 sm:text-xl">{renderMarkdownInline(heading[2])}</h3>);
        if (/^Article 3\b|^Article 3\./.test(heading[2])) blocks.push(<p key={`eligibility-${index}`} className="skuup-vitrine-rules-paragraph mt-3 text-sm leading-7 text-white/75 sm:text-base">{clauseExtension[langue]}</p>);
      } else blocks.push(<h4 key={index} className="skuup-vitrine-rules-subheading mt-5 text-base font-bold text-violet-100 sm:text-lg">{renderMarkdownInline(heading[2])}</h4>);
      return;
    }
    blocks.push(<p key={index} className="skuup-vitrine-rules-paragraph mt-3 text-sm leading-7 text-white/75 sm:text-base">{renderMarkdownInline(text)}</p>);
  });
  flushList();
  return <>{blocks}</>;
}

/** Corps partagé du document continu, sans pager et isolé du dashboard. */
export function ReglementVitrineDocument({ className = "", scrollable = true }: { className?: string; scrollable?: boolean }) {
  const { langue } = useLanguage();
  const [managed, setManaged] = useState<ContenuPublic | null>(null);

  useEffect(() => {
    let cancelled = false;
    void lireContenuPublic("LEGAL", "reglement", langue).then((content) => {
      if (!cancelled) setManaged(content);
    }).catch(() => {
      if (!cancelled) setManaged(null);
    });
    return () => { cancelled = true; };
  }, [langue]);

  const sections = managed?.sections?.length ? managed.sections : null;
  return <div className={`skuup-vitrine-rules-content skuup-violet-scrollbar w-full text-left ${scrollable ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "min-h-full flex-1"} rounded-2xl bg-violet-950/25 px-6 py-6 sm:px-9 sm:py-8 ${className}`} tabIndex={0} aria-label={langue === "en" ? "Full game rules document" : "Document complet du règlement du jeu"}>
    {sections ? <>
      {managed?.intro && <p className="skuup-vitrine-rules-intro mb-5 text-base leading-7 text-violet-100/90">{managed.intro}</p>}
      <ManagedRules sections={sections} langue={langue} />
    </> : <FallbackRules langue={langue} />}
  </div>;
}

/** Document public de la vitrine: une lecture continue indépendante du dashboard. */
export function ReglementVitrineModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { langue } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  const title = langue === "en" ? "Game rules" : "Règlement du jeu";
  return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="vitrine-reglement-title" className="relative flex max-h-[min(90dvh,58rem)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-violet-300/50 bg-[linear-gradient(145deg,#211735,#100d20)] text-white shadow-[0_0_40px_rgba(168,85,247,.22)]">
      <header className="flex shrink-0 items-center gap-4 border-b border-violet-300/25 px-6 py-5 pr-16 sm:px-8">
        <SkkupIcon name="rules" size={38} aria-hidden="true" />
        <div><p className="skuup-kicker">{langue === "en" ? "Official document" : "Document officiel"}</p><h2 id="vitrine-reglement-title" className="text-xl font-bold sm:text-2xl">{title}</h2></div>
        <button type="button" autoFocus aria-label={langue === "en" ? "Close rules" : "Fermer le règlement"} onClick={onClose} className="absolute right-4 top-4 inline-flex size-10 items-center justify-center rounded-full border border-violet-300/50 text-white transition hover:border-fuchsia-300 hover:shadow-[0_0_16px_rgba(217,70,239,.5)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-300"><SkkupIcon name="close" size={18} /></button>
      </header>
      <ReglementVitrineDocument className="flex-1 rounded-none rounded-b-2xl" />
      <footer className="shrink-0 border-t border-violet-300/25 px-6 py-4 text-right sm:px-8"><button type="button" onClick={onClose} className="skuup-button skuup-button-outline">{langue === "en" ? "Close" : "Fermer"}</button></footer>
    </section>
  </div>;
}
