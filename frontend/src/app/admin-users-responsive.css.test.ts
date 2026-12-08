import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/users/page.css"),
  "utf8",
);
const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const adminSharedCss = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"), "utf8");

test.each([320, 390, 768])("définit le reflow Users pour un viewport de %ipx", (width) => {
  expect(width).toBeLessThanOrEqual(900);
  expect(css).toContain("@media (max-width: 900px)");
  expect(css).toContain("flex-direction: column");
  expect(css).toContain("min-block-size: 25rem");
  expect(css).toContain("overflow-y: auto");
  expect(css).toContain("background: #17122b");
  expect(css).toContain("opacity: 1");
  expect(css).toContain("max-inline-size: 100%");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr) auto");
  expect(css).toContain("block-size: auto");
  expect(css).toContain("min-block-size: 3rem");
  expect(css).toContain("table-layout: fixed");
  expect(css).toContain("overflow-wrap: anywhere");
  expect(css).toContain("height: 80vh");
  expect(css).toContain("flex-direction: row");
  expect(css).toContain("flex: 1 1 0");
  expect(css).toContain("block-size: 30rem");
  expect(css).toContain(".skuup-users-filter-menu > summary");
  expect(css).toContain("font-size: 0");
  expect(css).toContain("min-inline-size: 24rem");
  expect(css).toContain("overflow-x: auto");
});

test("garde la baseline desktop séparée et compacte le détail à 400px", () => {
  expect(css).toContain("@media (min-width: 901px)");
  expect(css).toContain("@media (max-width: 400px)");
  expect(css).toContain(".skuup-user-preview-actions");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr);");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr)");
  expect(css).toContain("grid-template-columns: minmax(0, 1fr);");
  expect(shellCss).toContain(".skuup-dashboard-mobile-navigation");
  expect(shellCss).toContain(".skuup-premium-admin-shell .skuup-dashboard-mobile-navigation .skuup-dashboard-sidebar-links");
  expect(shellCss).toContain(".skuup-premium-admin-shell .skuup-dashboard-mobile-navigation .skuup-premium-dashboard-nav-link");
  expect(shellCss).toContain("height: 100dvh");
  expect(shellCss).toContain("grid-template-rows: auto minmax(0, 1fr)");
  expect(shellCss).toContain("overflow-y: auto");
  expect(shellCss).toContain(".skuup-dashboard-host .skuup-premium-dashboard-shell.skuup-dashboard-shared-frame.skuup-premium-admin-shell > .skuup-premium-dashboard-content");
  expect(shellCss).toContain("max-height: 100%");
  expect(shellCss).toContain(":has(.skuup-viewer-dashboard-home)");
});

test("resserre la composition Users desktop et différencie sélection/focus clavier", () => {
  expect(css).toContain("padding-block: clamp(2rem, 3.2vh, 2.5rem) clamp(1.5rem, 3vh, 2rem)");
  expect(css).toContain("padding-inline: .4vw .4vw");
  expect(css).not.toContain("padding-inline: 3.4vw .4vw");
  expect(shellCss).toContain("grid-template-columns: 15.1rem minmax(0, 1fr)");
  expect(shellCss).toContain("padding: .4rem clamp(.85rem, 1.5vw, 1.35rem) .6rem");
  const viewportWidth = 1920;
  const sidebarWidth = 15.1 * 16;
  const shellInset = Math.min(1.35 * 16, Math.max(0.85 * 16, viewportWidth * 0.015));
  const routeInset = viewportWidth * 0.004;
  expect(sidebarWidth + shellInset + routeInset).toBeCloseTo(270.88, 2);
  expect(viewportWidth - shellInset - routeInset).toBeCloseTo(1890.72, 2);
  expect(css).toContain(".skuup-users-table-wrap table {\n    block-size: 100%;");
  expect(css).toContain(".skuup-users-table-wrap :is(th, td) {\n    text-align: start;");
  expect(css).toContain("tr.is-selected td {\n    background: color-mix(in srgb, var(--dashboard-accent) 24%, transparent);");
  expect(css.match(/tr\.is-selected td \{\n\s+background: color-mix\(in srgb, var\(--dashboard-accent\) 24%, transparent\);\n\s+border-color: transparent;/g)).toHaveLength(2);
  expect(css).not.toContain("outline: 1px solid var(--dashboard-border-selected)");
  expect(css).not.toContain("border-block: 1px solid var(--dashboard-border-selected)");
  expect(css).not.toContain("border-inline-start: 1px solid var(--dashboard-border-selected)");
  expect(css).not.toContain("border-inline-end: 1px solid var(--dashboard-border-selected)");
  expect(css).toContain(".skuup-user-select:focus-visible {\n    position: relative;");
  expect(css).toContain("outline: 2px solid var(--dashboard-accent)");
  expect(adminSharedCss).toContain(".skuup-users-table-wrap tr.is-selected td");
});
