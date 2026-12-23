import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { RaffleStatus } from '../../generated/prisma/enums';
import {
  calculerEmpreinteParticipants,
  genererGraine,
  tirerGagnants,
} from './tirage';
import { createHash } from 'node:crypto';

// ─── Exécution du tirage ─────────────────────────────────────────────────────
/**
 * Utilisable aussi bien depuis le worker BullMQ que depuis un futur
 * endpoint d'administration : la logique ne dépend que d'un client
 * Prisma et d'un point d'extension de notification.
 */

export interface ResultatTirage {
  raffleId: string;
  graineAleatoire: string;
  empreinteParticipants: string;
  resultatPublieAt: Date;
  nombreTickets: number;
  gagnants: Array<{ lotId: string; ticketId: string; userId: string }>;
}

export interface OptionsTirage {
  /**
   * Point d'extension appelé après que le résultat a été committé en
   * base. La diffusion temps réel (`raffle:result`) viendra s'y brancher
   * sans toucher à la logique de tirage. Appelé hors transaction : une
   * notification qui échoue ne doit jamais annuler un tirage déjà écrit.
   */
  onTirageTermine?: (resultat: ResultatTirage) => void | Promise<void>;
  maintenant?: Date;
  graineExploitant?: string;
  entropiePublique?: string;
  adminUserId?: string;
}

type ClientPrisma = Pick<
  PrismaClient,
  'raffle' | 'raffleDrawAudit' | '$transaction'
>;

/**
 * Exécute le tirage d'un raffle donné.
 *
 * Renvoie `null` si le tirage n'était pas (ou plus) éligible : c'est le
 * verrou contre un double tirage. La clôture est faite par un
 * `updateMany` conditionnel sur le statut OUVERT, donc deux workers
 * concurrents ne peuvent pas tirer le même raffle deux fois.
 */
export async function executerTirage(
  prisma: ClientPrisma,
  raffleId: string,
  options: OptionsTirage = {},
): Promise<ResultatTirage | null> {
  const maintenant = options.maintenant ?? new Date();

  const resultat = await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const cloture = await tx.raffle.updateMany({
        where: {
          id: raffleId,
          statut: RaffleStatus.OUVERT,
          dateTirage: { lte: maintenant },
        },
        data: { statut: RaffleStatus.CLOTURE },
      });
      // Déjà clôturé, déjà tiré, ou date non atteinte : on refuse par
      // défaut plutôt que de risquer un second tirage.
      if (cloture.count === 0) {
        return null;
      }

      const tickets = await tx.raffleTicket.findMany({
        where: { raffleId },
        select: { id: true, userId: true },
        orderBy: { id: 'asc' },
      });
      if (tickets.some((ticket) => ticket.userId === null)) {
        throw new Error('Un ticket du tirage ne possède plus de compte actif.');
      }
      const lots = await tx.raffleLot.findMany({
        where: { raffleId },
        select: { id: true, quantite: true },
        orderBy: { id: 'asc' },
      });

      // La graine est produite puis journalisée avec le résultat, avec
      // l'empreinte de la liste des participants figée au même instant :
      // le couple (graine, liste) est le seul matériel nécessaire pour
      // rejouer la sélection à l'identique.
      const ticketIds = tickets.map((ticket) => ticket.id);
      const graineAleatoire =
        options.graineExploitant && options.entropiePublique
          ? createHash('sha256')
              .update(`${options.graineExploitant}:${options.entropiePublique}`)
              .digest('hex')
          : genererGraine();
      const empreinteParticipants = calculerEmpreinteParticipants(ticketIds);
      const gagnants = tirerGagnants(graineAleatoire, ticketIds, lots);

      const ticketsAvecCompte = tickets as Array<{
        id: string;
        userId: string;
      }>;
      const proprietaireParTicket = new Map(
        ticketsAvecCompte.map((ticket) => [ticket.id, ticket.userId]),
      );
      const gagnantsAvecUtilisateur = gagnants.map((gagnant) => ({
        ...gagnant,
        userId: proprietaireParTicket.get(gagnant.ticketId) as string,
      }));

      if (gagnantsAvecUtilisateur.length > 0) {
        await tx.raffleWinner.createMany({
          data: gagnantsAvecUtilisateur.map((gagnant) => ({
            raffleId,
            lotId: gagnant.lotId,
            ticketId: gagnant.ticketId,
            userId: gagnant.userId,
          })),
        });
      }

      const resultatPublieAt = maintenant;
      await tx.raffle.update({
        where: { id: raffleId },
        data: {
          statut: RaffleStatus.TIRE,
          graineAleatoire,
          ...(options.entropiePublique
            ? { entropiePublique: options.entropiePublique }
            : {}),
          empreinteParticipants,
          nombreParticipants: tickets.length,
          resultatPublieAt,
        },
      });

      if (options.adminUserId) {
        await tx.raffleDrawAudit.create({
          data: {
            raffleId,
            adminUserId: options.adminUserId,
            resultHash: createHash('sha256')
              .update(JSON.stringify(gagnantsAvecUtilisateur))
              .digest('hex'),
            seedCommitment: createHash('sha256')
              .update(options.graineExploitant ?? graineAleatoire)
              .digest('hex'),
          },
        });
      }

      return {
        raffleId,
        graineAleatoire,
        empreinteParticipants,
        resultatPublieAt,
        nombreTickets: tickets.length,
        gagnants: gagnantsAvecUtilisateur,
      } satisfies ResultatTirage;
    },
  );

  if (resultat && options.onTirageTermine) {
    await options.onTirageTermine(resultat);
  }

  return resultat;
}

/**
 * Tire tous les raffles ouverts dont la date de tirage est dépassée.
 * C'est le point d'entrée du job planifié.
 */
export async function executerTiragesDus(
  prisma: ClientPrisma,
  options: OptionsTirage = {},
): Promise<ResultatTirage[]> {
  const maintenant = options.maintenant ?? new Date();

  const aTirer = await prisma.raffle.findMany({
    where: {
      statut: RaffleStatus.OUVERT,
      dateTirage: { lte: maintenant },
      // Un tirage avec engagement doit recevoir la graine exploitant et
      // l'entropie publique via le flux administrateur. Le worker ne doit
      // jamais le devancer avec une graine aléatoire différente.
      engagementGraine: null,
    },
    select: { id: true },
    orderBy: { dateTirage: 'asc' },
  });

  const resultats: ResultatTirage[] = [];
  for (const raffle of aTirer) {
    const resultat = await executerTirage(prisma, raffle.id, {
      ...options,
      maintenant,
    });
    if (resultat) {
      resultats.push(resultat);
    }
  }
  return resultats;
}
