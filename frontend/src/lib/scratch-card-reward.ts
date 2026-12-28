import type { CarteAGratter } from "@/lib/dashboard";

export type DispositionIllustrationCarte = {
  fichier: "classic" | "premium";
  largeur: number;
  hauteur: number;
  reveal: { left: number; top: number; fontSize: string; maxWidth: string };
};

const FORMAT_CARTE = { largeur: 1664, hauteur: 945 };
const FORMAT_RECOMPENSES: Record<DispositionIllustrationCarte["fichier"], DispositionIllustrationCarte["reveal"]> = {
  classic: { left: 60.306, top: 50.952, fontSize: "clamp(1.15rem, 4.7vw, 2.1rem)", maxWidth: "78%" },
  premium: { left: 60.306, top: 50.952, fontSize: "clamp(.85rem, 2.8vw, 1.35rem)", maxWidth: "27%" },
};

export function dispositionIllustrationCarteParPalier(palier: number): DispositionIllustrationCarte {
  const fichier = palier >= 14 ? "premium" : "classic";
  return {
    fichier,
    ...FORMAT_CARTE,
    reveal: FORMAT_RECOMPENSES[fichier],
  };
}

export function illustrationCarteParPalier(palier: number): string {
  const { fichier } = dispositionIllustrationCarteParPalier(palier);
  return `/assets/dashboard/rewards/scratch-ticket-${fichier}.png`;
}

export function masqueGrattageCarteParPalier(palier: number): string {
  const { fichier } = dispositionIllustrationCarteParPalier(palier);
  return `/assets/dashboard/rewards/scratch-ticket-${fichier}-foil-mask.png`;
}

/** Formate uniquement le résultat reçu du backend, jamais un gain inventé côté client. */
export function libelleGainCarte(carte: CarteAGratter, english: boolean): string {
  const type = carte.gainType?.toLowerCase();
  if (type === "scratch_card") return english ? "Scratch card" : "Carte à gratter";
  if (type === "ticket") return english ? "Draw ticket" : "Ticket de tirage";
  if (type === "rien") return english ? "No reward this time" : "Pas de gain cette fois";
  if (carte.gainMontant !== null) return `${carte.gainMontant > 0 ? "+" : ""}${carte.gainMontant} ${english ? "points" : "points"}`;
  return english ? "Reward validated" : "Gain validé";
}
