import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { dispositionIllustrationCarteParPalier, masqueGrattageCarteParPalier } from "@/lib/scratch-card-reward";

// Face intérieure de la plaque de gain mesurée dans les PNG de référence 1664 × 945.
const references = [
  { palier: 3, fichier: "classic", bounds: { left: 656, top: 370, right: 1351, bottom: 593 }, area: 153_529 },
  { palier: 14, fichier: "premium", bounds: { left: 656, top: 370, right: 1351, bottom: 593 }, area: 153_529 },
] as const;

async function lireMasque(url: string) {
  const file = resolve(process.cwd(), "public", url.replace(/^\//, ""));
  return sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}

describe("géométrie des masques des plaques Classic et Premium", () => {
  test.each(references)("le masque $fichier reste dans la face intérieure mesurée", async ({ palier, fichier, bounds, area }) => {
    const maskUrl = masqueGrattageCarteParPalier(palier);
    const { data: mask, info } = await lireMasque(maskUrl);
    expect(info.width).toBe(1664);
    expect(info.height).toBe(945);
    expect(maskUrl).toContain(`scratch-ticket-${fichier}-foil-mask.png`);

    let minX = info.width;
    let minY = info.height;
    let maxX = -1;
    let maxY = -1;
    let pixelCount = 0;
    let sumX = 0;
    let sumY = 0;
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        if (mask[(y * info.width + x) * 4 + 3] <= 16) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
        pixelCount += 1;
        sumX += x;
        sumY += y;
      }
    }

    expect({ left: minX, top: minY, right: maxX, bottom: maxY }).toEqual(bounds);
    expect(pixelCount).toBeGreaterThan(area * .99);
    expect(pixelCount).toBeLessThan(area * 1.01);

    const measuredCentre = { x: sumX / pixelCount, y: sumY / pixelCount };
    const configuredCentre = dispositionIllustrationCarteParPalier(palier).reveal;
    const configuredX = configuredCentre.left * info.width / 100;
    const configuredY = configuredCentre.top * info.height / 100;
    expect(Math.hypot(measuredCentre.x - configuredX, measuredCentre.y - configuredY)).toBeLessThan(1.5);
  });
});
