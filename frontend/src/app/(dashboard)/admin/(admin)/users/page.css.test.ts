import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const usersCss = readFileSync(
  resolve(process.cwd(), "src/app/(dashboard)/admin/(admin)/users/page.css"),
  "utf8",
);
const shortHeightStart = usersCss.indexOf(
  "@media (min-width: 901px) and (max-height: 1000px)",
);
const shortHeightCss = usersCss.slice(shortHeightStart);

function declarations(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = shortHeightCss.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  return match?.[1] ?? "";
}

describe("Admin Users short-height layout", () => {
  it("scrolls long account details above the fixed action area", () => {
    expect(shortHeightStart).toBeGreaterThanOrEqual(0);
    const profileCard = declarations(
      ".skuup-premium-admin-shell .skuup-users-admin-v3 .skuup-user-profile-card",
    );
    expect(profileCard).toContain("flex: 1 1 0;");
    expect(profileCard).toContain("min-block-size: 0;");
    expect(profileCard).toContain("overflow-y: auto;");

    const facts = declarations(
      ".skuup-premium-admin-shell .skuup-users-admin-v3 .skuup-user-profile-card .skuup-user-preview-facts",
    );
    expect(facts).toContain("overflow: visible;");

    const actions = declarations(
      ".skuup-premium-admin-shell .skuup-users-admin-v3 .skuup-user-preview-actions",
    );
    expect(actions).toContain("flex: 0 0 auto;");
  });
});
