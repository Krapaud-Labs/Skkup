import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sharedCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/admin-shared.css"),
  "utf8",
);
const cockpitCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/(home)/page.css"),
  "utf8",
);
const cockpitSource = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/(home)/page.tsx"),
  "utf8",
);
const tokenCss = readFileSync(resolve(process.cwd(), "src/app/design-tokens.css"), "utf8");
const announcementsCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/announcements/page.css"),
  "utf8",
);

function blockFor(selector: string, source = sharedCss) {
  const start = source.indexOf(`${selector} {`);
  expect(start, `Missing selector: ${selector}`).toBeGreaterThanOrEqual(0);
  const openingBrace = source.indexOf("{", start);
  const closingBrace = source.indexOf("}", openingBrace);
  expect(closingBrace).toBeGreaterThan(openingBrace);
  return source.slice(openingBrace + 1, closingBrace);
}

describe("Admin shared visual foundations", () => {
  it.each([1280, 1440])("preserves readable cockpit columns and panel scrolling at %ipx", (width) => {
    expect(width).toBeGreaterThan(900);
    expect(cockpitCss).toContain("@media (min-width: 901px) and (max-width: 1599px)");
    expect(cockpitCss).toContain("grid-template-columns: minmax(0, 1.8fr) minmax(17rem, 1fr);");
    expect(cockpitCss).toContain("flex-wrap: wrap;");
    expect(cockpitCss).toContain("overscroll-behavior: contain;");
  });

  it.each([1280, 1440])("keeps Home report and announcement rows readable at %ipx", (width) => {
    expect(width).toBeGreaterThan(900);
    expect(cockpitCss).toContain("height: calc(100dvh - 8rem);");
    expect(cockpitCss).toContain(".skuup-admin-main-cockpit .skuup-admin-home-list-row {\n    flex: 0 0 2.9rem;\n    min-block-size: 2.9rem;");
    expect(cockpitCss).toContain(".skuup-admin-home-list {\n    min-height: 0;\n    overflow: auto;");
  });

  it("prevents the entry animation from causing document scroll on the Admin shell", () => {
    const adminContent = blockFor(
      ".skuup-premium-dashboard-shell.skuup-dashboard-shared-frame.skuup-premium-admin-shell > .skuup-premium-dashboard-content",
    );
    expect(adminContent).toContain("transform: none !important;");
  });

  it("keeps the home cockpit compact and uses two paired dashboard grids", () => {
    expect(blockFor(".skuup-premium-admin-shell .skuup-admin-main-cockpit")).toContain(
      "display: grid",
    );
    expect(blockFor(".skuup-premium-admin-shell .skuup-admin-dashboard-grid")).toContain(
      "grid-template-columns: minmax(0, 1.33fr) minmax(0, 1fr)",
    );
    expect(sharedCss).toMatch(
      /\.skuup-premium-admin-shell \.skuup-admin-bottom-grid\s*\{\s*grid-template-columns: minmax\(0, 1\.2fr\) minmax\(0, 1fr\);/,
    );
    expect(cockpitSource.indexOf('aria-labelledby="operations-title"')).toBeLessThan(
      cockpitSource.indexOf('aria-labelledby="moderation-title"'),
    );
    expect(cockpitSource.indexOf('aria-labelledby="lots-title"')).toBeLessThan(
      cockpitSource.indexOf('aria-labelledby="announcements-title"'),
    );
  });

  it("applies a real four-card KPI grid and responsive two/one column layouts", () => {
    expect(blockFor(".skuup-premium-admin-shell .skuup-admin-kpi-grid")).toContain(
      "grid-template-columns: repeat(4, minmax(0, 1fr))",
    );
    expect(sharedCss).toContain("@media (max-width: 1100px)");
    expect(sharedCss).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(sharedCss).toContain("@media (max-width: 700px)");
    expect(sharedCss).toContain("grid-template-columns: minmax(0, 1fr)");
  });

  it("styles secondary Users and Moderation KPI cards using active component classes", () => {
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-users-kpis");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-moderation-kpis");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-users-kpis article");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-moderation-kpis article");
    expect(sharedCss).not.toContain(".skuup-premium-admin-shell:not(:has(.skuup-admin-main-cockpit))");
  });

  it("restores Shop panels, table structure, and announcement tab/filter spacing", () => {
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-admin-shop-catalog");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-admin-shop-table");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-announcement-tabs");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-announcements-filters");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-announcements-table-head");
  });

  it("keeps route-specific hero and empty-state visual refinements scoped to the cockpit", () => {
    expect(cockpitCss).toContain(".skuup-premium-admin-shell .skuup-admin-hero-copy");
    expect(cockpitCss).toContain(".skuup-admin-empty-state");
    expect(cockpitCss).toContain("grid-template-columns: minmax(0, 1fr) auto");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-admin-dashboard-home .skuup-admin-data-panel");
  });

  it("centers empty messages in the Raffles, Reports and Lots lists without a dashed inset frame", () => {
    expect(cockpitCss).toContain('section[aria-labelledby="operations-title"]');
    expect(cockpitCss).toContain('section[aria-labelledby="moderation-title"]');
    expect(cockpitCss).toContain('section[aria-labelledby="lots-title"]');
    expect(cockpitCss).toContain('section[aria-labelledby="announcements-title"]');
    expect(cockpitCss).toContain(".skuup-admin-home-list > .skuup-admin-empty-state");
    expect(cockpitCss).toContain("align-content: center;");
    expect(cockpitCss).toContain("justify-items: center;");
    expect(cockpitCss).toContain("border: 0;");
    expect(cockpitCss).toContain("background: transparent;");
    expect(cockpitCss).toContain("flex: 1 1 0;");
  });

  it("consumes shared dashboard spacing and scrollbar tokens without changing cockpit composition", () => {
    expect(cockpitCss).toContain("row-gap: var(--dashboard-page-row-gap);");
    expect(cockpitCss).toContain("row-gap: 24px;");
    expect(cockpitCss).toContain("column-gap: 24px;");
    expect(cockpitCss).toContain("padding: var(--dashboard-panel-content-inset);");
    expect(cockpitCss).toContain("scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);");
    expect(cockpitCss).toContain("background: var(--dashboard-scrollbar-thumb);");
    expect(cockpitCss).not.toContain("rgb(4 15 43 / .72)");
    expect(cockpitCss).not.toContain("rgb(98 217 255 / .45)");
    expect(cockpitCss).toContain("minmax(0,1.33fr) minmax(0,1fr)");
  });

  it("keeps Home list labels at route typography despite shared KPI value rules", () => {
    expect(cockpitCss).toContain(
      ".skuup-dashboard-host.skuup-dashboard-host.skuup-dashboard-host .skuup-premium-admin-shell .skuup-admin-home-list-row strong",
    );
    expect(cockpitCss).toContain("font-size: .98rem;");
    expect(cockpitCss).toContain("line-height: 1.25;");
  });

  it("uses canonical title, panel spacing, and KPI typography tokens across Admin routes", () => {
    expect(sharedCss).toContain("font-size: var(--dashboard-type-page-title);");
    expect(cockpitCss).toContain("font-size:var(--dashboard-type-page-title);");
    expect(cockpitCss).toContain("font-size: var(--dashboard-type-page-title);");
    expect(announcementsCss).not.toContain("font-size: clamp(1.6rem, 2.4vw, 2rem);");
    expect(sharedCss).toContain("padding: var(--dashboard-panel-content-inset);");
    expect(sharedCss).toContain("padding: var(--dashboard-panel-heading-padding);");
    expect(sharedCss).toContain("gap: var(--dashboard-panel-heading-gap);");
    expect(sharedCss).toContain("font-size: var(--dashboard-kpi-label-size-prominent);");
    expect(sharedCss).toContain("font-size: var(--dashboard-kpi-value-size-prominent);");
    expect(sharedCss).toContain("width: var(--dashboard-kpi-icon-size-wide);");
    expect(tokenCss).toContain("--dashboard-kpi-value-size-wide:");
    expect(cockpitCss).not.toContain("font-size: clamp(2rem, 2.5vw, 2.4rem);");
  });

  it("keeps compact cockpit search/table spacing and wraps long identifiers", () => {
    expect(cockpitCss).toContain("@media (max-width: 900px)");
    expect(cockpitCss).toContain(".skuup-admin-main-cockpit .skuup-admin-search");
    expect(cockpitCss).toContain("margin-block-end: .65rem;");
    expect(cockpitCss).toContain(".skuup-admin-table-row > span:first-child small");
    expect(cockpitCss).toContain("overflow-wrap: anywhere;");
    expect(cockpitCss).toContain("white-space: normal;");
  });

  it("stacks the raffle panel action below its title on narrow phones", () => {
    expect(cockpitCss).toContain('@media (max-width: 480px)');
    expect(cockpitCss).toContain('section[aria-labelledby="operations-title"] .skuup-admin-panel-heading {\n    align-items: stretch;\n    flex-direction: column;');
    expect(cockpitCss).toContain('section[aria-labelledby="operations-title"] .skuup-admin-panel-heading > div {\n    width: 100%;');
    expect(cockpitCss).toContain('section[aria-labelledby="operations-title"] .skuup-admin-panel-link {\n    align-self: flex-end;');
  });

  it("uses shared colors and casing for the actual cockpit table headers", () => {
    expect(cockpitCss).toMatch(/\.skuup-premium-admin-shell \.skuup-admin-main-cockpit \.skuup-admin-table-head\s*\{[^}]*position: sticky;[^}]*background: var\(--dashboard-table-header-surface\);[^}]*color: var\(--dashboard-table-header-ink\);[^}]*text-transform: none;/);
    expect(cockpitCss).toContain("border-block-end: 1px solid var(--dashboard-table-divider);");
  });

  it("caps cockpit data scrollers and separates moderation and user row content", () => {
    expect(cockpitCss).toContain("block-size: clamp(8rem, 20vh, 12rem);");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-admin-dashboard-home .skuup-admin-flag > span:nth-child(2)");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-users-table-wrap .skuup-user-select");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-moderation-pagination > div");
    expect(cockpitSource).toContain('loading="eager"');
  });

  it("resets the Admin body offset, keeps its main at viewport height, and uses native draws fallback", () => {
    expect(sharedCss).toContain("body:has(.skuup-premium-admin-shell) {\n  margin: 0;");
    expect(sharedCss).toContain("height: 100dvh;");
    expect(cockpitSource).toContain('src="/assets/dashboard/icons/raffle-ticket.png?v=5d2f9ea9"');
    expect(sharedCss).toContain("grid-template-columns: 6.25rem minmax(7rem, 1.2fr)");
    expect(sharedCss).toContain(".skuup-premium-admin-shell .skuup-moderation-admin-v3 .skuup-moderation-list-header");
  });
});
