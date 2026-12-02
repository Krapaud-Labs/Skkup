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
});
