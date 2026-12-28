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
  expect(css).toContain(".skuup-admin-partners-page > .skuup-admin-partners-panel:first-of-type {");
  expect(css).toContain("align-self: stretch;\n  inline-size: 100%;");
  expect(css).toContain(".skuup-admin-partners-list {");
  expect(css).toContain("overflow: auto;");
  expect(css).toContain("overscroll-behavior: contain;");
  expect(css).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
});

test("conserve le thème partagé des panneaux partenaires et des champs", () => {
  const component = readFileSync(resolve(process.cwd(), "src/components/admin/PartnersAdmin.tsx"), "utf8");
  expect(component).toContain("skuup-dashboard-panel skuup-admin-partners-panel");
  expect(component).toContain("className=\"skuup-admin-input\"");
  expect(css).toContain("var(--dashboard-panel-content-inset)");
  expect(css).toContain("var(--dashboard-radius-panel)");
});
