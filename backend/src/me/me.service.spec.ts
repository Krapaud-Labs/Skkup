import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { MeService } from './me.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

function dateIlYAMinutes(minutes: number): Date {
  return new Date(Date.now() - minutes * 60 * 1000);
}

type TransactionsActivityQuery = {
  where: {
    userId: string;
    createdAt: { gte: Date };
    OR: Array<
      | { type: { not: 'WATCH_TIME' } }
      | { type: 'WATCH_TIME'; watchSessionId: null }
    >;
  };
  take?: number;
};

type SessionsActivityQuery = {
  where: {
    userId: string;
    dureeValideeSecondes: { gt: number };
    dernierHeartbeatAt: { gte: Date };
  };
  orderBy: { dernierHeartbeatAt: 'desc' };
  select: Record<string, boolean>;
  take?: number;
};

function premierArgument<T>(mock: jest.Mock): T {
  const appels: unknown = mock.mock.calls;
  if (!Array.isArray(appels) || !Array.isArray(appels[0])) {
    throw new Error('Expected a mock call with arguments.');
  }
  const premier: unknown = appels[0][0];
  return premier as T;
}

// ─── Mise en place du module de test ─────────────────────────────────────────
describe('MeService', () => {
  const approvalBefore = process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
  let service: MeService;

  const utilisateurDeBase = {
    id: 'user-1',
    email: 'test@example.com',
    streakActuel: 0,
    streakMax: 0,
    derniereVisiteAt: null as Date | null,
    soldePoints: 0,
  };

  let prisma: {
    user: { findUnique: jest.Mock; update: jest.Mock; count: jest.Mock };
    pointsTransaction: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      groupBy: jest.Mock;
    };
    scratchCard: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      groupBy: jest.Mock;
    };
    raffleTicket: { findMany: jest.Mock; count: jest.Mock };
    watchSession: { aggregate: jest.Mock; findMany: jest.Mock };
    shopPurchase: { count: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  // Canal temps réel simulé : les notifications sont vérifiées à part
  // (voir realtime.gateway.spec.ts), ici on veut seulement isoler la
  // logique métier.
  let realtime: Record<string, jest.Mock>;

  beforeEach(async () => {
    process.env.SKKUP_LEGAL_RAFFLE_APPROVED = 'true';
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn((args: { data: Record<string, unknown> }) => ({
          ...utilisateurDeBase,
          ...args.data,
        })),
        count: jest.fn().mockResolvedValue(0),
      },
      pointsTransaction: {
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      scratchCard: {
        create: jest.fn((args: { data: Record<string, unknown> }) => ({
          id: 'carte-1',
          grattee: false,
          ...args.data,
        })),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      raffleTicket: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      watchSession: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { dureeValideeSecondes: 0 },
          _count: { _all: 0 },
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      shopPurchase: { count: jest.fn().mockResolvedValue(0) },
      $queryRaw: jest.fn().mockResolvedValue([{ pg_advisory_xact_lock: '' }]),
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
        MeService,
        { provide: PrismaService, useValue: prisma },
        { provide: RealtimeService, useValue: realtime },
      ],
    }).compile();

    service = module.get(MeService);
  });

  afterAll(() => {
    if (approvalBefore === undefined)
      delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
    else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalBefore;
  });

  // ─── Profil ────────────────────────────────────────────────────────────────
  it('retourne le profil sans exposer le passwordHash', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...utilisateurDeBase,
      pseudo: 'krapaud',
    });

    const profil = await service.profil('user-1');

    expect(profil).not.toHaveProperty('passwordHash');
    expect(profil).toHaveProperty('pendingEmail', null);
    const [[appel]] = prisma.user.findUnique.mock.calls as Array<
      [{ where: { id: string }; select: Record<string, unknown> }]
    >;
    expect(appel.where).toEqual({ id: 'user-1' });
    expect(appel.select.passwordHash).toBeUndefined();
    expect(appel.select).toMatchObject({
      id: true,
      email: true,
      pseudo: true,
      role: true,
      soldePoints: true,
      streakActuel: true,
      streakMax: true,
    });
  });

  it("refuse le profil si l'utilisateur est introuvable", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.profil('user-1')).rejects.toThrow(NotFoundException);
  });

  it('retourne uniquement les statistiques cumulées de l’utilisateur authentifié', async () => {
    prisma.user.findUnique.mockResolvedValue({ streakMax: 12 });
    prisma.watchSession.aggregate.mockResolvedValue({
      _sum: { dureeValideeSecondes: 7200 },
      _count: { _all: 3 },
    });
    prisma.raffleTicket.count.mockResolvedValue(4);
    prisma.scratchCard.groupBy.mockResolvedValue([
      { grattee: false, _count: { _all: 2 } },
      { grattee: true, _count: { _all: 5 } },
    ]);
    prisma.shopPurchase.count.mockResolvedValue(6);
    prisma.user.count.mockResolvedValue(7);

    await expect(service.resumeCompte('user-1')).resolves.toEqual({
      validatedWatchSeconds: 7200,
      validatedWatchSessions: 3,
      bestStreak: 12,
      raffleTickets: 4,
      scratchCardsTotal: 7,
      scratchCardsScratched: 5,
      purchases: 6,
      referrals: 7,
    });
    expect(prisma.watchSession.aggregate).toHaveBeenCalledWith({
      where: { userId: 'user-1', dureeValideeSecondes: { gt: 0 } },
      _sum: { dureeValideeSecondes: true },
      _count: { _all: true },
    });
    expect(prisma.raffleTicket.count).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
    expect(prisma.scratchCard.groupBy).toHaveBeenCalledWith({
      by: ['grattee'],
      where: { userId: 'user-1' },
      _count: { _all: true },
    });
    expect(prisma.shopPurchase.count).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
    expect(prisma.user.count).toHaveBeenCalledWith({
      where: { parrainId: 'user-1' },
    });
  });

  it('retourne le résumé dashboard sans données hors utilisateur', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      pseudo: 'krapaud',
      soldePoints: 42,
      streakActuel: 3,
      streakMax: 7,
      derniereVisiteAt: null,
    });
    prisma.watchSession.aggregate.mockResolvedValue({
      _sum: { dureeValideeSecondes: 3660 },
      _count: { _all: 4 },
    });
    prisma.pointsTransaction.findMany.mockResolvedValue([
      {
        id: 'tx-1',
        type: 'VISITE_QUOTIDIENNE',
        montant: 5,
        createdAt: new Date(),
        watchSession: null,
      },
    ]);
    prisma.watchSession.findMany.mockResolvedValue([
      {
        id: 'session-1',
        dernierHeartbeatAt: new Date(),
        platform: 'TWITCH',
        streamExternalId: 'channel-1',
        dureeValideeSecondes: 1800,
      },
    ]);
    prisma.pointsTransaction.groupBy.mockResolvedValue([
      { watchSessionId: 'session-1', _sum: { montant: 10 } },
    ]);
    prisma.raffleTicket.count.mockResolvedValue(2);
    prisma.scratchCard.count.mockResolvedValue(1);

    const resultat = await service.resumeDashboard('user-1');

    expect(resultat.visionnage).toEqual({
      secondesValidees: 3660,
      sessions: 4,
    });
    expect(resultat.activite).toEqual({
      ticketsTirage: 2,
      cartesAGratterDisponibles: 1,
    });
    expect(
      resultat.transactionsRecentes.find((activity) => activity.session)
        ?.session,
    ).toEqual({
      platform: 'TWITCH',
      streamExternalId: 'channel-1',
      dureeValideeSecondes: 1800,
    });
    expect(prisma.watchSession.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1' } }),
    );
    const transactionsQuery = premierArgument<TransactionsActivityQuery>(
      prisma.pointsTransaction.findMany,
    );
    expect(transactionsQuery.where.userId).toBe('user-1');
    expect(transactionsQuery.where.OR).toEqual([
      { type: { not: 'WATCH_TIME' } },
      { type: 'WATCH_TIME', watchSessionId: null },
    ]);
    expect(transactionsQuery.take).toBeUndefined();
    const dateDebut = transactionsQuery.where.createdAt.gte;
    const dureeFenetreMs = 7 * 24 * 60 * 60 * 1000;
    expect(dateDebut.getTime()).toBeLessThanOrEqual(
      Date.now() - dureeFenetreMs,
    );
    expect(dateDebut.getTime()).toBeGreaterThanOrEqual(
      Date.now() - dureeFenetreMs - 20,
    );
  });

  it('conserve les transactions WATCH_TIME sans session liée', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      pseudo: 'krapaud',
      soldePoints: 42,
      streakActuel: 3,
      streakMax: 7,
      derniereVisiteAt: null,
    });
    const createdAt = dateIlYAMinutes(15);
    prisma.pointsTransaction.findMany.mockResolvedValue([
      {
        id: 'watch-without-session',
        watchSessionId: null,
        type: 'WATCH_TIME',
        montant: 10,
        createdAt,
        watchSession: null,
      },
    ]);

    const resultat = await service.resumeDashboard('user-1');

    expect(resultat.transactionsRecentes).toEqual([
      {
        id: 'watch-without-session',
        type: 'WATCH_TIME',
        montant: 10,
        createdAt,
        session: null,
      },
    ]);
  });

  it('inclut une activité de visionnage validée sans points dans le résumé', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      pseudo: 'krapaud',
      soldePoints: 42,
      streakActuel: 3,
      streakMax: 7,
      derniereVisiteAt: null,
    });
    const dernierHeartbeatAt = dateIlYAMinutes(15);
    prisma.watchSession.findMany.mockResolvedValue([
      {
        id: 'session-zero',
        dernierHeartbeatAt,
        platform: 'TWITCH',
        streamExternalId: 'channel-zero',
        dureeValideeSecondes: 1800,
      },
    ]);

    const resultat = await service.resumeDashboard('user-1');

    expect(resultat.profil.soldePoints).toBe(42);
    expect(resultat.transactionsRecentes).toEqual([
      {
        id: 'watch-session:session-zero',
        type: 'WATCH_TIME',
        montant: 0,
        createdAt: dernierHeartbeatAt,
        session: {
          platform: 'TWITCH',
          streamExternalId: 'channel-zero',
          dureeValideeSecondes: 1800,
        },
      },
    ]);
    const transactionsQuery = premierArgument<TransactionsActivityQuery>(
      prisma.pointsTransaction.findMany,
    );
    const sessionsQuery = premierArgument<SessionsActivityQuery>(
      prisma.watchSession.findMany,
    );
    expect(sessionsQuery.where.userId).toBe('user-1');
    expect(sessionsQuery.where.dureeValideeSecondes).toEqual({ gt: 0 });
    expect(sessionsQuery.where.dernierHeartbeatAt.gte).toBeInstanceOf(Date);
    expect(sessionsQuery.orderBy).toEqual({ dernierHeartbeatAt: 'desc' });
    expect(sessionsQuery.select).toEqual({
      id: true,
      dernierHeartbeatAt: true,
      platform: true,
      streamExternalId: true,
      dureeValideeSecondes: true,
    });
    expect(sessionsQuery.take).toBeUndefined();
    expect(sessionsQuery.where.dernierHeartbeatAt.gte).toEqual(
      transactionsQuery.where.createdAt.gte,
    );
  });

  it('garde le crédit positif existant et ne duplique pas sa session', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      pseudo: 'krapaud',
      soldePoints: 52,
      streakActuel: 3,
      streakMax: 7,
      derniereVisiteAt: null,
    });
    prisma.pointsTransaction.groupBy.mockResolvedValue([
      { watchSessionId: 'session-positive', _sum: { montant: 10 } },
    ]);
    const dernierHeartbeatAt = dateIlYAMinutes(15);
    prisma.watchSession.findMany.mockResolvedValue([
      {
        id: 'session-positive',
        dernierHeartbeatAt,
        platform: 'YOUTUBE',
        streamExternalId: 'channel-positive',
        dureeValideeSecondes: 3600,
      },
    ]);

    const resultat = await service.resumeDashboard('user-1');

    expect(resultat.profil.soldePoints).toBe(52);
    expect(resultat.transactionsRecentes).toHaveLength(1);
    expect(resultat.transactionsRecentes[0]).toMatchObject({
      id: 'watch-session:session-positive',
      montant: 10,
      createdAt: dernierHeartbeatAt,
      session: { platform: 'YOUTUBE' },
    });
  });

  it('fusionne et trie toutes les activités de la fenêtre récente sans plafond de cinq', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      pseudo: 'krapaud',
      soldePoints: 42,
      streakActuel: 3,
      streakMax: 7,
      derniereVisiteAt: null,
    });
    const dernierHeartbeatZero = dateIlYAMinutes(10);
    const dernierHeartbeatPartage = dateIlYAMinutes(30);
    prisma.pointsTransaction.findMany.mockResolvedValue([
      {
        id: 'tx-daily',
        watchSessionId: null,
        type: 'VISITE_QUOTIDIENNE',
        montant: 5,
        createdAt: dateIlYAMinutes(60),
        watchSession: null,
      },
      ...['2', '3', '4'].map((hour, index) => ({
        id: `tx-daily-${index + 2}`,
        watchSessionId: null,
        type: 'VISITE_QUOTIDIENNE',
        montant: 5,
        createdAt: dateIlYAMinutes(Number(hour) * 60),
        watchSession: null,
      })),
    ]);
    prisma.pointsTransaction.groupBy.mockResolvedValue([
      { watchSessionId: 'session-shared', _sum: { montant: 5 } },
    ]);
    prisma.watchSession.findMany.mockResolvedValue([
      {
        id: 'session-shared',
        dernierHeartbeatAt: dernierHeartbeatPartage,
        platform: 'TWITCH',
        streamExternalId: 'shared',
        dureeValideeSecondes: 3600,
      },
      {
        id: 'session-zero',
        dernierHeartbeatAt: dernierHeartbeatZero,
        platform: 'KICK',
        streamExternalId: 'zero',
        dureeValideeSecondes: 120,
      },
    ]);

    const resultat = await service.resumeDashboard('user-1');

    expect(
      resultat.transactionsRecentes.map((activity) => activity.id),
    ).toEqual([
      'watch-session:session-zero',
      'watch-session:session-shared',
      'tx-daily',
      'tx-daily-2',
      'tx-daily-3',
      'tx-daily-4',
    ]);
    expect(resultat.transactionsRecentes).toHaveLength(6);
    expect(resultat.transactionsRecentes[1].createdAt).toEqual(
      dernierHeartbeatPartage,
    );
    expect(resultat.transactionsRecentes[1].montant).toBe(5);
    expect(
      resultat.transactionsRecentes.filter(
        (activity) => activity.session?.streamExternalId === 'shared',
      ),
    ).toHaveLength(1);
  });

  it('somme tous les crédits liés, même hors des cinq transactions globales', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      pseudo: 'krapaud',
      soldePoints: 52,
      streakActuel: 3,
      streakMax: 7,
      derniereVisiteAt: null,
    });
    prisma.pointsTransaction.findMany.mockResolvedValue(
      ['10', '09', '08', '07', '06', '05'].map((hour, index) => ({
        id: `tx-daily-${index}`,
        watchSessionId: null,
        type: 'VISITE_QUOTIDIENNE',
        montant: 5,
        createdAt: dateIlYAMinutes((10 - Number(hour)) * 60),
        watchSession: null,
      })),
    );
    // Prisma groupBy renvoie la somme de deux crédits liés historiques: 10 + 15.
    prisma.pointsTransaction.groupBy.mockResolvedValue([
      { watchSessionId: 'session-recent', _sum: { montant: 25 } },
    ]);
    const dernierHeartbeatAt = dateIlYAMinutes(15);
    prisma.watchSession.findMany.mockResolvedValue([
      {
        id: 'session-recent',
        dernierHeartbeatAt,
        platform: 'TWITCH',
        streamExternalId: 'recent-channel',
        dureeValideeSecondes: 3600,
      },
    ]);

    const resultat = await service.resumeDashboard('user-1');
    const activiteSession = resultat.transactionsRecentes.find(
      (activity) => activity.session?.streamExternalId === 'recent-channel',
    );

    expect(activiteSession).toMatchObject({
      id: 'watch-session:session-recent',
      type: 'WATCH_TIME',
      montant: 25,
      createdAt: dernierHeartbeatAt,
    });
    expect(resultat.transactionsRecentes).toHaveLength(7);
    expect(
      resultat.transactionsRecentes.filter(
        (activity) => activity.session?.streamExternalId === 'recent-channel',
      ),
    ).toHaveLength(1);
    expect(prisma.pointsTransaction.groupBy).toHaveBeenCalledWith({
      by: ['watchSessionId'],
      where: {
        userId: 'user-1',
        type: 'WATCH_TIME',
        watchSessionId: { in: ['session-recent'] },
      },
      _sum: { montant: true },
    });
  });

  it('agrège les récompenses sans quitter le périmètre de l’utilisateur', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      pseudo: 'krapaud',
      soldePoints: 42,
      streakActuel: 3,
      streakMax: 7,
    });
    prisma.scratchCard.findMany.mockResolvedValue([
      { id: 'card-1', userId: 'user-1' },
    ]);
    prisma.pointsTransaction.findMany.mockResolvedValue([
      { id: 'tx-1', userId: 'user-1', montant: 5 },
    ]);
    prisma.raffleTicket.findMany.mockResolvedValue([]);

    const resultat = await service.resumeRecompenses('user-1', 99);

    expect(resultat.profil.pseudo).toBe('krapaud');
    expect(resultat.cartes).toHaveLength(1);
    expect(resultat.transactions).toHaveLength(1);
    expect(resultat.limite).toBe(20);
    expect(prisma.scratchCard.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', grattee: false },
        take: 20,
      }),
    );
  });

  it("refuse l'agrégat si l'utilisateur n'existe plus", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.resumeRecompenses('user-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  // ─── Historique de points ──────────────────────────────────────────────────
  it("filtre l'historique sur l'utilisateur authentifié et pagine par défaut", async () => {
    prisma.pointsTransaction.findMany.mockResolvedValue([
      { id: 'tx-1', userId: 'user-1', montant: 5 },
    ]);
    prisma.pointsTransaction.count.mockResolvedValue(1);

    const resultat = await service.historiquePoints('user-1');

    expect(prisma.pointsTransaction.findMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      orderBy: { createdAt: 'desc' },
      skip: 0,
      take: 20,
    });
    expect(prisma.pointsTransaction.count).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
    expect(resultat).toMatchObject({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });
    expect(resultat.transactions).toHaveLength(1);
  });

  it("applique la page et la limite demandées sur l'historique", async () => {
    prisma.pointsTransaction.count.mockResolvedValue(25);

    const resultat = await service.historiquePoints('user-1', 3, 10);

    expect(prisma.pointsTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 10 }),
    );
    expect(resultat.totalPages).toBe(3);
  });

  it('plafonne la limite demandée', async () => {
    await service.historiquePoints('user-1', 1, 5000);

    expect(prisma.pointsTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('retombe sur les valeurs par défaut pour une pagination invalide', async () => {
    await service.historiquePoints('user-1', 0, 0);

    expect(prisma.pointsTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 20 }),
    );
  });

  // ─── Tickets de tirage ─────────────────────────────────────────────────────
  it("filtre les tickets de tirage sur l'utilisateur authentifié et pagine par défaut", async () => {
    prisma.raffleTicket.findMany.mockResolvedValue([
      {
        id: 'ticket-1',
        createdAt: new Date('2026-01-01'),
        raffle: { id: 'raffle-1', titre: 'Tirage hebdo', statut: 'OUVERT' },
        winner: null,
      },
    ]);
    prisma.raffleTicket.count.mockResolvedValue(1);

    const resultat = await service.mesTicketsTirage('user-1');

    expect(prisma.raffleTicket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        skip: 0,
        take: 20,
      }),
    );
    expect(prisma.raffleTicket.count).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
    expect(resultat.tickets).toEqual([
      {
        ticketId: 'ticket-1',
        raffleId: 'raffle-1',
        raffleTitre: 'Tirage hebdo',
        raffleStatut: 'OUVERT',
        obtenuLe: new Date('2026-01-01'),
        gagnant: false,
        lot: null,
      },
    ]);
    expect(resultat).toMatchObject({ page: 1, limit: 20, total: 1 });
  });

  it('signale un ticket gagnant avec le lot associé', async () => {
    prisma.raffleTicket.findMany.mockResolvedValue([
      {
        id: 'ticket-2',
        createdAt: new Date('2026-01-02'),
        raffle: { id: 'raffle-1', titre: 'Tirage hebdo', statut: 'TIRE' },
        winner: { lot: { id: 'lot-1', nom: 'Casque gaming' } },
      },
    ]);
    prisma.raffleTicket.count.mockResolvedValue(1);

    const resultat = await service.mesTicketsTirage('user-1');

    expect(resultat.tickets[0]).toMatchObject({
      gagnant: true,
      lot: { id: 'lot-1', nom: 'Casque gaming' },
    });
  });

  it('applique la page et la limite demandées sur les tickets de tirage', async () => {
    prisma.raffleTicket.count.mockResolvedValue(25);

    const resultat = await service.mesTicketsTirage('user-1', 3, 10);

    expect(prisma.raffleTicket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 10 }),
    );
    expect(resultat.totalPages).toBe(3);
  });

  it('plafonne la limite demandée sur les tickets de tirage', async () => {
    await service.mesTicketsTirage('user-1', 1, 5000);

    expect(prisma.raffleTicket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  // ─── Visite quotidienne ────────────────────────────────────────────────────
  it("refuse le check-in si l'utilisateur est introuvable", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.checkinQuotidien('user-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('attribue le ticket Classic quotidien à la première visite', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...utilisateurDeBase });

    const resultat = await service.checkinQuotidien('user-1');

    expect(resultat.streakActuel).toBe(1);
    expect(resultat.pointsCredites).toBeGreaterThan(0);
    expect(prisma.pointsTransaction.create).toHaveBeenCalled();
    expect(prisma.scratchCard.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', streakPalier: 1 },
    });
    expect(resultat.carteDebloquee).toMatchObject({ streakPalier: 1 });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('garde le bonus quotidien mais n’attribue aucune carte sans approbation juridique', async () => {
    delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
    prisma.user.findUnique.mockResolvedValue({ ...utilisateurDeBase });

    const resultat = await service.checkinQuotidien('user-1');

    expect(resultat.pointsCredites).toBe(5);
    expect(resultat.cartesDebloquees).toEqual([]);
    expect(prisma.scratchCard.create).not.toHaveBeenCalled();
  });

  it('refuse l’inscription directe à un tirage tant que le gate juridique est fermé', async () => {
    delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;

    await expect(service.inscrireTirage('user-1', 'raffle-1')).rejects.toThrow(
      'Les participations aux tirages sont suspendues.',
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('verrouille le compte avant de lire le check-in', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...utilisateurDeBase });

    await service.checkinQuotidien('user-1');

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.user.findUnique.mock.invocationCallOrder[0],
    );
  });

  it('notifie points, streak et carte débloquée dans la room privée', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...utilisateurDeBase });

    await service.checkinQuotidien('user-1');

    expect(realtime.notifierPoints).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ type: 'VISITE_QUOTIDIENNE' }),
    );
    expect(realtime.notifierStreak).toHaveBeenCalledWith('user-1', {
      streakActuel: 1,
      streakMax: 1,
    });
    expect(realtime.notifierCarteDebloquee).toHaveBeenCalledWith('user-1', {
      carteId: 'carte-1',
      streakPalier: 1,
    });
  });

  it('attribue un ticket Classic quotidien hors palier (streak à 2)', async () => {
    const hier = new Date();
    hier.setDate(hier.getDate() - 1);
    hier.setHours(12, 0, 0, 0);

    prisma.user.findUnique.mockResolvedValue({
      ...utilisateurDeBase,
      streakActuel: 1,
      streakMax: 1,
      derniereVisiteAt: hier,
    });

    const resultat = await service.checkinQuotidien('user-1');

    expect(resultat.streakActuel).toBe(2);
    expect(prisma.scratchCard.create).toHaveBeenCalledTimes(1);
    expect(prisma.scratchCard.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', streakPalier: 2 },
    });
    expect(resultat.carteDebloquee).toMatchObject({ streakPalier: 2 });
  });

  it.each([
    [3, [3, 3]],
    [7, [7, 7, 7]],
    [14, [13, 13, 13, 14]],
    [30, [13, 13, 13, 30, 30]],
  ])('attribue le quota journalier du palier %i', async (streak, paliers) => {
    const hier = new Date();
    hier.setDate(hier.getDate() - 1);
    hier.setHours(12, 0, 0, 0);
    prisma.user.findUnique.mockResolvedValue({
      ...utilisateurDeBase,
      streakActuel: streak - 1,
      streakMax: streak - 1,
      derniereVisiteAt: hier,
    });

    await service.checkinQuotidien('user-1');

    expect(prisma.scratchCard.create).toHaveBeenCalledTimes(paliers.length);
    const calls = prisma.scratchCard.create.mock.calls as unknown as Array<
      [{ data: { streakPalier: number } }]
    >;
    expect(calls.map(([args]) => args.data.streakPalier)).toEqual(paliers);
  });

  it('incrémente le streak pour une visite consécutive (hier)', async () => {
    const hier = new Date();
    hier.setDate(hier.getDate() - 1);
    hier.setHours(12, 0, 0, 0);

    prisma.user.findUnique.mockResolvedValue({
      ...utilisateurDeBase,
      streakActuel: 4,
      streakMax: 4,
      derniereVisiteAt: hier,
    });

    const resultat = await service.checkinQuotidien('user-1');

    expect(resultat.streakActuel).toBe(5);
    expect(resultat.streakMax).toBe(5);
  });

  it('remet le streak à 1 si un jour a été manqué', async () => {
    const avantHier = new Date();
    avantHier.setDate(avantHier.getDate() - 2);
    avantHier.setHours(12, 0, 0, 0);

    prisma.user.findUnique.mockResolvedValue({
      ...utilisateurDeBase,
      streakActuel: 10,
      streakMax: 10,
      derniereVisiteAt: avantHier,
    });

    const resultat = await service.checkinQuotidien('user-1');

    expect(resultat.streakActuel).toBe(1);
    expect(resultat.streakMax).toBe(10);
  });

  it('refuse un second check-in le même jour', async () => {
    const ceMatin = new Date();
    ceMatin.setHours(6, 0, 0, 0);

    prisma.user.findUnique.mockResolvedValue({
      ...utilisateurDeBase,
      streakActuel: 2,
      derniereVisiteAt: ceMatin,
    });

    await expect(service.checkinQuotidien('user-1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.pointsTransaction.create).not.toHaveBeenCalled();
  });
});
