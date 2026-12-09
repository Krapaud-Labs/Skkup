import { describe, expect, test } from "vitest";
import nextConfig from "./next.config";

describe("optimisation Next Image", () => {
  test("autorise le logo officiel local du shell dashboard", () => {
    expect(nextConfig.images?.localPatterns?.map(({ pathname }) => pathname)).toContain(
      "/assets/**",
    );
  });

  test("met en cache les assets hero versionnés pendant un an", async () => {
    const headerRules = await nextConfig.headers?.();
    const expectedPaths = [
      "/assets/marketing/hero/hero-light-curves-generated-v1.webp",
      "/assets/marketing/hero/treasure-hero-integrated-shadow-v3.png",
    ];

    for (const source of expectedPaths) {
      expect(headerRules).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            source,
            headers: expect.arrayContaining([
              {
                key: "Cache-Control",
                value: "public, max-age=31536000, immutable",
              },
            ]),
          }),
        ]),
      );
    }
  });
});
