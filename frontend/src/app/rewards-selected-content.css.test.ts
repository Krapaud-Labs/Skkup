import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/recompenses/page.css"),
  "utf8",
);

describe("Dashboard selected reward sizing", () => {
  it("lets the selected reward detail grow and scroll within its panel", () => {
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-selected-content { display: grid;");
    expect(css).toContain("grid-auto-rows: max-content;");
    expect(css).toContain("min-block-size: 0;");
    expect(css).toContain("overflow: auto;");
  });

  it("keeps the selection content scrollable inside the expanded detail panel", () => {
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-selected-content { display: grid;");
    expect(css).toContain("flex: 1 1 auto;");
    expect(css).toContain("overflow: auto;");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-selected-action { inline-size: min(100%, 20rem);");
  });

  it("adapts collection and ticket columns at tablet and mobile breakpoints", () => {
    expect(css).toContain("@media (max-width: 1100px) and (min-width: 901px)");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }");
    expect(css).toContain("@media (max-width: 640px)");
    expect(css).toContain(".skuup-secondary-rewards .skuup-rewards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }");
  });
});
