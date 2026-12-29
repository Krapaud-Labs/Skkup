import { requeteApi } from "@/lib/api";

export type StatutTirage = "OUVERT" | "CLOTURE" | "EN_ATTENTE_BEACON" | "RONDE_MANQUEE" | "TIRE";

export interface LotTirage {
  id: string;
  nom: string;
  valeurEstimee: number | null;
  quantite: number;
  fournisseur: string | null;
  imageUrl?: string | null;
}

export interface Tirage {
  id: string;
  titre: string;
  description: string | null;
  dateOuverture: string;
  dateTirage: string;
  statut: StatutTirage;
  resultatPublieAt: string | null;
  randomnessProtocolVersion?: string | null;
  drandChainHash?: string | null;
  drandRound?: string | null;
  drandScheduledAt?: string | null;
  participantsFrozenAt?: string | null;
  empreinteParticipants?: string | null;
  nombreParticipants?: number | null;
  drawAlgorithmVersion?: string | null;
  lots: LotTirage[];
  ticketsDistribues: number;
}

export interface ResultatTirage {
  id: string;
  gagnants: Array<{
    lotId: string;
    lotNom: string;
    ticketId: string;
    pseudo: string | null;
  }>;
}

export function listerTirages(): Promise<Tirage[]> {
  return requeteApi<Tirage[]>("/raffles");
}

export function recupererResultat(id: string): Promise<ResultatTirage> {
  return requeteApi<ResultatTirage>(`/raffles/${encodeURIComponent(id)}/result`);
}
