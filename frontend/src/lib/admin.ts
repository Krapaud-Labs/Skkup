import { fetchAuthentifie } from "./auth";

export interface AdminDashboardSummary {
  counts: { users: number; activeUsers: number; openRaffles: number; totalRaffles?: number; availableLots: number; totalLots?: number; activeAnnouncements: number; totalAnnouncements?: number; openFraudFlags: number; totalFraudFlags?: number };
  recentActivity: Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: string; actor: { id: string; pseudo: string } | null }>;
  raffles: Array<{ id: string; titre: string; description: string; dateTirage: string; statut: string; _count: { tickets: number } }>;
  lots: Array<{ id: string; nom: string; quantite: number; valeurEstimee: string; imageUrl?: string | null; raffle: { titre: string } }>;
  announcements: Array<{ id: string; titre: string; texte: string; actif: boolean; debutAt: string | null; finAt: string | null }>;
  fraudFlags: Array<{ id: string; type: string; createdAt: string; user: { pseudo: string } }>;
}

export function recupererResumeDashboardAdmin(): Promise<AdminDashboardSummary> {
  return fetchAuthentifie<AdminDashboardSummary>("/admin/dashboard/summary");
}

export interface SponsorAdmin {
  id: string;
  nom: string;
  logoUrl: string | null;
  siteUrl: string | null;
  actif: boolean;
  publie: boolean;
  _count: { lots: number };
}

export type StatutSignalement = "OUVERTE" | "EXAMINEE" | "IGNOREE";

export interface SignalementAdmin {
  id: string;
  type: string;
  details: string;
  statut: StatutSignalement;
  createdAt: string;
  user: { id: string; pseudo: string; email: string; role?: string; actif?: boolean; createdAt?: string };
  watchSession: {
    id: string;
    platform: string;
    streamExternalId: string;
    statut: string;
  } | null;
}

export interface DetailSignalementAdmin extends SignalementAdmin {
  audit: Array<{ id: string; action: string; metadata: Record<string, unknown>; createdAt: string; actor: { pseudo: string; email: string } }>;
}

export function listerSponsors(): Promise<SponsorAdmin[]> {
  return fetchAuthentifie<SponsorAdmin[]>("/admin/sponsors");
}

export interface LotAdmin {
  id: string;
  raffleId: string;
  nom: string;
  valeurEstimee: string;
  quantite: number;
  fournisseur: string;
  imageUrl: string | null;
  sponsorId: string | null;
  raffle: { id: string; titre: string; statut: string };
  sponsor: { id: string; nom: string } | null;
  _count: { winners: number };
}

export interface LotAdminInput {
  raffleId: string;
  nom: string;
  valeurEstimee: string;
  quantite: number;
  fournisseur: string;
  sponsorId?: string;
  imageUrl?: string;
}

export type LotAdminUpdate = Partial<Omit<LotAdminInput, "raffleId">>;

export function listerLotsAdmin(search?: string): Promise<LotAdmin[]> {
  const query = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return fetchAuthentifie<LotAdmin[]>(`/admin/lots${query}`);
}

export function creerLotAdmin(dto: LotAdminInput): Promise<LotAdmin> {
  return fetchAuthentifie<LotAdmin>("/admin/lots", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });
}

export function modifierLotAdmin(id: string, dto: LotAdminUpdate): Promise<LotAdmin> {
  return fetchAuthentifie<LotAdmin>(`/admin/lots/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });
}

export function supprimerLotAdmin(id: string): Promise<{ id: string; deleted: true }> {
  return fetchAuthentifie<{ id: string; deleted: true }>(`/admin/lots/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export interface UtilisateurAdmin {
  id: string;
  pseudo: string;
  email: string;
  role: "VIEWER" | "ADMIN";
  actif: boolean;
  soldePoints: number;
  streakActuel: number;
  createdAt: string;
  _count: { raffleTickets: number; scratchCards: number; watchSessions: number };
}

export interface ResumeUtilisateursAdmin {
  total: number;
  actifs: number;
  desactives: number;
  nouveaux7Jours: number;
}

export function recupererResumeUtilisateursAdmin(): Promise<ResumeUtilisateursAdmin> {
  return fetchAuthentifie<ResumeUtilisateursAdmin>("/admin/users/summary");
}

export function listerUtilisateursAdmin(search?: string): Promise<UtilisateurAdmin[]> {
  const query = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return fetchAuthentifie<UtilisateurAdmin[]>(`/admin/users${query}`);
}

export function modifierStatutUtilisateurAdmin(id: string, actif: boolean): Promise<Pick<UtilisateurAdmin, "id" | "pseudo" | "role" | "actif">> {
  return fetchAuthentifie<Pick<UtilisateurAdmin, "id" | "pseudo" | "role" | "actif">>(`/admin/users/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actif }),
  });
}

export function creerSponsor(nom: string, logoUrl?: string, siteUrl?: string): Promise<SponsorAdmin> {
  return fetchAuthentifie<SponsorAdmin>("/admin/sponsors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nom, ...(logoUrl ? { logoUrl } : {}), ...(siteUrl ? { siteUrl } : {}) }),
  });
}

export function modifierSponsor(id: string, changes: Partial<Pick<SponsorAdmin, "nom" | "logoUrl" | "siteUrl" | "actif" | "publie">>): Promise<SponsorAdmin> {
  return fetchAuthentifie<SponsorAdmin>(`/admin/sponsors/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

export function supprimerSponsor(id: string): Promise<{ id: string; deleted: true; lotsDetached: number }> {
  return fetchAuthentifie<{ id: string; deleted: true; lotsDetached: number }>(`/admin/sponsors/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}


export function listerSignalements(): Promise<SignalementAdmin[]> {
  return fetchAuthentifie<SignalementAdmin[]>("/admin/fraud/flags");
}

export function detailSignalement(id: string): Promise<DetailSignalementAdmin> {
  return fetchAuthentifie<DetailSignalementAdmin>(`/admin/fraud/flags/${encodeURIComponent(id)}`);
}

export function modifierSignalement(
  id: string,
  statut: StatutSignalement,
  note?: string,
): Promise<SignalementAdmin> {
  return fetchAuthentifie<SignalementAdmin>(`/admin/fraud/flags/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ statut, ...(note?.trim() ? { note: note.trim() } : {}) }),
  });
}

export interface TirageAdminInput {
  titre: string;
  description: string;
  dateOuverture: string;
  dateTirage: string;
  lots: Array<{
    nom: string;
    valeurEstimee: string;
    quantite: number;
    fournisseur: string;
    sponsorId?: string;
    imageUrl?: string;
  }>;
}

export function creerAnnonce(titre: string, texte: string, dates?: { debutAt?: string; finAt?: string }): Promise<AnnonceAdmin> {
  return fetchAuthentifie<AnnonceAdmin>("/admin/announcements", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ titre, texte, ...dates }),
  });
}

export interface AnnonceAdmin {
  id: string;
  titre: string;
  texte: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  /** Alias de compatibilité renvoyé par le backend. */
  actif: boolean;
  debutAt: string | null;
  finAt: string | null;
  createdAt: string;
}

export function listerAnnonces(): Promise<AnnonceAdmin[]> {
  return fetchAuthentifie<AnnonceAdmin[]>("/admin/announcements");
}

export function modifierAnnonce(id: string, data: Partial<Pick<AnnonceAdmin, "titre" | "texte" | "debutAt" | "finAt">>): Promise<AnnonceAdmin> {
  return fetchAuthentifie<AnnonceAdmin>(`/admin/announcements/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function publierAnnonce(id: string): Promise<AnnonceAdmin> {
  return fetchAuthentifie<AnnonceAdmin>(`/admin/announcements/${encodeURIComponent(id)}/publish`, { method: "POST" });
}

export function archiverAnnonce(id: string) {
  return fetchAuthentifie<AnnonceAdmin>(`/admin/announcements/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export interface EvenementAnnonceAdmin {
  id: string;
  action: string;
  metadata: Record<string, unknown>;
  actorId: string;
  actor?: { pseudo: string; email?: string };
  createdAt: string;
}

export function historiqueAnnonce(id: string): Promise<EvenementAnnonceAdmin[]> {
  return fetchAuthentifie<EvenementAnnonceAdmin[]>(`/admin/announcements/${encodeURIComponent(id)}/history`);
}

export function restaurerAnnonce(id: string, eventId: string) {
  return fetchAuthentifie<AnnonceAdmin>(`/admin/announcements/${encodeURIComponent(id)}/restore/${encodeURIComponent(eventId)}`, { method: "POST" });
}

export function creerTirage(dto: TirageAdminInput) {
  return fetchAuthentifie("/admin/raffles", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });
}

export interface TirageAdmin {
  id: string;
  titre: string;
  description: string;
  dateOuverture: string;
  dateTirage: string;
  statut: string;
  randomnessProtocolVersion?: string | null;
  engagementGraine?: string | null;
  legacySeedCommitment?: string | null;
  drandChainHash?: string | null;
  drandRound?: string | null;
  drandScheduledAt?: string | null;
  participantsFrozenAt?: string | null;
  empreinteParticipants?: string | null;
  nombreParticipants?: number | null;
  beaconRandomness?: string | null;
  beaconSignature?: string | null;
  drawAlgorithmVersion?: string | null;
  lots: Array<{ id: string; nom: string; valeurEstimee: string; quantite: number; fournisseur: string; sponsorId?: string | null; imageUrl?: string | null }>;
  winners: Array<{ id: string; remiseClotureeAt: string | null; lot: { nom: string } }>;
  audits: Array<{ id: string; executedAt: string; resultHash: string; seedCommitment: string }>;
  _count: { tickets: number; winners: number };
}

export function listerTiragesAdmin(): Promise<TirageAdmin[]> {
  return fetchAuthentifie<TirageAdmin[]>("/admin/raffles");
}

export function historiqueTirage(id: string) {
  return fetchAuthentifie<Array<{ id: string; adminUserId: string; executedAt: string; resultHash: string; seedCommitment: string }>>(`/admin/raffles/${encodeURIComponent(id)}/history`);
}

export function cloturerRemiseGagnant(winnerId: string): Promise<{ id: string; remiseClotureeAt: string }> {
  return fetchAuthentifie(`/admin/raffles/winners/${encodeURIComponent(winnerId)}/delivery-closure`, {
    method: "PATCH",
  });
}

export interface ResultatTirageAdmin {
  id: string;
  resultHash?: string;
  seedCommitment?: string;
  graineServeurRevelee?: string;
  gagnants?: Array<{ lotId: string; lotNom: string; ticketId: string; pseudo: string }>;
}

export function executerTirage(id: string): Promise<ResultatTirageAdmin> {
  return fetchAuthentifie<ResultatTirageAdmin>(`/admin/raffles/${encodeURIComponent(id)}/draw`, {
    method: "POST",
  });
}

export function modifierTirage(id: string, data: Partial<Pick<TirageAdmin, "titre" | "description" | "dateTirage">> & { lots?: TirageAdminInput["lots"] }) {
  return fetchAuthentifie<TirageAdmin>(`/admin/raffles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export interface AuditContenuAdmin {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  actorId: string;
  createdAt: string;
}

export function listerAuditContenu(filters: { action?: string; entityType?: string; actorId?: string } = {}): Promise<AuditContenuAdmin[]> {
  const query = new URLSearchParams();
  if (filters.action) query.set("action", filters.action);
  if (filters.entityType) query.set("entityType", filters.entityType);
  if (filters.actorId) query.set("actorId", filters.actorId);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return fetchAuthentifie<AuditContenuAdmin[]>(`/admin/content/audit${suffix}`);
}
