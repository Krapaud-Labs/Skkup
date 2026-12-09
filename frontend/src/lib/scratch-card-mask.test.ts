import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { dispositionIllustrationCarteParPalier, masqueGrattageCarteParPalier } from "@/lib/scratch-card-reward";

// Repères mesurés sur la limite intérieure visible des deux plaques, hors filet doré décoratif.
const references = [
  {
    palier: 3,
    fichier: "classic",
    bounds: { left: 187, top: 544, right: 1260, bottom: 811 },
    area: 282_545,
    rows: [
      { y: 550, left: 234, right: 1213 },
      { y: 580, left: 199, right: 1248 },
      { y: 620, left: 187, right: 1260 },
      { y: 680, left: 187, right: 1260 },
      { y: 740, left: 187, right: 1260 },
      { y: 780, left: 203, right: 1244 },
      { y: 800, left: 225, right: 1222 },
    ],
  },
  {
    palier: 14,
    fichier: "premium",
    bounds: { left: 145, top: 613, right: 1304, bottom: 870 },
    area: 288_769,
    rows: [
      { y: 620, left: 216, right: 1234 },
      { y: 640, left: 183, right: 1266 },
      { y: 680, left: 154, right: 1295 },
      { y: 720, left: 145, right: 1304 },
      { y: 760, left: 145, right: 1304 },
      { y: 800, left: 153, right: 1296 },
      { y: 850, left: 192, right: 1257 },
      { y: 860, left: 209, right: 1240 },
    ],
  },
] as const;

async function lireMasque(url: string) {
  const file = resolve(process.cwd(), "public", url.replace(/^\//, ""));
  return sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}

describe("géométrie des masques des plaques Classic et Premium", () => {
  test.each(references)("le masque $fichier reste dans la face intérieure mesurée", async ({ palier, fichier, bounds, area, rows }) => {
    const maskUrl = masqueGrattageCarteParPalier(palier);
    const { data: mask, info } = await lireMasque(maskUrl);
    expect(info.width).toBe(1448);
    expect(info.height).toBe(1086);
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

    for (const row of rows) {
      const xs: number[] = [];
      for (let x = 0; x < info.width; x += 1) {
        if (mask[(row.y * info.width + x) * 4 + 3] > 16) xs.push(x);
      }
      expect(Math.abs(Math.min(...xs) - row.left)).toBeLessThanOrEqual(2);
      expect(Math.abs(Math.max(...xs) - row.right)).toBeLessThanOrEqual(2);
    }

    const measuredCentre = { x: sumX / pixelCount, y: sumY / pixelCount };
    const configuredCentre = dispositionIllustrationCarteParPalier(palier).reveal;
    const configuredX = configuredCentre.left * info.width / 100;
    const configuredY = configuredCentre.top * info.height / 100;
    expect(Math.hypot(measuredCentre.x - configuredX, measuredCentre.y - configuredY)).toBeLessThan(1.5);
  });
});
