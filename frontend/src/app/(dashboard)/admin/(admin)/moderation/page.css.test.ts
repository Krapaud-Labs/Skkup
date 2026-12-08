import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/moderation/page.css"),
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

test("conserve le scroll interne de la liste et du panneau détail", () => {
  expect(css).toContain("overflow: auto");
  expect(css).toContain("min-block-size: 0");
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
  expect(css).toContain(".skuup-premium-dashboard-content .skuup-moderation-kpis article > span:not(.skuup-admin-kpi-icon) {\n  grid-column: 2;\n  grid-row: 1;");
  expect(css).toContain(".skuup-premium-dashboard-content .skuup-moderation-kpis article > strong {\n  grid-column: 2;\n  grid-row: 2;");
  expect(css).toContain("grid-template-rows: auto auto");
});
