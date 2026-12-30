import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/partners/page.css"),
  "utf8",
);

test("borne la page partenaires et garde la liste dans son propre scroller desktop", () => {
  expect(css).toContain(".skuup-premium-dashboard-content:has(.skuup-admin-partners-page)");
  expect(css).toContain(".skuup-premium-dashboard-content > .skuup-admin-partners-page {");
  expect(css).toContain(".skuup-admin-partners-page > .skuup-admin-partners-panel {");
  expect(css).toContain("align-self: stretch;\n  inline-size: 100%;");
  expect(css).toContain(".skuup-admin-partners-list {");
  expect(css).toContain(".skuup-admin-partners-list-scroll {");
  expect(css).toContain("max-block-size: min(54dvh, 37rem);");
  expect(css).toContain("max-block-size: min(42dvh, 32rem);");
  expect(css).toContain("overflow: auto;");
  expect(css).toContain("overscroll-behavior: contain;");
  expect(css).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
  expect(css).toContain("grid-auto-rows: 6rem;");
  expect(css).toContain("grid-auto-rows: 8.5rem;");
  expect(css).toContain("-webkit-line-clamp: 2;");
  expect(css).toContain("line-clamp: 2;");
  expect(css).toContain(".skuup-admin-partners-intro {");
  expect(css).toContain("font-size: var(--dashboard-type-body);");
  expect(css).toContain("line-height: var(--dashboard-type-body-line-height);");
  expect(css).toContain("@media (max-width: 360px)");
  expect(css).toContain(".skuup-admin-partners-panel .skuup-admin-panel-heading {");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr);");
  expect(css).toContain("inline-size: 100%;");
});

test("conserve le thème partagé des panneaux partenaires et des champs", () => {
  const component = readFileSync(resolve(process.cwd(), "src/components/admin/PartnersAdmin.tsx"), "utf8");
  expect(component).toContain("skuup-dashboard-panel skuup-admin-partners-panel");
  expect(component).toContain("className=\"skuup-admin-input\"");
  expect(component).toContain("skuup-admin-partners-kpis");
  expect(component).toContain("<SkkupIcon name={kpi.icon}");
  expect(css).toContain("var(--dashboard-panel-content-inset)");
  expect(css).toContain("var(--dashboard-radius-panel)");
  expect(css).toContain("background: var(--dashboard-surface-kpi);");
});
