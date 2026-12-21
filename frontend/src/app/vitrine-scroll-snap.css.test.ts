import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/storefront.css"), "utf8");

describe("home page scroll snapping", () => {
  it("snaps the root viewport only when the homepage is rendered", () => {
    expect(css).toMatch(/html:has\(main\.skuup-homepage\)\s*\{[^}]*scroll-snap-type:\s*y mandatory;[^}]*scroll-behavior:\s*smooth;[^}]*scroll-padding-block:\s*0;/);
    expect(css).toMatch(/\.skuup-vitrine:is\(\.skuup-homepage,\s*\.skuup-partners-public-page\)\s*\{[^}]*overflow-x:\s*clip;[^}]*overflow-y:\s*visible;/);
    expect(css).not.toMatch(/html:has\(main\.skuup-partners-public-page\)\s*\{[^}]*scroll-snap-type:/);
    expect(css).toMatch(/\.skuup-homepage,\s*\.skuup-partners-public-page\s*\{[^}]*--shell-background:/);
    expect(css).toMatch(/@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?html:has\(main\.skuup-homepage\)\s*\{[^}]*scroll-behavior:\s*auto;/);
  });

  it("uses full viewport stops while allowing tall sections to grow naturally", () => {
    expect(css).toMatch(/\.skuup-homepage \.skuup-home-snap-section\s*\{[^}]*min-block-size:\s*100svh;[^}]*scroll-snap-align:\s*start;[^}]*scroll-snap-stop:\s*always;/);
    expect(css).not.toContain(".skuup-homepage .skuup-home-snap-section { height: 100vh;");
    expect(css).toContain(".skuup-homepage #lots { padding-block-start: clamp(.5rem, 1svh, .75rem); }");
    expect(css).toContain(".skuup-homepage #fonctionnement { padding-block-end: 0; }");
    expect(css).toMatch(/\.skuup-homepage #fonctionnement > \.skuup-reveal\s*\{[^}]*align-content:\s*stretch;[^}]*grid-template-rows:\s*minmax\(0, 1fr\) auto minmax\(0, \.75fr\) auto auto;/);
    expect(css).toMatch(/\.skuup-homepage #fonctionnement > \.skuup-reveal > :first-child\s*\{[^}]*grid-row:\s*2;/);
    expect(css).toMatch(/\.skuup-homepage #fonctionnement > \.skuup-reveal > #engagement\s*\{[^}]*grid-row:\s*4;/);
    expect(css).toMatch(/\.skuup-homepage #fonctionnement > \.skuup-reveal > footer\s*\{[^}]*grid-row:\s*5;/);
  });

  it("adds vertical spacing between lots and steps groups without resizing their cards", () => {
    expect(css).toMatch(/\.skuup-homepage #lots \.skuup-home-trust-grid\s*\{[^}]*margin-block:\s*clamp\(2\.5rem, 5svh, 4rem\) clamp\(2rem, 3svh, 3rem\);/);
    expect(css).toMatch(/\.skuup-homepage #fonctionnement \.skuup-home-steps-grid\s*\{[^}]*margin-block:\s*clamp\(2\.25rem, 3\.6svh, 3rem\) clamp\(2\.25rem, 3svh, 3rem\);/);
    expect(css).not.toContain(".skuup-homepage #lots .skuup-home-trust-grid > .skuup-lot { min-block-size:");
    expect(css).not.toContain(".skuup-homepage #lots .skuup-stats .skuup-stat { min-block-size:");
    expect(css).not.toContain(".skuup-homepage #fonctionnement .skuup-home-steps-grid > .skuup-step { display: flex;");
    expect(css).not.toContain(".skuup-homepage #fonctionnement .skuup-home-steps-grid .skuup-step-media { flex:");
    expect(css).not.toContain(".skuup-homepage #fonctionnement .skuup-home-steps-grid .skuup-step-content { flex:");
  });

  it("uses more of a 1920px desktop canvas without changing mobile rules or card order", () => {
    expect(css).toContain("@media (min-width: 1600px)");
    expect(css).toContain("width: min(calc(100% - 6rem), 100rem);");
    expect(css).toContain(".skuup-homepage #lots .skuup-stats { width: 100%; max-width: none; }");
    expect(css).toContain(".skuup-homepage #engagement > .max-w-5xl { width: 100%; max-width: none; }");
    expect(css).toContain(".skuup-homepage #fonctionnement > .skuup-reveal { grid-template-rows: minmax(0, .35fr) auto minmax(0, .35fr) auto auto; }");
    expect(css).toContain(".skuup-step-media { position: relative; aspect-ratio: 16 / 10;");
    expect(css).toContain("@media (max-width: 640px)");
    expect(css).toContain(".skuup-hero-treasure { width: 100%; min-height: 0;");
  });

  it("keeps the original halo intensity and ends the radial just below the hero image", () => {
    expect(css).toContain("radial-gradient(ellipse 28rem 16rem at 66% 48%, rgb(117 30 255 / .28), transparent 100%)");
    expect(css).toContain("radial-gradient(ellipse 24rem 9.5rem at 50% 72%, rgb(117 30 255 / .28), transparent 100%)");
    expect(css).toContain("width:min(72%,27rem); aspect-ratio:1.55; transform:translate(-50%,-50%) scale(.88)");
    expect(css).toContain("rgb(217 70 239 / .48) 0%, rgb(139 92 246 / .3) 38%, rgb(139 92 246 / .1) 58%");
    expect(css).toContain("opacity:.12; pointer-events:none; animation:skuup-gift-reveal-glow 5.5s ease-in-out infinite;");
    expect(css).toContain("0%, 100% { opacity:.12; transform:translate(-50%,-50%) scale(.88); }");
    expect(css).toContain("30%, 48% { opacity:.48; transform:translate(-50%,-50%) scale(1.08); }");
    expect(css).toContain("76% { opacity:.2; transform:translate(-50%,-50%) scale(1.18); }");
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit > img\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*1;[^}]*scale:\s*1\.04;/);
    expect(css).toMatch(/\.skuup-hero \.skuup-prize-orbit::before\s*\{[^}]*animation:\s*none;[^}]*opacity:\s*\.18;[^}]*transform:\s*translate\(-50%,-50%\) scale\(1\);/);
  });
});
