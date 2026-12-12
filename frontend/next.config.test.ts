import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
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
      "/assets/marketing/hero/treasure-hero-integrated-shadow-v3.webp",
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

  test("sert le coffre hero statique en WebP avec l’alpha et les dimensions approuvées", async () => {
    const heroPath = resolve(
      process.cwd(),
      "public/assets/marketing/hero/treasure-hero-integrated-shadow-v3.webp",
    );
    const image = await readFile(heroPath);
    const width = 1 + image[24] + (image[25] << 8) + (image[26] << 16);
    const height = 1 + image[27] + (image[28] << 8) + (image[29] << 16);
    const hasAlpha = (image[20] & 0b0001_0000) !== 0;

    expect(image.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(image.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(image.subarray(12, 16).toString("ascii")).toBe("VP8X");
    expect({ width, height, hasAlpha }).toEqual({ width: 1740, height: 904, hasAlpha: true });
    const { size } = await stat(heroPath);
    expect(size).toBeLessThan(70_000);
  });
});
