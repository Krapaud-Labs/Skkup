import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const rewardsCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/recompenses/page.css"),
  "utf8",
);

describe("Viewer Rewards mobile detail layout", () => {
  it("uses the larger card artwork size on mobile", () => {
    const mobileRules = rewardsCss.slice(rewardsCss.indexOf("@media (max-width: 640px)"));
    expect(mobileRules).toContain(
      ".skuup-secondary-rewards .skuup-rewards-card-art.is-detail { inline-size: min(96%, 24rem); }",
    );
  });
});
