import { Test } from '@nestjs/testing';
import { RaffleStatus } from '../../generated/prisma/enums';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ScratchCardsService } from './scratch-cards.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { randomInt } from 'node:crypto';

jest.mock('node:crypto', () => ({ randomInt: jest.fn() }));

const randomIntSimule = randomInt as unknown as jest.MockedFunction<
  (max: number) => number
>;

// ─── Mise en place du module de test ─────────────────────────────────────────
describe('ScratchCardsService', () => {
  const approvalBefore = process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
  const approvalStates = [undefined, 'false', 'true'] as const;
  let service: ScratchCardsService;

  const carteDeBase = {
    id: 'carte-1',
    userId: 'user-1',
    streakPalier: 1,
    grattee: false,
    gainType: null as string | null,
    gainMontant: null as number | null,
    gainPrepareAt: null as Date | null,
    createdAt: new Date(),
    gratteeAt: null as Date | null,
  };

  let prisma: {
    scratchCard: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
    pointsTransaction: { create: jest.Mock };
    user: { update: jest.Mock };
    raffle: { findFirst: jest.Mock; findUnique: jest.Mock };
    raffleTicket: { create: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  // Canal temps réel simulé : les notifications sont vérifiées à part
  // (voir realtime.gateway.spec.ts), ici on veut seulement isoler la
  // logique métier.
  let realtime: Record<string, jest.Mock>;
  let carteCourante: Record<string, unknown> | null;

  const mockCarte = (carte: Record<string, unknown> | null) => {
    carteCourante = carte;
    prisma.scratchCard.findUnique.mockImplementation(() =>
      Promise.resolve(carteCourante),
    );
  };

  beforeEach(async () => {
    carteCourante = { ...carteDeBase };
    prisma = {
      scratchCard: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest
          .fn()
          .mockImplementation(() => Promise.resolve(carteCourante)),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...carteDeBase }),
        create: jest.fn(),
        updateMany: jest
          .fn()
          .mockImplementation(
            (args: {
              where: Record<string, unknown>;
              data: Record<string, unknown>;
            }) => {
              if ('gainPrepareAt' in args.where || 'grattee' in args.data) {
                carteCourante = {
                  ...(carteCourante ?? {}),
                  ...args.data,
                };
              }
              return Promise.resolve({ count: 1 });
            },
          ),
      },
      pointsTransaction: { create: jest.fn() },
      user: { update: jest.fn().mockResolvedValue({ soldePoints: 100 }) },
      raffle: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue({
          id: 'raffle-open',
          statut: RaffleStatus.OUVERT,
          dateOuverture: new Date(Date.now() - 60_000),
          dateTirage: new Date(Date.now() + 60_000),
        }),
      },
      raffleTicket: { create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'raffle-open' }]),
      $transaction: jest.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
    };

    realtime = {
      notifierPoints: jest.fn(),
      notifierStreak: jest.fn(),
      notifierCarteDebloquee: jest.fn(),
      notifierStatutTirage: jest.fn(),
      notifierResultatTirage: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        ScratchCardsService,
        { provide: PrismaService, useValue: prisma },
        { provide: RealtimeService, useValue: realtime },
      ],
    }).compile();

    service = module.get(ScratchCardsService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    if (approvalBefore === undefined)
      delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
    else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalBefore;
  });

  // ─── Cas de test : contrôle d'accès ────────────────────────────────────────
  it('permet de préparer et gratter une carte Classic', async () => {
    delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
    mockCarte({ ...carteDeBase, streakPalier: 1 });
    randomIntSimule.mockReturnValue(10);

    const preparation = await service.preparer('user-1', 'carte-1');

    expect(preparation.carte.gainType).toBe('rien');
    await expect(service.gratter('user-1', 'carte-1')).resolves.toMatchObject({
      ticketCree: false,
      carteAGratterCree: false,
    });
    expect(prisma.scratchCard.updateMany).toHaveBeenCalled();
  });

  it.each(approvalStates)(
    'permet de préparer une carte Premium quel que soit le gate (%s)',
    async (approvalState) => {
      if (approvalState === undefined)
        delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
      else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalState;
      mockCarte({ ...carteDeBase, streakPalier: 14 });
      randomIntSimule.mockReturnValue(0);

      await expect(
        service.preparer('user-1', 'carte-1'),
      ).resolves.toMatchObject({
        carte: { streakPalier: 14, gainType: 'points', gainMontant: 30 },
      });
      expect(prisma.scratchCard.updateMany).toHaveBeenCalled();
    },
  );

  it('refuse de gratter une carte introuvable', async () => {
    mockCarte(null);

    await expect(service.gratter('user-1', 'carte-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it("refuse de gratter une carte d'un autre utilisateur", async () => {
    mockCarte({
      ...carteDeBase,
      userId: 'autre-utilisateur',
    });

    await expect(service.gratter('user-1', 'carte-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('refuse de gratter une carte déjà grattée', async () => {
    mockCarte({
      ...carteDeBase,
      streakPalier: 7,
      grattee: true,
      gainType: 'SCRATCH_CARD',
    });

    await expect(service.gratter('user-1', 'carte-1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.scratchCard.create).not.toHaveBeenCalled();
  });

  it('refuse le grattage concurrent détecté par le verrou optimiste', async () => {
    mockCarte({ ...carteDeBase });
    prisma.scratchCard.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.gratter('user-1', 'carte-1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.pointsTransaction.create).not.toHaveBeenCalled();
  });

  // ─── Cas de test : répartition des gains (CSPRNG simulé) ──────────────────
  it.each([
    [0, 'rien', 0],
    [29, 'rien', 0],
    [30, 'points', 5],
    [44, 'points', 5],
    [45, 'points', 10],
    [54, 'points', 10],
    [55, 'points', 15],
    [59, 'points', 15],
    [60, 'scratch_card', 1],
    [99, 'scratch_card', 1],
  ])(
    'réserve pour Classic le résultat du tirage %i comme %s (%i)',
    async (tirage, typeAttendu, montantAttendu) => {
      mockCarte({
        ...carteDeBase,
        streakPalier: 7,
      });
      randomIntSimule.mockReturnValue(tirage);

      const resultat = await service.preparer('user-1', 'carte-1');

      expect(resultat.carte.gainType).toBe(typeAttendu);
      expect(resultat.carte.gainMontant).toBe(montantAttendu);
      expect(prisma.raffle.findFirst).not.toHaveBeenCalled();
      expect(prisma.scratchCard.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    [0, 'points', 30],
    [89, 'points', 30],
    [90, 'points', 40],
    [94, 'points', 40],
    [95, 'points', 50],
    [98, 'points', 50],
    [99, 'ticket', 1],
  ])(
    'réserve pour Premium le tirage %i comme %s (%i)',
    async (tirage, typeAttendu, montantAttendu) => {
      mockCarte({ ...carteDeBase, streakPalier: 14 });
      randomIntSimule.mockReturnValue(tirage);
      if (tirage === 99) {
        prisma.raffle.findFirst.mockResolvedValue({ id: 'raffle-open' });
      }

      const resultat = await service.preparer('user-1', 'carte-1');

      expect(resultat.carte.gainType).toBe(typeAttendu);
      expect(resultat.carte.gainMontant).toBe(montantAttendu);
    },
  );

  it.each([
    [30, 20],
    [40, 92],
    [50, 96],
  ])(
    'crédite le gain Premium de %i points au tirage %i',
    async (montant, tirage) => {
      mockCarte({ ...carteDeBase, streakPalier: 14 });
      randomIntSimule.mockReturnValue(tirage);

      await service.gratter('user-1', 'carte-1');

      expect(prisma.pointsTransaction.create).toHaveBeenCalledWith({
        data: { userId: 'user-1', type: 'CARTE_A_GRATTER', montant },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { soldePoints: { increment: montant } },
      });
    },
  );

  it.each([
    [5, 35],
    [10, 50],
    [15, 57],
  ])(
    'crédite exactement %i points au tirage %i',
    async (montantAttendu, tirage) => {
      mockCarte({
        ...carteDeBase,
        streakPalier: 7,
      });
      randomIntSimule.mockReturnValue(tirage);

      await service.gratter('user-1', 'carte-1');

      expect(prisma.pointsTransaction.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          type: 'CARTE_A_GRATTER',
          montant: montantAttendu,
        },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { soldePoints: { increment: montantAttendu } },
      });
    },
  );

  it('crédite des points quand le tirage tombe sur "points"', async () => {
    mockCarte({ ...carteDeBase });
    randomIntSimule.mockReturnValue(35); // Classic: 30-44 -> +5 points

    await service.gratter('user-1', 'carte-1');

    expect(prisma.pointsTransaction.create).toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalled();
    expect(prisma.raffleTicket.create).not.toHaveBeenCalled();
  });

  it('consigne une carte sans gain sans modifier le solde ni notifier de points', async () => {
    mockCarte({ ...carteDeBase });
    randomIntSimule.mockReturnValue(10); // Classic: 0-29 -> rien

    await service.gratter('user-1', 'carte-1');

    expect(prisma.pointsTransaction.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        type: 'CARTE_A_GRATTER',
        montant: 0,
      },
    });
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(realtime.notifierPoints).not.toHaveBeenCalled();
  });

  it('crée une carte Classic supplémentaire quand le gain ticket tombe sur une Classic', async () => {
    mockCarte({ ...carteDeBase, streakPalier: 7 });
    randomIntSimule.mockReturnValue(99); // >= 95 -> ticket

    const resultat = await service.gratter('user-1', 'carte-1');

    expect(prisma.scratchCard.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', streakPalier: 7 },
    });
    expect(prisma.raffle.findFirst).not.toHaveBeenCalled();
    expect(prisma.raffleTicket.create).not.toHaveBeenCalled();
    const appelsUpdateMany = prisma.scratchCard.updateMany.mock
      .calls as unknown as Array<Array<{ data: { gainType: string } }>>;
    expect(appelsUpdateMany[1]?.[0].data.gainType).toBe('scratch_card');
    expect(resultat.carteAGratterCree).toBe(true);
    expect(resultat.ticketCree).toBe(false);
    expect(prisma.pointsTransaction.create).not.toHaveBeenCalled();
  });

  it('ne crée pas la carte bonus si la carte source a été consommée concurremment', async () => {
    mockCarte({
      ...carteDeBase,
      streakPalier: 7,
    });
    randomIntSimule.mockReturnValue(99);
    await service.preparer('user-1', 'carte-1');
    prisma.scratchCard.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.gratter('user-1', 'carte-1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.scratchCard.create).not.toHaveBeenCalled();
  });

  it('convertit un gain ticket pré-attribué d’une Classic en carte à gratter', async () => {
    const cartePrepareeClassic = {
      ...carteDeBase,
      streakPalier: 7,
      gainType: 'TICKET',
      gainMontant: 1,
      gainPrepareAt: new Date(),
    };
    mockCarte(cartePrepareeClassic);

    const preparation = await service.preparer('user-1', 'carte-1');
    expect(preparation.carte.gainType).toBe('scratch_card');

    const resultat = await service.gratter('user-1', 'carte-1');

    expect(prisma.scratchCard.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', streakPalier: 7 },
    });
    expect(prisma.raffle.findFirst).not.toHaveBeenCalled();
    expect(resultat.carteAGratterCree).toBe(true);
  });

  it('attribue le ticket de tirage Premium au tirage ouvert sans le convertir en points', async () => {
    mockCarte({ ...carteDeBase, streakPalier: 14 });
    prisma.raffle.findFirst.mockResolvedValue({
      id: 'raffle-1',
      statut: RaffleStatus.OUVERT,
    });
    prisma.raffle.findUnique.mockResolvedValue({
      id: 'raffle-1',
      statut: RaffleStatus.OUVERT,
      dateOuverture: new Date(Date.now() - 60_000),
      dateTirage: new Date(Date.now() + 60_000),
    });
    randomIntSimule.mockReturnValue(99); // >= 95 -> ticket

    const resultat = await service.gratter('user-1', 'carte-1');

    expect(prisma.raffleTicket.create).toHaveBeenCalledWith({
      data: {
        raffleId: 'raffle-1',
        userId: 'user-1',
        sourceScratchCardId: 'carte-1',
      },
    });
    expect(prisma.raffle.findFirst).toHaveBeenCalled();
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.raffle.findUnique).toHaveBeenCalledWith({
      where: { id: 'raffle-1' },
      select: {
        id: true,
        statut: true,
        dateOuverture: true,
        dateTirage: true,
      },
    });
    expect(resultat.ticketCree).toBe(true);
    expect(resultat.carteAGratterCree).toBe(false);
    expect(prisma.scratchCard.create).not.toHaveBeenCalled();
    expect(prisma.pointsTransaction.create).not.toHaveBeenCalled();
  });

  it('valide le grattage Premium même si aucun tirage n’est ouvert', async () => {
    mockCarte({ ...carteDeBase, streakPalier: 14 });
    prisma.raffle.findFirst.mockResolvedValue(null);
    randomIntSimule.mockReturnValue(99);

    await expect(service.gratter('user-1', 'carte-1')).resolves.toMatchObject({
      ticketCree: true,
      carteAGratterCree: false,
    });
    expect(prisma.raffleTicket.create).toHaveBeenCalledWith({
      data: {
        raffleId: null,
        userId: 'user-1',
        sourceScratchCardId: 'carte-1',
      },
    });
    expect(prisma.pointsTransaction.create).not.toHaveBeenCalled();
    expect(prisma.raffle.findFirst).toHaveBeenCalledTimes(1);
    const recherche = (
      prisma.raffle.findFirst.mock.calls as unknown as Array<
        [
          {
            where: {
              statut: RaffleStatus;
              dateOuverture: { lte: Date };
              dateTirage: { gt: Date };
            };
            select: { id: true };
            orderBy: { dateTirage: 'asc' };
          },
        ]
      >
    )[0]?.[0];
    expect(recherche?.where.statut).toBe(RaffleStatus.OUVERT);
    expect(recherche?.where.dateOuverture.lte).toBeInstanceOf(Date);
    expect(recherche?.where.dateTirage.gt).toBeInstanceOf(Date);
    expect(recherche?.select.id).toBe(true);
    expect(recherche?.orderBy.dateTirage).toBe('asc');
    expect(
      (
        prisma.scratchCard.updateMany.mock.calls as unknown as Array<
          [{ data: { grattee?: boolean } }]
        >
      ).some(([args]) => args.data.grattee === true),
    ).toBe(true);
  });

  it('garde le ticket en attente si le tirage ferme pendant l’attente du verrou', async () => {
    mockCarte({ ...carteDeBase, streakPalier: 14 });
    prisma.raffle.findFirst.mockResolvedValue({ id: 'raffle-1' });
    prisma.raffle.findUnique.mockResolvedValue({
      id: 'raffle-1',
      statut: RaffleStatus.CLOTURE,
      dateOuverture: new Date(Date.now() - 60_000),
      dateTirage: new Date(Date.now() - 1),
    });
    randomIntSimule.mockReturnValue(99);

    await service.gratter('user-1', 'carte-1');

    expect(prisma.raffleTicket.create).toHaveBeenCalledWith({
      data: {
        raffleId: null,
        userId: 'user-1',
        sourceScratchCardId: 'carte-1',
      },
    });
  });

  // ─── Cas de test : liste des cartes disponibles ────────────────────────────
  it('liste uniquement les cartes non grattées', async () => {
    await service.lister('user-1');

    expect(prisma.scratchCard.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', grattee: false },
      }),
    );
  });

  it.each(approvalStates)(
    'liste les cartes Classic et Premium quel que soit le gate (%s)',
    async (approvalState) => {
      if (approvalState === undefined)
        delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
      else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalState;
      prisma.scratchCard.findMany.mockResolvedValue([
        { ...carteDeBase, streakPalier: 1 },
        { ...carteDeBase, id: 'carte-premium', streakPalier: 14 },
      ]);

      await expect(service.lister('user-1')).resolves.toEqual([
        { ...carteDeBase, streakPalier: 1 },
        { ...carteDeBase, id: 'carte-premium', streakPalier: 14 },
      ]);

      expect(prisma.scratchCard.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', grattee: false },
        }),
      );
    },
  );
});
