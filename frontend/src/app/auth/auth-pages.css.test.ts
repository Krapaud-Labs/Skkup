import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const authCss = readFileSync(resolve(process.cwd(), "src/app/auth/auth-pages.css"), "utf8");
const globalCss = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const publicRulesComponent = readFileSync(resolve(process.cwd(), "src/components/legal/ReglementVitrineModal.tsx"), "utf8");
const registrationFormComponent = readFileSync(resolve(process.cwd(), "src/components/auth/FormulaireAuth.tsx"), "utf8");

test("scopes the compact vitrine reset styles to its intercepted dialog", () => {
  const resetDialogStyles = authCss.match(/\.skuup-vitrine\.skuup-vitrine--dialog-reset \{([^}]*)\}/)?.[1] ?? "";
  expect(resetDialogStyles).toContain("min-height: 0");
  expect(resetDialogStyles).toContain("height: auto");
  expect(resetDialogStyles).toContain("overflow: visible");
  expect(authCss).not.toContain(".skuup-vitrine { min-height: 0");
  expect(authCss).toContain(".skuup-mail-page--dialog-reset { align-items: flex-start; padding-block: 1rem; }");
});

test("only the registration rules document removes its inner violet panel background", () => {
  expect(authCss).toContain(".skuup-auth-rules-dialog .skuup-auth-rules-scroll .skuup-vitrine-rules-content { background: transparent; }");
  expect(registrationFormComponent).toContain('skuup-public-modal skuup-auth-rules-dialog flex');
  expect(registrationFormComponent).toContain('className="skuup-auth-rules-scroll skuup-violet-scrollbar');
  expect(publicRulesComponent).toContain("rounded-2xl bg-violet-950/25");
  expect(publicRulesComponent).toContain("skuup-vitrine-rules-content");
});

test("les dialogues Public et Auth utilisent les tokens partagés d’overlay et de viewport", () => {
  expect(globalCss).toContain("background: var(--dashboard-modal-overlay-surface)");
  expect(globalCss).toContain("backdrop-filter: blur(var(--dashboard-modal-overlay-blur))");
  expect(authCss).toContain("max-block-size: var(--dashboard-modal-max-block-size)");
  expect(authCss).toContain(".skuup-auth-popup-backdrop");
  expect(globalCss).toContain(".skuup-public-modal-backdrop");
  expect(globalCss).toContain("padding: var(--dashboard-modal-viewport-inset)");
  expect(registrationFormComponent).toContain('className="skuup-public-modal-backdrop"');
  expect(registrationFormComponent).toContain('className="skuup-public-modal skuup-auth-rules-dialog');
});

test("registration rules actions use the scoped transparent neon button treatment", () => {
  const rulesDialogStyles = authCss.match(/\.skuup-auth-rules-dialog \.skuup-auth-rules-action \{([^}]*)\}/)?.[1] ?? "";
  expect(registrationFormComponent).toContain("skuup-auth-rules-action--close");
  expect(registrationFormComponent).toContain('className="skuup-auth-rules-action mt-4 w-full');
  expect(registrationFormComponent).toContain('className="skuup-auth-rules-action mt-3 w-full');
  expect(rulesDialogStyles).toContain("background: transparent");
  expect(authCss).toContain(".skuup-auth-rules-action:hover:not(:disabled)");
  expect(authCss).toContain(".skuup-auth-rules-action:active:not(:disabled)");
  expect(authCss).toContain(".skuup-auth-rules-action:focus-visible");
});

test("keeps the legal reader flexible on short registration viewports", () => {
  expect(registrationFormComponent).not.toContain('className="min-h-[34rem]"');
  expect(registrationFormComponent).toContain('className="skuup-auth-rules-footer');
  expect(registrationFormComponent).toContain('focus({ preventScroll: true })');
  expect(authCss).toContain("@media (max-width: 700px) and (max-height: 420px)");
  expect(authCss).toContain(".skuup-auth-rules-dialog .skuup-auth-rules-scroll {\n    flex: 1 1 0;\n    min-block-size: 0;");
  expect(authCss).toContain(".skuup-auth-rules-dialog .skuup-auth-rules-footer {\n    flex: 0 0 auto;");
  expect(authCss).toContain("block-size: calc(100dvh - 1rem);");
});

test("the post-consent registration submit uses the dashboard neon button treatment", () => {
  const submitStyles = authCss.match(/\.skuup-auth-card--inscription \.skuup-auth-submit \{([^}]*)\}/)?.[1] ?? "";
  expect(registrationFormComponent).toContain('mode === "inscription" ? "skuup-auth-submit" : ""');
  expect(submitStyles).toContain("background: transparent");
  expect(submitStyles).toContain("background-image: none");
  expect(authCss).toContain(".skuup-auth-card--inscription .skuup-auth-submit:hover:not(:disabled)");
  expect(authCss).toContain(".skuup-auth-card--inscription .skuup-auth-submit:active:not(:disabled)");
  expect(authCss).toContain(".skuup-auth-card--inscription .skuup-auth-submit:disabled");
  expect(authCss).toContain(".skuup-auth-card--inscription .skuup-auth-submit:focus-visible");
});

test("connexion et inscription réutilisent le fond brique existant avec un voile de contraste", () => {
  expect(authCss).toContain('.skuup-vitrine:has(.skuup-auth-page-layout)');
  expect(authCss).toContain('url("/assets/marketing/backgrounds/vitrine-neon-brick.webp?v=5b01c7e4")');
  expect(authCss).toContain('linear-gradient(rgb(8 6 26 / .58), rgb(8 6 26 / .58))');
  expect(authCss).toContain('background-size: auto, auto, cover;');
});

describe("auth desktop layout", () => {
  test("enlarges the two-column login composition only on wide desktop", () => {
    expect(authCss).toContain("@media (min-width: 1600px)");
    expect(authCss).toContain(".skuup-auth-page-layout--connexion");
    expect(authCss).toContain("grid-template-columns: minmax(0, 48.6rem) 37.8rem");
    expect(authCss).toContain("transform: scale(1.35)");
  });

  test("expands the registration composition on wide desktop without changing its order", () => {
    expect(authCss).toContain(".skuup-auth-page-layout--inscription {");
    expect(authCss).toContain("max-width: 96rem");
    expect(authCss).toContain("grid-template-columns: minmax(0, 48.6rem) 37.8rem");
    expect(authCss).toContain(".skuup-auth-page-layout--inscription > .skuup-auth-intro");
    expect(authCss).toContain(".skuup-auth-page-layout--inscription > .skuup-auth-card--inscription");
    const registrationCardRule = authCss.match(/\.skuup-auth-page-layout--inscription > \.skuup-auth-card--inscription \{([^}]*)\}/)?.[1] ?? "";
    expect(registrationCardRule).toContain("width: 100%");
    expect(registrationCardRule).toContain("max-width: 37.8rem");
    expect(registrationCardRule).not.toContain("transform");
  });

  test("gives the registration rules dialog a spaced two-column contents list", () => {
    expect(authCss).toContain(".skuup-auth-rules-dialog");
    expect(authCss).toContain("height: min(94vh, 64rem)");
    expect(authCss).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(authCss).toContain("gap: .55rem .75rem");
    expect(authCss).toContain(".skuup-auth-rules-scroll .skuup-reglement-article-list > button");
  });

  test("separates the previous, current and next article controls", () => {
    expect(authCss).toContain(".skuup-auth-rules-scroll .skuup-reglement-pagination {");
    expect(authCss).toContain("justify-content: space-between");
    expect(authCss).toContain("gap: 1rem");
  });
});
