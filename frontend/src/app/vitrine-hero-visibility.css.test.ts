import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/storefront.css"), "utf8");

describe("vitrine hero image presence", () => {
  it("keeps the image stable and places a pulsing glow behind the open gift", () => {
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit > img\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*1;[^}]*scale:\s*1\.04;/s);
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit::before\s*\{[^}]*position:\s*absolute;[^}]*z-index:\s*0;[^}]*top:\s*59%;[^}]*left:\s*50%;[^}]*width:\s*min\(72%,\s*27rem\);/s);
    expect(css).toContain("animation:skuup-gift-reveal-glow 5.5s ease-in-out infinite;");
    expect(css).toContain("30%, 48% { opacity:.48; transform:translate(-50%,-50%) scale(1.08); }");
    expect(css).toContain("76% { opacity:.2; transform:translate(-50%,-50%) scale(1.18); }");
  });

  it("stops the glow pulse for reduced-motion while retaining the resting image scale", () => {
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit > img\s*\{\s*animation:\s*none;/s);
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit::before\s*\{[^}]*animation:\s*none;[^}]*opacity:\s*\.18;[^}]*transform:\s*translate\(-50%,-50%\) scale\(1\);/s);
    expect(css).toContain("scale:1.04");
  });

  it("preserves the previous mobile orbit scale", () => {
    expect(css).toMatch(/\.skuup-prize-orbit\s*\{[^}]*min-height:\s*18rem;[^}]*transform:\s*scale\(\.85\);/s);
  });

  it("lets hero artwork overflow into the following section and aligns the lower curve root", () => {
    expect(css).toMatch(/\.skuup-home-intro\s*>\s*\.skuup-home-hero-artwork\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0 0 auto;[^}]*height:\s*100svh;[^}]*overflow:\s*visible;/s);
    expect(css).toMatch(/\.skuup-home-hero-treasure\s*\{[^}]*left:\s*calc\(48\.05% \+ 40px\);[^}]*top:\s*-2\.2%;[^}]*z-index:\s*2;[^}]*width:\s*78\.74%;/s);
    expect(css).toMatch(/\.skuup-home-hero-curve-lower\s*\{[^}]*left:\s*calc\(19% \+ 40px\);[^}]*top:\s*46\.6%;[^}]*width:\s*50\.3%;[^}]*height:\s*60\.4% !important;/s);
    expect(css).toContain(".skuup-home-hero-treasure { left: calc(48.05% - 37.42vw + 2.299vw); top: -2.2%; width: 78.74%; }");
    expect(css).toContain(".skuup-home-hero-curve-lower { left: calc(15.9% - 37.42vw + 2.299vw); }");
    expect(css).not.toContain("mask-image: linear-gradient(to bottom");
    expect(css).not.toContain("-webkit-mask-image: linear-gradient(to bottom");
  });

  it("adds restrained violet and warm edge glows to the existing hero PNGs", () => {
    expect(css).toMatch(/\.skuup-home-hero-curve-upper\s*\{[^}]*left:\s*50\.3%;[^}]*filter:\s*brightness\(1\.12\) saturate\(1\.15\) hue-rotate\(8deg\)[^}]*drop-shadow\(0 0 7px rgb\(255 70 238 \/ \.24\)\);/s);
    expect(css).toMatch(/\.skuup-home-hero-curve-lower\s*\{[^}]*left:\s*calc\(19% \+ 40px\);[^}]*top:\s*46\.6%;[^}]*filter:\s*brightness\(1\.15\) saturate\(1\.22\) hue-rotate\(8deg\)[^}]*drop-shadow\(0 0 8px rgb\(255 70 232 \/ \.28\)\);/s);
    expect(css).toMatch(/\.skuup-home-hero-treasure\s*\{[^}]*left:\s*calc\(48\.05% \+ 40px\);[^}]*transform:\s*scaleX\(1\.18\) scaleY\(1\.02\);[^}]*filter:\s*brightness\(1\.04\) saturate\(1\.06\) drop-shadow\(0 0 2px rgb\(255 205 118 \/ \.18\)\);/s);
  });
});
