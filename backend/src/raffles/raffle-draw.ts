import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { RaffleStatus } from '../../generated/prisma/enums';
import { createHash, randomBytes } from 'node:crypto';
import {
  DRAND_QUICKNET,
  DrandBeaconService,
  programmerRondeDrand,
  type BeaconVerifie,
  type SourceBeacon,
} from './drand-beacon';
import {
  calculerEmpreinteParticipants,
  deriverGraineTirage,
  tirerGagnants,
  VERSION_ALGORITHME_TIRAGE,
} from './tirage';

export const VERSION_PROTOCOLE_TIRAGE = 'drand-quicknet-v1';

export class RondeDrandManqueeError extends Error {}
export class BeaconDrandInvalideError extends Error {}
export class BeaconDrandIndisponibleError extends Error {}

export interface ResultatTirage {
  raffleId: string;
  graineAleatoire: string;
  empreinteParticipants: string;
  resultatPublieAt: Date;
  nombreTickets: number;
  gagnants: Array<{ lotId: string; ticketId: string; userId: string | null }>;
}

export interface OptionsTirage {
  onTirageTermine?: (resultat: ResultatTirage) => void | Promise<void>;
  maintenant?: Date;
  beacon?: SourceBeacon;
  adminUserId?: string;
}

type ClientPrisma = Pick<
  PrismaClient,
  | 'raffle'
  | 'raffleServerSeed'
  | 'raffleDrawParticipant'
  | 'raffleTicket'
  | 'raffleLot'
  | 'raffleWinner'
  | 'raffleDrawAudit'
  | '$transaction'
>;

const empreinteSeed = (seed: string) =>
  createHash('sha256').update(Buffer.from(seed, 'hex')).digest('hex');

/**
 * Donne un engagement serveur aux tirages ouverts hérités, puis fige les
 * participants à leur échéance. Chaque transition est conditionnelle pour
 * rester sûre avec plusieurs workers.
 */
export async function preparerTirage(
  prisma: ClientPrisma,
  raffleId: string,
  maintenant = new Date(),
): Promise<void> {
  let raffle = await prisma.raffle.findUnique({
    where: { id: raffleId },
    select: {
      id: true,
      statut: true,
      dateTirage: true,
      randomnessProtocolVersion: true,
      legacySeedCommitment: true,
      engagementGraine: true,
      drandRound: true,
      participantsFrozenAt: true,
      drandScheduledAt: true,
    },
  });
  if (!raffle || raffle.statut !== RaffleStatus.OUVERT) return;

  if (!raffle.randomnessProtocolVersion || !raffle.drandRound) {
    const ancienne = raffle;
    const seed = randomBytes(32).toString('hex');
    const round = programmerRondeDrand(ancienne.dateTirage, maintenant);
    await prisma.$transaction(async (tx) => {
      const changed = await tx.raffle.updateMany({
        where: {
          id: raffleId,
          statut: RaffleStatus.OUVERT,
          randomnessProtocolVersion: ancienne.randomnessProtocolVersion,
          drandRound: ancienne.drandRound,
        },
        data: {
          randomnessProtocolVersion: VERSION_PROTOCOLE_TIRAGE,
          legacySeedCommitment:
            ancienne.legacySeedCommitment ?? ancienne.engagementGraine,
          engagementGraine: empreinteSeed(seed),
          drandChainHash: DRAND_QUICKNET.chainHash,
          drandRound: round.round,
          drandScheduledAt: round.scheduledAt,
          drawAlgorithmVersion: VERSION_ALGORITHME_TIRAGE,
        },
      });
      if (changed.count !== 1) return;
      await tx.raffleServerSeed.create({
        data: { raffleId, seed },
      });
    });
    raffle = await prisma.raffle.findUnique({
      where: { id: raffleId },
      select: {
        id: true,
        statut: true,
        dateTirage: true,
        randomnessProtocolVersion: true,
        legacySeedCommitment: true,
        engagementGraine: true,
        drandRound: true,
        drandScheduledAt: true,
        participantsFrozenAt: true,
      },
    });
  }
  if (!raffle || raffle.statut !== RaffleStatus.OUVERT) return;

  if (raffle.dateTirage > maintenant || raffle.participantsFrozenAt) return;
  if (!raffle.drandScheduledAt || raffle.drandScheduledAt <= maintenant) {
    await prisma.$transaction(async (tx) => {
      const failed = await tx.raffle.updateMany({
        where: {
          id: raffleId,
          statut: RaffleStatus.OUVERT,
          participantsFrozenAt: null,
        },
        data: { statut: RaffleStatus.RONDE_MANQUEE },
      });
      if (failed.count === 1) {
        await tx.raffleServerSeed.deleteMany({ where: { raffleId } });
      }
    });
    console.warn(
      '[raffle-draw] precommitted drand round missed before freeze',
      {
        raffleId,
      },
    );
    throw new RondeDrandManqueeError(
      'Le gel des participants a manqué la ronde préengagée; aucun tirage ne peut être exécuté.',
    );
  }

  await prisma.$transaction(async (tx) => {
    const changed = await tx.raffle.updateMany({
      where: {
        id: raffleId,
        statut: RaffleStatus.OUVERT,
        participantsFrozenAt: null,
        randomnessProtocolVersion: VERSION_PROTOCOLE_TIRAGE,
      },
      data: { statut: RaffleStatus.EN_ATTENTE_BEACON },
    });
    if (changed.count !== 1) return;

    const tickets = await tx.raffleTicket.findMany({
      where: { raffleId },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    const ticketIds = tickets.map(({ id }) => id);
    const empreinteParticipants = calculerEmpreinteParticipants(ticketIds);
    await tx.raffleDrawParticipant.createMany({
      data: ticketIds.map((ticketId, position) => ({
        raffleId,
        ticketId,
        position,
      })),
    });
    await tx.raffle.update({
      where: { id: raffleId },
      data: {
        participantsFrozenAt: maintenant,
        empreinteParticipants,
        nombreParticipants: ticketIds.length,
      },
    });
  });
}

/**
 * Récupère et vérifie le beacon avant d'ouvrir la transaction SQL. En cas
 * d'indisponibilité, le gel éventuel reste publié et le même round sera retenté.
 */
export async function executerTirage(
  prisma: ClientPrisma,
  raffleId: string,
  options: OptionsTirage = {},
): Promise<ResultatTirage | null> {
  const maintenant = options.maintenant ?? new Date();
  await preparerTirage(prisma, raffleId, maintenant);

  const raffle = await prisma.raffle.findUnique({
    where: { id: raffleId },
    select: {
      id: true,
      statut: true,
      drandRound: true,
      drandScheduledAt: true,
      drandChainHash: true,
      participantsFrozenAt: true,
      empreinteParticipants: true,
      nombreParticipants: true,
      engagementGraine: true,
      randomnessProtocolVersion: true,
    },
  });
  if (raffle?.statut === RaffleStatus.RONDE_MANQUEE) {
    throw new RondeDrandManqueeError(
      'La ronde drand préengagée est manquée; le tirage ne peut pas être exécuté.',
    );
  }
  if (
    !raffle ||
    raffle.randomnessProtocolVersion !== VERSION_PROTOCOLE_TIRAGE ||
    raffle.statut !== RaffleStatus.EN_ATTENTE_BEACON ||
    !raffle.drandRound ||
    !raffle.drandScheduledAt ||
    !raffle.participantsFrozenAt ||
    !raffle.empreinteParticipants ||
    !raffle.engagementGraine ||
    raffle.drandScheduledAt > maintenant
  ) {
    return null;
  }
  if (raffle.participantsFrozenAt >= raffle.drandScheduledAt) {
    throw new RondeDrandManqueeError(
      'Le manifeste de participants a été gelé après l’heure de la ronde préengagée.',
    );
  }

  let beacon: BeaconVerifie;
  try {
    beacon = await (options.beacon ?? new DrandBeaconService()).lireRonde(
      raffle.drandRound,
    );
  } catch {
    throw new BeaconDrandIndisponibleError(
      'La ronde drand préengagée est indisponible ou sa signature est invalide.',
    );
  }
  verifierBeacon(beacon, raffle.drandRound, raffle.drandChainHash);

  const resultat = await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const courant = await tx.raffle.findUnique({
        where: { id: raffleId },
        select: {
          statut: true,
          drandRound: true,
          drandChainHash: true,
          participantsFrozenAt: true,
          empreinteParticipants: true,
          nombreParticipants: true,
          engagementGraine: true,
          randomnessProtocolVersion: true,
        },
      });
      if (
        !courant ||
        courant.statut !== RaffleStatus.EN_ATTENTE_BEACON ||
        courant.drandRound !== raffle.drandRound ||
        courant.drandChainHash !== DRAND_QUICKNET.chainHash ||
        courant.randomnessProtocolVersion !== VERSION_PROTOCOLE_TIRAGE
      )
        return null;

      const participants = await tx.raffleDrawParticipant.findMany({
        where: { raffleId },
        orderBy: { position: 'asc' },
        select: { ticketId: true, position: true },
      });
      const ticketIds = participants.map(({ ticketId }) => ticketId);
      const hashParticipants = calculerEmpreinteParticipants(ticketIds);
      if (
        participants.some(({ position }, index) => position !== index) ||
        hashParticipants !== courant.empreinteParticipants ||
        ticketIds.length !== courant.nombreParticipants
      ) {
        throw new Error('Le manifeste de participants gelé est incohérent.');
      }

      const seedRow = await tx.raffleServerSeed.findUnique({
        where: { raffleId },
        select: { seed: true },
      });
      if (
        !seedRow ||
        empreinteSeed(seedRow.seed) !== courant.engagementGraine
      ) {
        throw new Error('L’engagement de graine serveur est incohérent.');
      }

      const ticketOwners = await tx.raffleTicket.findMany({
        where: { id: { in: ticketIds } },
        select: { id: true, userId: true },
      });
      if (ticketOwners.length !== ticketIds.length) {
        throw new Error('Un ticket du manifeste gelé est introuvable.');
      }
      const lots = await tx.raffleLot.findMany({
        where: { raffleId },
        select: { id: true, quantite: true },
        orderBy: { id: 'asc' },
      });
      const graineAleatoire = deriverGraineTirage({
        raffleId,
        graineServeur: seedRow.seed,
        drandChainHash: beacon.chainHash,
        drandRound: beacon.round,
        randomness: beacon.randomness,
        empreinteParticipants: hashParticipants,
      });
      const ticketOwnerMap = new Map(
        ticketOwners.map(({ id, userId }) => [id, userId]),
      );
      const gagnants = tirerGagnants(graineAleatoire, ticketIds, lots).map(
        (gagnant) => ({
          ...gagnant,
          userId: ticketOwnerMap.get(gagnant.ticketId) ?? null,
        }),
      );

      const changed = await tx.raffle.updateMany({
        where: { id: raffleId, statut: RaffleStatus.EN_ATTENTE_BEACON },
        data: {
          statut: RaffleStatus.TIRE,
          graineAleatoire,
          entropiePublique: beacon.randomness,
          beaconRandomness: beacon.randomness,
          beaconSignature: beacon.signature,
          drawAlgorithmVersion: VERSION_ALGORITHME_TIRAGE,
          resultatPublieAt: maintenant,
        },
      });
      if (changed.count !== 1) return null;

      if (gagnants.length) {
        await tx.raffleWinner.createMany({
          data: gagnants.map((gagnant) => ({ raffleId, ...gagnant })),
        });
      }
      const resultHash = createHash('sha256')
        .update(JSON.stringify(gagnants))
        .digest('hex');
      await tx.raffleDrawAudit.create({
        data: {
          raffleId,
          adminUserId: options.adminUserId ?? null,
          resultHash,
          seedCommitment: courant.engagementGraine,
        },
      });

      return {
        raffleId,
        graineAleatoire,
        empreinteParticipants: hashParticipants,
        resultatPublieAt: maintenant,
        nombreTickets: ticketIds.length,
        gagnants,
      } satisfies ResultatTirage;
    },
  );

  if (resultat && options.onTirageTermine)
    await options.onTirageTermine(resultat);
  return resultat;
}

function verifierBeacon(
  beacon: BeaconVerifie,
  rondeAttendue: string,
  chaineAttendue: string | null,
): void {
  if (
    beacon.chainHash !== DRAND_QUICKNET.chainHash ||
    chaineAttendue !== DRAND_QUICKNET.chainHash ||
    beacon.round !== rondeAttendue ||
    !/^[a-f0-9]{64}$/i.test(beacon.randomness) ||
    !/^[a-f0-9]{96}$/i.test(beacon.signature)
  ) {
    throw new BeaconDrandInvalideError(
      'La preuve drand ne correspond pas au tirage préengagé.',
    );
  }
}

/** Exécute tous les tirages à fermer ou à tirer, sans changer leur ronde. */
export async function executerTiragesDus(
  prisma: ClientPrisma,
  options: OptionsTirage = {},
): Promise<ResultatTirage[]> {
  const maintenant = options.maintenant ?? new Date();
  const aPreparer = await prisma.raffle.findMany({
    where: {
      statut: RaffleStatus.OUVERT,
      OR: [
        { dateTirage: { lte: maintenant } },
        { randomnessProtocolVersion: null },
        { drandRound: null },
      ],
    },
    select: { id: true },
    orderBy: { dateTirage: 'asc' },
    take: 500,
  });
  const aTirer = await prisma.raffle.findMany({
    where: {
      statut: RaffleStatus.EN_ATTENTE_BEACON,
      drandScheduledAt: { lte: maintenant },
      participantsFrozenAt: { not: null },
    },
    select: { id: true },
    orderBy: { drandScheduledAt: 'asc' },
  });
  const ids = [...new Set([...aPreparer, ...aTirer].map(({ id }) => id))];
  const resultats: ResultatTirage[] = [];
  for (const id of ids) {
    try {
      const resultat = await executerTirage(prisma, id, {
        ...options,
        maintenant,
      });
      if (resultat) resultats.push(resultat);
    } catch (error) {
      // Une panne ou une preuve invalide ne doit pas annuler les autres tirages.
      // Le round de cette ligne reste fixe et sera retenté au prochain passage.
      const categorie =
        error instanceof RondeDrandManqueeError
          ? 'precommitted-round-missed'
          : error instanceof BeaconDrandIndisponibleError ||
              error instanceof BeaconDrandInvalideError
            ? 'beacon-unavailable-or-invalid'
            : 'unexpected-draw-error';
      console.warn('[raffle-draw] worker could not complete raffle', {
        raffleId: id,
        category: categorie,
      });
    }
  }
  return resultats;
}
