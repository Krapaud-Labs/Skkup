import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { EMAIL_TOKEN_BOOTSTRAP } from "./email-token-bootstrap";

describe("protection des jetons de lien email", () => {
  test("retire le fragment avant l'hydratation sur les routes de jeton email", () => {
    const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).toContain('strategy="beforeInteractive"');
    expect(layout).toContain("EMAIL_TOKEN_BOOTSTRAP");
    expect(EMAIL_TOKEN_BOOTSTRAP).toContain('path !== "/verifier-email" && path !== "/reinitialiser-mot-de-passe" && path !== "/confirmer-changement-email"');
    expect(EMAIL_TOKEN_BOOTSTRAP).toContain("window.history.replaceState");
    expect(EMAIL_TOKEN_BOOTSTRAP.indexOf("window.history.replaceState")).toBeGreaterThan(0);
  });
});
