import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const rewardsCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/recompenses/page.css"),
  "utf8",
);

describe("Viewer Rewards mobile detail scroll", () => {
  it("reserves scroll space below the reward details for the fixed scratch action", () => {
    const mobileRules = rewardsCss.slice(rewardsCss.indexOf("@media (max-width: 640px)"));
    expect(mobileRules).toContain(
      ".skuup-secondary-rewards .skuup-rewards-card-art.is-detail { inline-size: min(40%, 18rem); }",
    );
    expect(mobileRules).toContain(
      ".skuup-secondary-rewards .skuup-rewards-selected-content { padding-block-end: 5.5rem; scroll-padding-block-end: 5.5rem; }",
    );
  });
});
