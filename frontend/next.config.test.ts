import { describe, expect, test } from "vitest";
import nextConfig from "./next.config";

describe("optimisation Next Image", () => {
  test("autorise le logo officiel local du shell dashboard", () => {
    expect(nextConfig.images?.localPatterns?.map(({ pathname }) => pathname)).toContain(
      "/assets/**",
    );
  });
});
