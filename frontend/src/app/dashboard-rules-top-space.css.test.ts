import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const viewerRulesCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/reglement/page.css"),
  "utf8",
);
const publicRulesCss = readFileSync(resolve(process.cwd(), "src/app/reglement/rules.css"), "utf8");

describe("Dashboard Viewer rules card top inset", () => {
  it("reduces only the Dashboard Viewer card padding and first direct heading spacing", () => {
    expect(viewerRulesCss).toContain(".skuup-secondary-rules > .skuup-reglement-card-dashboard { box-sizing: border-box; display: block; min-inline-size: 0; min-block-size: 0; overflow: hidden; border: 0; border-radius: 0; background: transparent; padding: 0; box-shadow: none; }");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules > .skuup-secondary-page-title { display: flex; min-inline-size: 0; min-block-size: 2.9rem; flex-direction: column; align-items: flex-start; justify-content: center; border: 0; background: transparent; padding: 0 .1rem; }");
  });

  it("keeps the public rules card padding unchanged", () => {
    expect(publicRulesCss).toContain(".skuup-public-rules .skuup-reglement-card { max-width: 66rem; border: 1px solid rgb(168 85 247 / .28); border-radius: 1.25rem; background: linear-gradient(145deg, rgb(31 17 84 / .84), rgb(9 5 45 / .76)); padding: clamp(1.25rem, 3vw, 2.5rem);");
  });

  it("lets the desktop table of contents fill its panel and scroll internally", () => {
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-toc > .skuup-kicker,\n  .skuup-secondary-rules .skuup-reglement-toc-description { flex: 0 0 auto; }");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-article-list {\n    min-block-size: 0;\n    max-block-size: none;\n    flex: 1 1 auto;\n    overflow-y: auto;");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-toc button { flex: 0 0 auto; }");
    expect(viewerRulesCss).toContain("min-block-size: 2.75rem;");
    expect(viewerRulesCss).toContain("padding: .35rem .55rem;");
  });

  it("keeps Viewer rules actions as transparent neon controls", () => {
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-toc button:hover:not(:disabled)");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-toc button:active:not(:disabled)");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-pagination button:hover:not(:disabled)");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-pagination button:active:not(:disabled)");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-toc button.is-active { border-color: #e879f9; border-block-end-color: #e879f9; background: transparent; background-color: transparent; background-image: none;");
    expect(viewerRulesCss).not.toContain(".skuup-secondary-rules .skuup-reglement-pagination button:not(:disabled):last-child");
  });

  it("lets both desktop rules panels stretch to the remaining dashboard height", () => {
    expect(viewerRulesCss).toContain("grid-template-rows: 0 minmax(0, 1fr);");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules > .skuup-reglement-card-dashboard { grid-row: 2; }");
    expect(viewerRulesCss).not.toContain("block-size: 50.375rem;");
    expect(viewerRulesCss).not.toContain("max-block-size: calc(100dvh - 11.875rem);");
  });

  it("keeps the mobile dashboard fixed and scrolls the legal document panel internally", () => {
    expect(viewerRulesCss).toContain("grid-template-rows: auto minmax(0, 1fr); overflow: hidden;");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-reader { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); block-size: 100%; min-block-size: 0; }");
    expect(viewerRulesCss).toContain(".skuup-secondary-rules .skuup-reglement-article-content { min-inline-size: 0; min-block-size: 0; overflow: auto; overscroll-behavior: contain;");
  });
});
