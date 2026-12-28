import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/moderation/page.css"),
  "utf8",
);
const sharedCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);
const desktopCss = css.slice(css.indexOf("@media (min-width: 1600px)"));

test("place les KPI après une marge desktop réduite et étend le panneau de travail", () => {
  expect(desktopCss).toContain(".skuup-premium-dashboard-content > .skuup-moderation-admin-v3 {");
  expect(desktopCss).toContain("flex: 1 1 0");
  expect(desktopCss).toContain("grid-template-rows: 7rem minmax(0, 1fr)");
  expect(desktopCss).not.toContain("grid-template-rows: auto auto minmax(0, 1fr)");
  expect(desktopCss).toContain("padding-block-start: 1.75rem");
  expect(desktopCss).not.toContain("padding-block-start: 6.5rem");
  expect(desktopCss).toContain(".skuup-moderation-workspace-master-detail {\n    align-self: stretch;\n    height: 100%;\n    block-size: 100%;");
  expect(desktopCss).toContain(".skuup-moderation-list,\n  .skuup-premium-admin-shell .skuup-moderation-preview {\n    align-self: stretch;");

  const capturedRootTop = 86.4;
  const desktopKpiInset = 1.75 * 16;
  const resultingKpiTop = capturedRootTop + desktopKpiInset;
  expect(resultingKpiTop).toBeCloseTo(114.4, 1);
  expect(191.4 - resultingKpiTop).toBeCloseTo(77, 0);
});

test("étire les panneaux Modération dans la hauteur disponible entre 901 et 1599 px", () => {
  const mediumDesktopCss = css.slice(
    css.indexOf("@media (min-width: 901px) and (max-width: 1599px)"),
    css.indexOf("@media (min-width: 1600px)"),
  );

  expect(mediumDesktopCss).toContain("align-self: stretch;");
  expect(mediumDesktopCss).toContain("height: 100%;");
  expect(mediumDesktopCss).toContain("block-size: 100%;");
  expect(mediumDesktopCss).toContain("min-block-size: 0;");
  expect(mediumDesktopCss).toContain(".skuup-moderation-list,");
  expect(mediumDesktopCss).toContain(".skuup-moderation-preview {");
  expect(mediumDesktopCss).toContain(".skuup-premium-dashboard-content > .skuup-moderation-admin-v3 {");
  expect(mediumDesktopCss).toContain("grid-template-rows: auto minmax(0, 1fr);");
  expect(mediumDesktopCss).not.toContain("grid-template-rows: auto auto minmax(0, 1fr);");
  expect(mediumDesktopCss).toContain("row-gap: var(--dashboard-content-gap);");
  expect(css).toContain(".skuup-moderation-records {\n    flex: 1 1 0;\n    min-block-size: 0;\n    overflow: auto;");
  expect(css).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
});

test("aère les filtres de modération au viewport 1280 sans changer le layout 1440", () => {
  expect(css).toContain("@media (min-width: 901px) and (max-width: 1360px)");
  expect(css).toContain("grid-template-columns: minmax(3rem, .35fr) minmax(13rem, 2.3fr) minmax(4.5rem, .7fr) minmax(4rem, .65fr) minmax(4.5rem, .75fr);");
  expect(css).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-record-columns {\n    grid-template-columns:");
  expect(css).toContain("font-size: .68rem;\n    white-space: nowrap;");
  expect(css).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-record-columns > :nth-child(4) {\n    box-sizing: border-box;\n    border-inline-start: 1px solid var(--dashboard-line);\n    padding-inline-start: .55rem;");
  expect(css).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-record > span.skuup-moderation-record-subject {\n    display: flex;");
  expect(css).toContain("gap: .4rem;\n    white-space: nowrap;");
  expect(css).toContain(".skuup-moderation-admin-v3 .skuup-moderation-filters {\n    grid-template-columns: minmax(0, 1fr);");
  expect(css).toContain(".skuup-moderation-admin-v3 .skuup-moderation-status-tabs {\n    grid-template-columns: repeat(4, minmax(0, 1fr));\n    gap: .45rem;");
  expect(css).toContain("padding-inline: .5rem;\n    white-space: nowrap;");
});

test("conserve le scroll interne de la liste et du panneau détail", () => {
  expect(css).toContain("overflow: auto");
  expect(css).toContain("min-block-size: 0");
});

test("renforce la lisibilité des lignes et filtres sur desktop intermédiaire", () => {
  const desktopTypography = css.slice(css.lastIndexOf("@media (min-width: 901px) and (max-width: 1599px)"));

  expect(desktopTypography).toContain(".skuup-moderation-admin-v3 .skuup-moderation-filters label {\n    font-size: .82rem;");
  expect(desktopTypography).toContain(".skuup-moderation-admin-v3 .skuup-moderation-record {\n    font-size: .9rem;");
  expect(desktopTypography).toContain(".skuup-moderation-admin-v3 .skuup-moderation-record time {\n    font-size: .76rem;");
});

test("réserve la largeur nécessaire au code de détection complet à 1440 px", () => {
  expect(css).toContain("grid-template-columns: minmax(4rem, .5fr) minmax(13.25rem, 2.2fr) minmax(4.5rem, .8fr) minmax(5rem, .95fr) minmax(5.5rem, .8fr);");
  expect(css).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-record > span.skuup-moderation-record-subject {\n    display: flex;");
  expect(css).toContain("gap: .4rem;\n    white-space: nowrap;");
});

test("centre l’état vide dans la zone de résultats sans modifier le détail vide", () => {
  expect(css).toContain(".skuup-moderation-records:has(> .skuup-admin-inline-empty)");
  expect(css).toContain("align-content: center;");
  expect(css).toContain("justify-items: center;");
  expect(css).toContain("text-align: center;");
});

test("consomme les paramètres partagés du dashboard pour KPI, panneaux, texte et scrollbars", () => {
  for (const token of [
    "--dashboard-kpi-min-height",
    "--dashboard-kpi-padding",
    "--dashboard-kpi-icon-size-wide",
    "--dashboard-kpi-label-size-prominent",
    "--dashboard-kpi-value-size-prominent",
    "--dashboard-content-gap",
    "--dashboard-panel-content-inset",
    "--dashboard-type-section-title",
    "--dashboard-type-body",
    "--dashboard-scrollbar-thumb",
    "--dashboard-scrollbar-track",
    "--dashboard-scrollbar-size",
  ]) {
    expect(css).toContain(`var(${token})`);
  }
});

test("empile le libellé et la valeur des KPI sous l’icône, comme le format Annonces", () => {
  expect(sharedCss).toContain(".skuup-premium-dashboard-content .skuup-moderation-kpis article > span:not(.skuup-admin-kpi-icon) {\n  grid-column: 2;\n  grid-row: 1;");
  expect(sharedCss).toContain(".skuup-premium-dashboard-content .skuup-moderation-kpis article > strong {\n  grid-column: 2;\n  grid-row: 2;");
  expect(sharedCss).toContain("grid-template-columns: var(--dashboard-kpi-icon-size-wide) minmax(0, 1fr);");
  expect(sharedCss).toContain("grid-template-rows: auto auto");
  expect(css).not.toContain(".skuup-premium-dashboard-content .skuup-moderation-kpis article > strong");
});

test("aligne l’icône de détection et son libellé sur une ligne à partir de 1600 px", () => {
  expect(desktopCss).toContain(".skuup-moderation-admin-v3 .skuup-moderation-record > span.skuup-moderation-record-subject {");
  expect(desktopCss).toContain("display: flex;\n    align-items: center;\n    gap: .55rem;");
  expect(desktopCss).toContain(".skuup-moderation-admin-v3 .skuup-moderation-record > span.skuup-moderation-record-subject svg {");
  expect(desktopCss).toContain("flex: 0 0 1.25rem;");
});

test("empile les panneaux de modération sous 900 px sans positionnement superposé", () => {
  expect(css).toContain(".skuup-premium-dashboard-content:has(.skuup-moderation-admin-v3) {\n    display: flex;\n    min-block-size: 0;\n    overflow: hidden;");
  expect(css).toContain(".skuup-premium-dashboard-content > .skuup-moderation-admin-v3 {\n    display: grid;\n    flex: 1 1 0;\n    min-block-size: 0;\n    overflow: hidden;\n    grid-template-rows: auto minmax(0, 1fr);");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr);\n    grid-template-rows: minmax(10rem, 1fr) minmax(10rem, 1fr);");
  expect(css).toContain("grid-auto-flow: row;");
  expect(css).toContain("grid-template-areas: \"list\" \"preview\";");
  expect(css).toContain("position: static;");
  expect(css).not.toContain("min-block-size: 46rem;");
  expect(css).toContain(".skuup-moderation-status-tabs {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));");
  expect(css).toContain(".skuup-moderation-record-columns {\n    display: grid;\n    grid-template-columns: minmax(4rem, .7fr) minmax(0, 1.3fr);");
  expect(css).toContain("white-space: normal;\n    line-height: 1.2;");
  expect(css).toContain(".skuup-moderation-list {\n    display: flex;\n    min-block-size: 0;\n    flex-direction: column;\n    overflow: hidden;");
  expect(css).toContain(".skuup-moderation-records {\n    display: grid;\n    block-size: 0;\n    flex: 1 1 0;\n    min-block-size: 0;\n    max-block-size: none;\n    overflow: auto;");
  expect(css).toContain(".skuup-moderation-preview {\n    display: flex;\n    flex-direction: column;\n    min-block-size: 0;\n    block-size: 100%;\n    overflow: auto;");
  expect(css).toContain("grid-template-columns: minmax(4rem, .7fr) minmax(0, 1.3fr);");
  expect(css).toContain(".skuup-moderation-record > :nth-child(n + 3) { display: none; }");
  expect(css).toContain(".skuup-moderation-record-columns { display: none; }");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr);\n    grid-template-rows: auto auto;");
  expect(css).toContain(".skuup-moderation-record > span {\n    min-inline-size: 0;\n    overflow: visible;");
});

test("garde la prévisualisation modération défilable à 390 px de large", () => {
  expect(css).toMatch(/\.skuup-premium-admin-shell \.skuup-moderation-preview\s*\{[^}]*overflow: auto;[^}]*overscroll-behavior: contain;/);
  expect(css).not.toContain(".skuup-premium-admin-shell .skuup-moderation-preview {\n    display: flex;\n    flex-direction: column;\n    gap: var(--dashboard-content-gap);\n    overflow: hidden;");
});

test("affiche l’icône du titre avec son libellé et conserve le statut au format tablette", () => {
  expect(css).toContain(".skuup-premium-admin-shell .skuup-moderation-list-title > :is(img, svg) {\n    flex: 0 0 auto;");
  expect(css).toContain("grid-template-columns: minmax(2.5rem, .4fr) minmax(0, 1.3fr) minmax(0, .9fr) minmax(4.5rem, .65fr);");
  expect(css).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-record > :nth-child(3),");
  expect(css).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-record > :nth-child(5) {");
  expect(css).toContain(".skuup-moderation-record .skuup-status-badge {\n    max-inline-size: 100%;");
  expect(css).not.toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-record-columns > :nth-child(n + 4)");
});

test("structure les détails du signalement en colonnes lisibles sur tablette", () => {
  expect(css).toContain("@media (min-width: 561px) and (max-width: 900px)");
  expect(css).toContain("grid-template-columns: minmax(7rem, .45fr) minmax(0, 1fr);");
  expect(css).toContain("font-weight: 650;");
  expect(css).toContain("overflow-wrap: anywhere;\n    line-height: 1.4;");
});

test("garde un retrait intérieur et affiche les valeurs complètes sur mobile et tablette", () => {
  const responsiveCss = css.slice(0, css.indexOf("@media (min-width: 901px)"));
  expect(responsiveCss).toContain("padding: var(--dashboard-panel-content-inset);");
  expect(responsiveCss).toContain(".skuup-moderation-preview-facts dd,");
  expect(responsiveCss).toContain("overflow-wrap: anywhere;");
  expect(responsiveCss).toContain("word-break: break-word;");
  expect(responsiveCss).toContain("white-space: normal;");
});

test("maintient une hauteur utile à la liste de modération sur les petits écrans", () => {
  expect(css).toContain("grid-template-rows: minmax(16rem, 1.3fr) minmax(12.5rem, 1fr);");
  expect(css).toContain("grid-template-rows: minmax(12rem, 1.6fr) minmax(9rem, 1fr);");
  expect(css).toContain(".skuup-moderation-list {\n    display: grid;\n    grid-template-rows: auto auto 0 minmax(0, 1fr);");
  expect(css).not.toContain(".skuup-moderation-workspace-master-detail {\n    grid-template-rows: minmax(14rem, 1.6fr) minmax(8rem, 1fr);\n    block-size: auto;");
  expect(css).toContain("overscroll-behavior: contain;");
  expect(css).toContain(".skuup-moderation-preview {\n    display: flex;\n    flex-direction: column;\n    min-block-size: 0;\n    block-size: 100%;\n    overflow: auto;");
  expect(css).toContain(".skuup-moderation-records {\n    display: grid;\n    block-size: 0;\n    flex: 1 1 0;");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr);\n    align-items: start;\n    gap: .2rem;");
  expect(css).toContain("overflow-wrap: anywhere;\n    word-break: break-word;\n    white-space: normal;");
  expect(css).toContain(".skuup-moderation-preview .skuup-status-badge {\n    justify-self: start;\n    white-space: nowrap;\n    word-break: normal;");
  expect(css).toContain(".skuup-moderation-admin-v3 .skuup-moderation-status-tabs {\n    display: flex;\n    flex-wrap: nowrap;\n    overflow-x: auto;");
  expect(css).toContain(".skuup-moderation-admin-v3 .skuup-moderation-status-tabs button {\n    flex: 1 1 0;\n    min-inline-size: 0;\n    min-height: 2rem;\n    padding-inline: .1rem;\n    font-size: clamp(.58rem, 2.5vw, .72rem);\n    white-space: nowrap;");
});

test("borne le document à la hauteur du viewport mobile et garde le scroll dans les panneaux internes", () => {
  const mobileCss = css.slice(css.indexOf("@media (max-width: 480px)"));

  expect(mobileCss).toContain("> .skuup-premium-dashboard-content:has(.skuup-moderation-admin-v3) {");
  expect(mobileCss).toContain("block-size: 100%;");
  expect(mobileCss).toContain("height: 100% !important;");
  expect(mobileCss).toContain("overflow: hidden !important;");
  expect(mobileCss).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-records {");
  expect(mobileCss).toContain("overflow: auto;");
  expect(mobileCss).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-list {\n    display: grid;\n    grid-template-rows: auto auto 0 minmax(0, 1fr);");
  expect(mobileCss).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-records {\n    grid-row: 4;\n    grid-column: 1;\n    align-self: stretch;\n    min-block-size: 0;\n    block-size: 100% !important;\n    height: 100% !important;");
  expect(mobileCss).not.toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-records {\n    grid-row: 4;\n    grid-column: 1;\n    align-self: stretch;\n    min-block-size: 0;\n    block-size: 0;");
  expect(mobileCss).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-preview {");
  expect(mobileCss).toContain("grid-template-rows: minmax(16rem, 1.3fr) minmax(12.5rem, 1fr);");
  expect(mobileCss).toContain("overflow-y: auto;\n    scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
  expect(mobileCss).toContain("overscroll-behavior: contain;");
});
