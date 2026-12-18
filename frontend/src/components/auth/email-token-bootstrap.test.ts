import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { EMAIL_TOKEN_BOOTSTRAP } from "./email-token-bootstrap";

describe("protection des jetons de lien email", () => {
  afterEach(() => {
    delete (window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__;
    window.history.replaceState(window.history.state, "", "/");
  });

  test("retire le fragment avant l'hydratation sur les routes de jeton email", () => {
    const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).toContain('strategy="beforeInteractive"');
    expect(layout).toContain("EMAIL_TOKEN_BOOTSTRAP");
    expect(EMAIL_TOKEN_BOOTSTRAP).toContain('path !== "/verifier-email" && path !== "/reinitialiser-mot-de-passe" && path !== "/confirmer-changement-email" && path !== "/connexion"');
    expect(EMAIL_TOKEN_BOOTSTRAP).toContain("window.history.replaceState");
    expect(EMAIL_TOKEN_BOOTSTRAP.indexOf("window.history.replaceState")).toBeGreaterThan(0);
  });

  test("capture le fragment sur la route de reset, puis le retire avant la redirection", () => {
    window.history.replaceState(window.history.state, "", "/reinitialiser-mot-de-passe?source=mail#token=fixture-only");

    new Function(EMAIL_TOKEN_BOOTSTRAP)();

    expect((window as Window & { __SKKUP_EMAIL_LIFECYCLE_TOKEN__?: string }).__SKKUP_EMAIL_LIFECYCLE_TOKEN__).toBe("fixture-only");
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/reinitialiser-mot-de-passe?source=mail");
  });
});
