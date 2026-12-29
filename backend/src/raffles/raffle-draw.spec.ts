import type { ResultatTirage } from './raffle-draw';
import { executerTirage, executerTiragesDus } from './raffle-draw';
import { RaffleStatus } from '../../generated/prisma/enums';
import { calculerEmpreinteParticipants } from './tirage';
import { DRAND_QUICKNET, programmerRondeDrand } from './drand-beacon';
import { createHash } from 'node:crypto';

const ROUND_AT = new Date('2026-08-12T10:15:00.000Z');
const ROUND = '123';
const CHAIN = DRAND_QUICKNET.chainHash;
const SEED = '12'.repeat(32);
const HASH = calculerEmpreinteParticipants(['ticket-1', 'ticket-2']);
const BEACON = {
  chainHash: CHAIN,
  round: ROUND,
  randomness: 'ab'.repeat(32),
  signature: 'cd'.repeat(48),
};

function creerPrisma(options?: {
  statut?: RaffleStatus;
  dateTirage?: Date;
  drandScheduledAt?: Date;
  participantsFrozenAt?: Date | null;
  engagementGraine?: string;
  legacySeedCommitment?: string | null;
  legacy?: boolean;
  freezeCount?: number;
  finalizeCount?: number;
  tickets?: Array<{ id: string; userId: string | null }>;
  participants?: Array<{ ticketId: string; position: number }>;
}) {
  const raffle = {
    id: 'raffle-1',
    statut: options?.statut ?? RaffleStatus.OUVERT,
    dateTirage: options?.dateTirage ?? new Date('2026-08-12T09:00:00.000Z'),
    randomnessProtocolVersion: options?.legacy
      ? 'legacy-manual-v1'
      : 'drand-quicknet-v1',
    legacySeedCommitment:
      options?.legacySeedCommitment ??
      (options?.legacy ? 'old-commitment' : null),
    drandRound: options?.legacy ? null : ROUND,
    drandChainHash: CHAIN,
    drandScheduledAt: options?.drandScheduledAt ?? ROUND_AT,
    participantsFrozenAt: options?.participantsFrozenAt ?? null,
    empreinteParticipants: HASH,
    nombreParticipants: 2,
    engagementGraine:
      options?.engagementGraine ??
      createHash('sha256').update(Buffer.from(SEED, 'hex')).digest('hex'),
  };
  const ticketRows = options?.tickets ?? [
    { id: 'ticket-1', userId: 'user-1' },
    { id: 'ticket-2', userId: null },
  ];
  const frozen = options?.participants ?? [
    { ticketId: 'ticket-1', position: 0 },
    { ticketId: 'ticket-2', position: 1 },
  ];
  const tx = {
    raffle: {
      findUnique: jest.fn().mockImplementation(() => raffle),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest
        .fn()
        .mockImplementation(({ data }: { data: { statut: RaffleStatus } }) => {
          const isFreeze = data.statut === RaffleStatus.EN_ATTENTE_BEACON;
          const count = isFreeze
            ? (options?.freezeCount ?? 1)
            : (options?.finalizeCount ?? 1);
          if (count === 1) Object.assign(raffle, data);
          return { count };
        }),
      update: jest
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) => {
          Object.assign(raffle, data);
          return raffle;
        }),
    },
    raffleServerSeed: {
      findUnique: jest.fn().mockResolvedValue({ seed: SEED }),
      create: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    raffleDrawParticipant: {
      createMany: jest.fn().mockResolvedValue({ count: frozen.length }),
      findMany: jest.fn().mockResolvedValue(frozen),
    },
    raffleTicket: { findMany: jest.fn().mockResolvedValue(ticketRows) },
    raffleLot: {
      findMany: jest.fn().mockResolvedValue([{ id: 'lot-a', quantite: 1 }]),
    },
    raffleWinner: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    raffleDrawAudit: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
  };
  tx.$transaction.mockImplementation(
    (callback: (client: typeof tx) => unknown) => callback(tx),
  );
  return tx;
}

const commeClient = (prisma: ReturnType<typeof creerPrisma>) => prisma as never;
const beaconValide = { lireRonde: jest.fn().mockResolvedValue(BEACON) };

describe('executerTirage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('gèle les participants avant la ronde et publie le résultat vérifiable', async () => {
    const prisma = creerPrisma({
      participantsFrozenAt: new Date('2026-08-12T09:59:00.000Z'),
      statut: RaffleStatus.EN_ATTENTE_BEACON,
    });
    const onTirageTermine = jest.fn<void, [ResultatTirage]>();

    const resultat = await executerTirage(commeClient(prisma), 'raffle-1', {
      maintenant: ROUND_AT,
      beacon: beaconValide,
      onTirageTermine,
      adminUserId: 'admin-1',
    });

    expect(resultat).not.toBeNull();
    expect(resultat?.nombreTickets).toBe(2);
    expect(resultat?.gagnants).toHaveLength(1);
    expect(prisma.raffle.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.raffle.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'raffle-1', statut: RaffleStatus.EN_ATTENTE_BEACON },
        // Jest's matcher typings use `any` for nested asymmetric matchers.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({ statut: RaffleStatus.TIRE }),
      }),
    );
    expect(prisma.raffleDrawAudit.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        raffleId: 'raffle-1',
        adminUserId: 'admin-1',
      }),
    });
    expect(onTirageTermine).toHaveBeenCalledTimes(1);
  });

  it('crée aussi une preuve d’audit pour le worker sans utilisateur admin', async () => {
    const prisma = creerPrisma({
      participantsFrozenAt: new Date('2026-08-12T09:59:00.000Z'),
      statut: RaffleStatus.EN_ATTENTE_BEACON,
    });

    await executerTirage(commeClient(prisma), 'raffle-1', {
      maintenant: ROUND_AT,
      beacon: beaconValide,
    });

    expect(prisma.raffleDrawAudit.create).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        raffleId: 'raffle-1',
        adminUserId: null,
      }),
    });
  });

  it.each([
    ['round différent', { ...BEACON, round: '124' }],
    ['chaîne différente', { ...BEACON, chainHash: 'ee'.repeat(32) }],
    ['randomness mal formée', { ...BEACON, randomness: 'xyz' }],
    ['signature mal formée', { ...BEACON, signature: '00' }],
  ])(
    'refuse une preuve drand invalide (%s) sans résultat',
    async (_label, proof) => {
      const prisma = creerPrisma({
        participantsFrozenAt: new Date('2026-08-12T09:59:00.000Z'),
        statut: RaffleStatus.EN_ATTENTE_BEACON,
      });
      const beacon = { lireRonde: jest.fn().mockResolvedValue(proof) };

      await expect(
        executerTirage(commeClient(prisma), 'raffle-1', {
          maintenant: ROUND_AT,
          beacon,
        }),
      ).rejects.toThrow();
      expect(prisma.raffleWinner.createMany).not.toHaveBeenCalled();
      expect(prisma.raffleDrawAudit.create).not.toHaveBeenCalled();
    },
  );

  it('ne lit pas le beacon si le manifeste a été gelé à la ronde ou après', async () => {
    const prisma = creerPrisma({
      statut: RaffleStatus.EN_ATTENTE_BEACON,
      participantsFrozenAt: ROUND_AT,
    });

    await expect(
      executerTirage(commeClient(prisma), 'raffle-1', {
        maintenant: ROUND_AT,
        beacon: beaconValide,
      }),
    ).rejects.toThrow('Le manifeste de participants a été gelé après l’heure');
    expect(beaconValide.lireRonde).not.toHaveBeenCalled();
    expect(prisma.raffleWinner.createMany).not.toHaveBeenCalled();
  });

  it('marque explicitement un tirage dont la ronde est manquée avant le gel', async () => {
    const prisma = creerPrisma({
      statut: RaffleStatus.OUVERT,
      dateTirage: new Date('2026-08-12T08:00:00.000Z'),
      drandScheduledAt: new Date('2026-08-12T08:15:00.000Z'),
    });

    await expect(
      executerTirage(commeClient(prisma), 'raffle-1', {
        maintenant: new Date('2026-08-12T08:15:01.000Z'),
        beacon: beaconValide,
      }),
    ).rejects.toThrow('a manqué la ronde préengagée');
    expect(prisma.raffle.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'raffle-1',
        statut: RaffleStatus.OUVERT,
        participantsFrozenAt: null,
      },
      data: { statut: RaffleStatus.RONDE_MANQUEE },
    });
    expect(prisma.raffleServerSeed.deleteMany).toHaveBeenCalledWith({
      where: { raffleId: 'raffle-1' },
    });
    expect(beaconValide.lireRonde).not.toHaveBeenCalled();
  });

  it('ne révèle aucune graine côté code de préparation', async () => {
    const prisma = creerPrisma({
      statut: RaffleStatus.EN_ATTENTE_BEACON,
      participantsFrozenAt: new Date('2026-08-12T09:59:00.000Z'),
    });
    const result = await executerTirage(commeClient(prisma), 'raffle-1', {
      maintenant: ROUND_AT,
      beacon: beaconValide,
    });
    expect(result?.graineAleatoire).toMatch(/^[a-f0-9]{64}$/);
    expect(result).not.toHaveProperty('graineServeurRevelee');
  });

  it('ne finalise pas deux fois un tirage déjà gagné par une exécution concurrente', async () => {
    const prisma = creerPrisma({
      statut: RaffleStatus.EN_ATTENTE_BEACON,
      participantsFrozenAt: new Date('2026-08-12T09:59:00.000Z'),
      finalizeCount: 0,
    });

    const result = await executerTirage(commeClient(prisma), 'raffle-1', {
      maintenant: ROUND_AT,
      beacon: beaconValide,
    });

    expect(result).toBeNull();
    expect(prisma.raffleWinner.createMany).not.toHaveBeenCalled();
    expect(prisma.raffleDrawAudit.create).not.toHaveBeenCalled();
  });
});

describe('executerTiragesDus', () => {
  beforeEach(() => jest.clearAllMocks());

  it('adopte proactivement un tirage legacy futur sans le geler ni le tirer', async () => {
    const prisma = creerPrisma({
      legacy: true,
      legacySeedCommitment: null,
      engagementGraine: 'old-commitment',
      dateTirage: new Date('2026-08-12T10:00:00.000Z'),
    });
    prisma.raffle.findMany
      .mockResolvedValueOnce([{ id: 'raffle-1' }])
      .mockResolvedValueOnce([]);
    const now = new Date('2026-08-12T09:00:00.000Z');

    const resultats = await executerTiragesDus(commeClient(prisma), {
      maintenant: now,
      beacon: beaconValide,
    });

    expect(resultats).toEqual([]);
    expect(prisma.raffleServerSeed.create).toHaveBeenCalledWith({
      data: {
        raffleId: 'raffle-1',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        seed: expect.stringMatching(/^[a-f0-9]{64}$/),
      },
    });
    expect(prisma.raffleDrawParticipant.createMany).not.toHaveBeenCalled();
    expect(beaconValide.lireRonde).not.toHaveBeenCalled();
    expect(prisma.raffle.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.raffle.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: expect.objectContaining({
          randomnessProtocolVersion: 'drand-quicknet-v1',
          legacySeedCommitment: 'old-commitment',
          drandChainHash: CHAIN,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          drawAlgorithmVersion: expect.any(String),
        }),
      }),
    );
    expect(prisma.raffle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          statut: RaffleStatus.OUVERT,
          OR: [
            { dateTirage: { lte: now } },
            { randomnessProtocolVersion: null },
            { drandRound: null },
          ],
        },
      }),
    );
  });

  it('traite les tirages ouverts dus et retente leur ronde fixe', async () => {
    const prisma = creerPrisma({
      statut: RaffleStatus.EN_ATTENTE_BEACON,
      participantsFrozenAt: new Date('2026-08-12T09:59:00.000Z'),
    });
    prisma.raffle.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'raffle-1' }]);
    const resultats = await executerTiragesDus(commeClient(prisma), {
      maintenant: ROUND_AT,
      beacon: beaconValide,
    });
    expect(resultats).toHaveLength(1);
    expect(beaconValide.lireRonde).toHaveBeenCalledWith(ROUND);
  });

  it('journalise une panne de beacon sans écrire la preuve ni la graine', async () => {
    const prisma = creerPrisma({
      statut: RaffleStatus.EN_ATTENTE_BEACON,
      participantsFrozenAt: new Date('2026-08-12T09:59:00.000Z'),
    });
    prisma.raffle.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'raffle-1' }]);
    const beacon = {
      lireRonde: jest
        .fn()
        .mockRejectedValue(new Error('secret payload must stay private')),
    };
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);

    try {
      await executerTiragesDus(commeClient(prisma), {
        maintenant: ROUND_AT,
        beacon,
      });

      expect(warn).toHaveBeenCalledWith(
        '[raffle-draw] worker could not complete raffle',
        { raffleId: 'raffle-1', category: 'beacon-unavailable-or-invalid' },
      );
      expect(JSON.stringify(warn.mock.calls)).not.toContain(
        'secret payload must stay private',
      );
      expect(prisma.raffle.updateMany).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('détermine toujours un round futur après la fermeture avec marge', () => {
    const programme = programmerRondeDrand(
      new Date('2026-08-12T10:00:00.000Z'),
      new Date('2026-08-12T09:00:00.000Z'),
    );
    expect(programme.scheduledAt.getTime()).toBeGreaterThan(
      new Date('2026-08-12T10:15:00.000Z').getTime(),
    );
  });
});
