import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/boutique/page.css"),
  "utf8",
);

test("sépare catalogue et détail en rangées mobiles avant l’historique", () => {
  expect(css).toContain("display: flex;\n    flex-direction: column;\n    align-items: stretch;");
  expect(css).toContain(".skuup-premium-dashboard-content:has(.skuup-secondary-shop) > .skuup-dashboard-page { display: grid; block-size: 100%;");
  expect(css).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-secondary-shop {");
  expect(css).toContain("grid-template-rows: minmax(0, 1fr) minmax(0, .7fr);");
  expect(css).toContain(".skuup-shop-workspace > :is(.skuup-shop-catalog, .skuup-shop-detail) { min-block-size: 0; overflow: hidden; }");
  expect(css).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-secondary-shop > .skuup-shop-history");
  expect(css).toContain(".skuup-premium-dashboard-content:has(.skuup-secondary-shop) .skuup-secondary-shop .skuup-shop-workspace");
  expect(css).not.toContain("min-block-size: 44rem;");
  expect(css).not.toContain("min-block-size: 46rem;");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-card-title {\n    display: block;");
  expect(css).toContain("overflow-wrap: anywhere;");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-card {\n    block-size: auto;");
  expect(css).toContain(".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-secondary-shop > .skuup-shop-history");
  expect(css).toContain(".skuup-shop-history-content) { min-inline-size: 0; min-block-size: 0; flex: 1 1 auto; overflow: auto;");
});

test("conserve le ratio des illustrations par défaut de la boutique", () => {
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-image-placeholder > img.skuup-generated-icon");
  expect(css).toContain("max-block-size: 5rem; object-fit: contain;");
  expect(css).not.toContain(".skuup-shop-image-placeholder > img.skuup-generated-icon { inline-size: min(100%, 9rem); block-size: 5rem; min-block-size: 0; max-inline-size: 100%; max-block-size: 5rem; object-fit: fill;");
});

test("la confirmation d’achat utilise les tokens modaux partagés", () => {
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-dialog-backdrop");
  expect(css).toContain("background: var(--dashboard-modal-overlay-surface)");
  expect(css).toContain("max-block-size: var(--dashboard-modal-max-block-size)");
  expect(css).toContain("border-radius: var(--dashboard-radius-panel)");
  expect(css).toContain("padding: var(--dashboard-modal-padding)");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-dialog-close:focus-visible");
});

test("place la pagination dans le scroller catalogue et affiche les titres en entier", () => {
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-catalog { display: grid; grid-template-rows: auto minmax(0, 1fr); }");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-catalog-content { min-block-size: 0; overflow: auto; }");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-catalog-content > .skuup-shop-pagination { margin-block-start: .75rem; }");
  expect(css).toContain("min-block-size: 9.4rem; block-size: auto; grid-template-rows: 5rem auto auto;");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-card-title { display: block;");
  expect(css).toContain("overflow-wrap: anywhere;");
  expect(css).not.toContain("-webkit-line-clamp: 2;");
  expect(css).not.toContain(".skuup-shop-card-title { display: -webkit-box;");
});

test("compacte uniquement le padding du solde dans l’en-tête du catalogue", () => {
  expect(css).toContain(
    ".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-secondary-shop .skuup-shop-catalog-balance {\n  padding: .4rem .65rem;\n}",
  );
});

test("permet de faire défiler le détail jusqu’au CTA dans le panneau", () => {
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-detail-content {");
  expect(css).toContain("flex-direction: column; align-items: stretch; gap: .3rem; overflow: hidden;");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-detail-scroll {");
  expect(css).toContain("overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain;");
  expect(css).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
  expect(css).toContain(".skuup-secondary-shop .skuup-shop-detail-content > .skuup-button { inline-size: min(100%, 19rem); min-block-size: 2.8rem; flex: 0 0 auto; align-self: center;");
  expect(css).not.toContain(".skuup-secondary-shop .skuup-shop-detail-content { display: flex; min-block-size: 0; flex-direction: column; align-items: center; gap: .3rem; overflow: visible;");
});

test("garde les panneaux utilisables dans la pile mobile avec leurs scrolls internes", () => {
  const mobileRules = css.slice(css.indexOf("@media (max-width: 900px)"));
  expect(mobileRules).toContain(".skuup-shop-workspace > :is(.skuup-shop-catalog, .skuup-shop-detail) { min-block-size: 0; overflow: hidden; }");
  expect(mobileRules).toContain(".skuup-secondary-shop .skuup-shop-history { min-block-size: 0; flex: 1 1 0; overflow: hidden;");
  expect(mobileRules).toContain(":is(.skuup-shop-catalog-content, .skuup-shop-detail-scroll, .skuup-shop-history-content)");
  expect(mobileRules).toContain("overflow: auto;");
  expect(mobileRules).not.toMatch(/\n\s*block-size:\s*0;/);
  expect(mobileRules).toContain("overflow: hidden !important;");
  expect(mobileRules).not.toContain("grid-template-rows: minmax(0, 1.15fr) minmax(0, 1fr);");
});
