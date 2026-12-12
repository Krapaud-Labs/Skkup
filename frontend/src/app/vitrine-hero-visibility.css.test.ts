import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/storefront.css"), "utf8");
const homePage = readFileSync(resolve(process.cwd(), "src/app/page.tsx"), "utf8");

describe("vitrine hero image presence", () => {
  it("keeps the image stable and places a pulsing glow behind the open gift", () => {
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit > img\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*1;[^}]*scale:\s*1\.04;/);
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit::before\s*\{[^}]*position:\s*absolute;[^}]*z-index:\s*0;[^}]*top:\s*59%;[^}]*left:\s*50%;[^}]*width:\s*min\(72%,\s*27rem\);/);
    expect(css).toContain("animation:skuup-gift-reveal-glow 5.5s ease-in-out infinite;");
    expect(css).toContain("30%, 48% { opacity:.48; transform:translate(-50%,-50%) scale(1.08); }");
    expect(css).toContain("76% { opacity:.2; transform:translate(-50%,-50%) scale(1.18); }");
  });

  it("stops the glow pulse for reduced-motion while retaining the resting image scale", () => {
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit > img\s*\{\s*animation:\s*none;/);
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit::before\s*\{[^}]*animation:\s*none;[^}]*opacity:\s*\.18;[^}]*transform:\s*translate\(-50%,-50%\) scale\(1\);/);
    expect(css).toContain("scale:1.04");
  });

  it("preserves the previous mobile orbit scale", () => {
    expect(css).toMatch(/\.skuup-prize-orbit\s*\{[^}]*min-height:\s*18rem;[^}]*transform:\s*scale\(\.85\);/);
  });

  it("keeps the decorative hero layers in an overflowing responsive artboard", () => {
    expect(homePage).toContain('src="/assets/marketing/hero/hero-light-curves-generated-v1.webp"');
    expect(homePage).toContain('src="/assets/marketing/hero/treasure-hero-integrated-shadow-v3.webp"');
    expect(css).toMatch(/\.skuup-home-intro > \.skuup-home-hero-artwork \{[^}]*position: absolute;[^}]*height: 100svh;[^}]*overflow: visible;[^}]*pointer-events: none;/);
    expect(css).toMatch(/\.skuup-home-hero-artboard \{[^}]*bottom: 0;[^}]*left: 50%;[^}]*aspect-ratio: 1740 \/ 904;[^}]*overflow: visible;/);
    expect(css).toMatch(/\.skuup-home-hero-curves \{[^}]*z-index: 1;[^}]*pointer-events: none;/);
    expect(css).toMatch(/\.skuup-home-hero-treasure \{ left: 0; top: 0; z-index: 2; width: 100%; height: auto; filter: none; \}/);
    expect(css).toContain(".skuup-home-hero-treasure { left: 0; top: 0; width: 100%; }");
  });

  it("uses the provided glow artwork without adding CSS filters to the composite layers", () => {
    expect(homePage).toContain("hero-light-curves-generated-v1.webp");
    expect(homePage).toContain("treasure-hero-integrated-shadow-v3.webp");
    expect(css).toMatch(/\.skuup-home-hero-curves \{[^}]*z-index: 1;[^}]*width: 100%;[^}]*height: auto;/);
    expect(css).toMatch(/\.skuup-home-hero-treasure \{[^}]*z-index: 2;[^}]*filter: none;/);
    expect(css).not.toContain(".skuup-home-hero-curve-upper");
    expect(css).not.toContain(".skuup-home-hero-curve-lower");
  });
});
