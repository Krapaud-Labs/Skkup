import type { CarteAGratter } from "@/lib/dashboard";

export type ZoneGrattage = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type DispositionIllustrationCarte = {
  fichier: "classic" | "premium";
  largeur: number;
  hauteur: number;
  zone: ZoneGrattage;
  reveal: { left: number; top: number; fontSize: string };
};

const ZONE_GRATTAGE: ZoneGrattage = { left: 11, top: 48, width: 78, height: 28 };
const FORMAT_CARTE = { largeur: 1448, hauteur: 1086 };

export function dispositionIllustrationCarteParPalier(palier: number): DispositionIllustrationCarte {
  return {
    fichier: palier >= 14 ? "premium" : "classic",
    ...FORMAT_CARTE,
    zone: ZONE_GRATTAGE,
    reveal: { left: 50, top: 62, fontSize: "clamp(1.15rem, 4.7vw, 2.1rem)" },
  };
}

export function illustrationCarteParPalier(palier: number): string {
  const { fichier } = dispositionIllustrationCarteParPalier(palier);
  return `/assets/dashboard/rewards/scratch-ticket-${fichier}.png`;
}

/** Formate uniquement le résultat reçu du backend, jamais un gain inventé côté client. */
export function libelleGainCarte(carte: CarteAGratter, english: boolean): string {
  const type = carte.gainType?.toLowerCase();
  if (type === "ticket") return english ? "Draw ticket" : "Ticket de tirage";
  if (type === "rien") return english ? "No reward this time" : "Pas de gain cette fois";
  if (carte.gainMontant !== null) return `${carte.gainMontant > 0 ? "+" : ""}${carte.gainMontant} ${english ? "points" : "points"}`;
  return english ? "Reward validated" : "Gain validé";
}
