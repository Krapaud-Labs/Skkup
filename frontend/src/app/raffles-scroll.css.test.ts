import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/tirages/page.css"),
  "utf8",
);
const shellCss = readFileSync(resolve(process.cwd(), "src/app/dashboard-shell.css"), "utf8");
const page = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/tirages/page.tsx"),
  "utf8",
);
const drawList = readFileSync(resolve(process.cwd(), "src/components/raffles/ListeTirages.tsx"), "utf8");
const route = ".skuup-dashboard-raffles-page";

describe("Tirages Viewer scroll confinement", () => {
  it("confines desktop scrolling to the route host and panels", () => {
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) {");
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) .skuup-premium-dashboard-content {");
    expect(css).toContain("overflow: auto;\n  overscroll-behavior: contain;");
  });

  it("keeps compact Viewer raffle pages within viewport height and scrolls inside panels", () => {
    const viewportRules = css.slice(css.indexOf("/* Keep the stacked raffle panels within the viewport"));
    expect(viewportRules).toContain("grid-template-rows: auto minmax(0, 1fr);");
    expect(viewportRules).toContain("overflow: hidden !important;");
    expect(viewportRules).toContain("grid-template-rows: repeat(2, minmax(0, 1fr));");
    expect(viewportRules).toContain(".skuup-premium-dashboard-content:has(.skuup-dashboard-raffles-page) .skuup-raffles-list-column {");
    expect(viewportRules).toContain(".skuup-premium-dashboard-content:has(.skuup-dashboard-raffles-page) .skuup-raffle-detail {");
    expect(viewportRules).toContain("overflow: auto;\n    overscroll-behavior: contain;");
    expect(viewportRules).toContain(".skuup-dashboard-raffles-page .skuup-raffles-list-heading p { display: none; }");
    expect(viewportRules).not.toContain(".skuup-dashboard-raffles-page .skuup-raffles-tabs");
    expect(viewportRules).not.toContain(".skuup-dashboard-raffles-page .skuup-raffles-filter-toggle");
    expect(viewportRules).toContain(".skuup-dashboard-raffles-page .skuup-raffles-search { min-inline-size: 0; }");
    expect(viewportRules).not.toContain("min-block-size: 24rem;");
    expect(viewportRules).not.toContain("min-block-size: 46rem;");
  });

  it("centers metadata in a responsive two-column detail grid", () => {
    expect(css).toContain(`${route} .skuup-raffle-meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));`);
    expect(css).toContain(`${route} .skuup-raffle-meta > div { border-radius: .6rem;`);
  });

  it("keeps the dashboard draw summary visible as a segmented KPI strip", () => {
    expect(drawList).toContain("skuup-raffle-summary-dashboard skuup-viewer-kpi-strip");
    expect(drawList).toContain("skuup-viewer-kpi-segment");
    expect(shellCss).toContain(".skuup-viewer-kpi-strip");
    expect(shellCss).toContain(".skuup-viewer-kpi-segment:last-child");
    expect(css).not.toContain(`${route} .skuup-raffle-summary,\n  ${route} .skuup-raffle-meta`);
  });

  it("separates the winner name and prize in the published-result row", () => {
    expect(css).toContain(`${route} .skuup-raffle-result li { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: .6rem; row-gap: .2rem; }`);
  });

  it("marks the Tirages route and keeps its desktop shell bounded", () => {
    expect(page).toContain('className="skuup-dashboard-page skuup-secondary-dashboard-page skuup-dashboard-raffles-page"');
    expect(shellCss).toContain(".skuup-dashboard-host:has(.skuup-premium-dashboard-shell:not(.skuup-premium-admin-shell)) > .skuup-premium-dashboard-shell.skuup-dashboard-shared-frame {");
    expect(css).toContain(`${route} .skuup-raffles-list {\n  display: flex;`);
  });

  it("fills the desktop workspace and themes the detail pane scrollbar", () => {
    expect(css).toContain(`.skuup-premium-dashboard-content:has(${route}) > ${route} { grid-template-rows: minmax(0, 1fr); }`);
    expect(css).toContain(`${route} > .skuup-raffles-workspace { display: block; block-size: 100%; min-block-size: 0; box-sizing: border-box; }`);
    expect(css).toContain(`${route} .skuup-raffles-master-detail {\n    block-size: 100%;\n    min-block-size: 0;`);
    expect(css).toContain(`${route} .skuup-raffle-detail {\n    min-block-size: 0;\n    scrollbar-color: var(--dashboard-scrollbar-thumb) var(--dashboard-scrollbar-track);\n    scrollbar-width: thin;`);
    const mobileRules = css.slice(css.indexOf("@media (max-width: 900px)"), css.indexOf("@media (min-width: 901px)"));
    expect(mobileRules).toContain(`${route} > .skuup-raffles-workspace { display: block; block-size: auto; min-block-size: 0; overflow: visible; }`);
  });

  it("centers empty detail copy above conflicting dashboard grid rules", () => {
    expect(drawList).not.toContain('className="skuup-raffle-detail skuup-raffle-detail-empty" role="status"><SkkupIcon name="gift"');
    expect(css).toContain(`.skuup-premium-dashboard-content:has(${route}) .skuup-raffle-detail.skuup-raffle-detail-empty {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;`);
    expect(css).toContain(`${route} .skuup-raffle-detail-empty > div { display: grid; inline-size: 100%; justify-items: center; gap: .65rem; text-align: center; }`);
  });

  it("centers the empty list message in the remaining list panel space", () => {
    expect(css).toContain(`${route} .skuup-raffles-list-column:has(> .skuup-raffles-list .skuup-raffles-list-empty) > .skuup-raffles-list {\n  flex: 1 1 0;\n  min-block-size: 0;\n  max-block-size: none;`);
    expect(css).toContain(`${route} .skuup-raffles-list-empty { box-sizing: border-box; display: grid; flex: 1 1 auto; align-content: center; justify-items: center; gap: .5rem; min-block-size: 0; inline-size: 100%; padding: 1rem; text-align: center; }`);
  });

  it("fills the bounded desktop list panel and scrolls its full content", () => {
    expect(css).toContain(`${route} .skuup-raffles-toolbar {\n    border: 0;\n    background: transparent;\n    padding: 0;`);
    expect(css).toContain(`${route} .skuup-raffles-list {\n    flex: 1 1 0;\n    min-block-size: 0;\n    max-block-size: none;\n    border: 0;`);
    expect(css).toContain(".skuup-raffle-list-item {\n    grid-template-columns: 3.75rem minmax(0, 1fr) auto;\n    min-block-size: 5rem;");
  });

  it("places the desktop detail ticket to the right of its ordered copy", () => {
    expect(css).toContain(`${route} .skuup-raffle-detail-hero {\n    grid-template-columns: minmax(0, 1fr) clamp(8rem, 12vw, 10rem);`);
    expect(css).toContain(`${route} .skuup-raffle-detail-hero > :first-child {\n    grid-column: 2;\n    grid-row: 1;`);
    expect(css).toContain(`${route} .skuup-raffle-detail-hero > :last-child {\n    grid-column: 1;\n    grid-row: 1;`);
    expect(css).toContain("padding-inline-start: .5rem;");
  });

  it("uses the desktop detail height for the prize section and renders gift icons at 48px", () => {
    expect(drawList).toContain('<SkkupIcon name="gift" size={estDashboard ? 48 : 18} className={estDashboard ? "skuup-raffle-prize-gift" : ""} aria-hidden="true" />');
    expect(css).toContain(`${route} .skuup-raffle-detail {\n    grid-template-rows: auto auto minmax(0, 1fr) auto;\n    align-content: stretch;`);
    expect(css).toContain(`${route} .skuup-raffle-prizes {\n    display: flex;\n    min-block-size: 0;\n    flex-direction: column;`);
    expect(css).toContain(`${route} .skuup-raffle-prizes li > :is(svg, img) {\n    inline-size: 3rem;\n    block-size: 3rem;\n    flex: 0 0 3rem;`);
    expect(css).toContain(`${route} .skuup-raffle-prize-gift > .skuup-generated-icon {\n    transform: scale(1.25);`);
  });

  it("bounds the stacked compact panels and gives the detail its own scroll", () => {
    const compactLayout = css.slice(css.indexOf("/* Keep the stacked raffle panels within the viewport"));
    expect(compactLayout).toContain(".skuup-dashboard-raffles-page > .skuup-raffles-workspace {");
    expect(compactLayout).toContain("grid-template-rows: minmax(0, 1fr);");
    expect(compactLayout).toContain(".skuup-premium-dashboard-content:has(.skuup-dashboard-raffles-page) .skuup-raffles-master-detail {");
    expect(compactLayout).toContain("grid-template-rows: repeat(2, minmax(0, 1fr));");
    expect(compactLayout).toContain(".skuup-premium-dashboard-content:has(.skuup-dashboard-raffles-page) .skuup-raffles-list-column {");
    expect(compactLayout).toContain("grid-row: 1;");
    expect(compactLayout).toContain(".skuup-premium-dashboard-content:has(.skuup-dashboard-raffles-page) .skuup-raffle-detail {");
    expect(compactLayout).toContain("grid-row: 2;");
    expect(compactLayout).toContain("overflow: auto;\n    overscroll-behavior: contain;");
    expect(compactLayout).toContain(".skuup-premium-dashboard-content:has(.skuup-dashboard-raffles-page) .skuup-raffles-list {");
    expect(compactLayout).not.toContain("min-block-size: 24rem;");
    expect(compactLayout).not.toContain("min-block-size: 46rem;");
  });
});
