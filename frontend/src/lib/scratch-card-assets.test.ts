import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { dispositionIllustrationCarteParPalier, illustrationCarteParPalier, masqueGrattageCarteParPalier } from "@/lib/scratch-card-reward";

describe("assets Classic/Premium des cartes à gratter", () => {
  test("conserve le ratio et les dimensions natives des deux références", () => {
    expect(dispositionIllustrationCarteParPalier(3)).toMatchObject({ largeur: 1664, hauteur: 945 });
    expect(dispositionIllustrationCarteParPalier(14)).toMatchObject({ largeur: 1664, hauteur: 945 });
  });
  test.each([
    [3, "classic"],
    [7, "classic"],
    [14, "premium"],
    [30, "premium"],
    [51, "premium"],
  ] as const)("associe le palier %i à l'asset %s", (palier, asset) => {
    const chemin = `/assets/dashboard/rewards/scratch-ticket-${asset}.png`;
    const disposition = dispositionIllustrationCarteParPalier(palier);
    expect(disposition.fichier).toBe(asset);
    expect(illustrationCarteParPalier(palier)).toBe(chemin);
    expect(existsSync(resolve(process.cwd(), `public${chemin}`))).toBe(true);
    expect(existsSync(resolve(process.cwd(), `public${masqueGrattageCarteParPalier(palier)}`))).toBe(true);
    expect(disposition).toMatchObject({ largeur: 1664, hauteur: 945 });
  });
});
