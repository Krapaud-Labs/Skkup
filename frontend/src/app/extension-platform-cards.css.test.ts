import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/(dashboard)/dashboard/(viewer)/extension/page.css"), "utf8");

describe("extension platform cards", () => {
  it("centers each icon and label together without changing card styling", () => {
    expect(css).toContain(".skuup-extension-page .skuup-platform-grid article { display: inline-flex; align-items: center; gap: .25rem; white-space: nowrap; }");
  });
});
