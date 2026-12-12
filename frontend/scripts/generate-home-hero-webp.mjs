import { stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rawVersion = process.env.HOME_HERO_ASSET_VERSION ?? "3";
const version = Number(rawVersion);
if (!Number.isSafeInteger(version) || version <= 0 || String(version) !== rawVersion) {
  throw new Error("HOME_HERO_ASSET_VERSION doit être un entier positif sans décimale.");
}

const assetStem = `treasure-hero-integrated-shadow-v${version}`;
const assetDirectory = "../public/assets/marketing/hero";
const source = resolve(scriptDir, assetDirectory, `${assetStem}.png`);
const destination = resolve(scriptDir, assetDirectory, `${assetStem}.webp`);

const sourceMetadata = await sharp(source).metadata();
if (sourceMetadata.width !== 1740 || sourceMetadata.height !== 904 || !sourceMetadata.hasAlpha) {
  throw new Error("L’illustration source doit rester en 1740 × 904 avec canal alpha.");
}

await sharp(source)
  .webp({ quality: 75, effort: 3, alphaQuality: 100 })
  .toFile(destination);

const outputMetadata = await sharp(destination).metadata();
if (outputMetadata.width !== 1740 || outputMetadata.height !== 904 || !outputMetadata.hasAlpha) {
  throw new Error("Le WebP généré a perdu les dimensions ou la transparence approuvées.");
}

const [sourceFile, outputFile] = await Promise.all([stat(source), stat(destination)]);
console.log(
  `Hero WebP généré: ${outputFile.size} octets (source PNG ${sourceFile.size} octets), 1740 × 904, alpha conservé, qualité 75.`,
);
