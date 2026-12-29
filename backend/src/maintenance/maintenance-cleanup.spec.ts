import { nettoyerEtatsTemporaires } from './maintenance-cleanup';
import { RaffleStatus } from '../../generated/prisma/enums';

describe('nettoyerEtatsTemporaires', () => {
  function creerPrisma(acquired = true) {
    const watchFindMany = jest.fn().mockResolvedValue([]);
    const fraudFindMany = jest.fn().mockResolvedValue([]);
    const ticketFindMany = jest.fn().mockResolvedValue([]);
    const userFindMany = jest.fn().mockResolvedValue([]);
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ acquired }]),
      oAuthState: {
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
        count: jest.fn().mockResolvedValue(2),
      },
      extensionPairingToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 3 }),
        count: jest.fn().mockResolvedValue(3),
      },
      authSession: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            Array.from({ length: 4 }, (_, i) => ({ id: `s${i}` })),
          ),
        deleteMany: jest.fn().mockResolvedValue({ count: 4 }),
      },
      watchSession: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: watchFindMany,
        count: jest.fn().mockResolvedValue(0),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      fraudFlag: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findMany: fraudFindMany,
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      raffleTicket: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findMany: ticketFindMany,
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      raffleDrawParticipant: {
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      raffleServerSeed: {
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      contentAuditEvent: {
        findMany: jest.fn().mockResolvedValue([{ id: 'old-audit' }]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      contentVersion: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'expired-old', contentId: 'published', version: 1 },
          { id: 'active-current', contentId: 'published', version: 2 },
          { id: 'held-old', contentId: 'draft', version: 1 },
        ]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      announcement: {
        findMany: jest.fn().mockResolvedValue([{ id: 'expired-announcement' }]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      raffleDrawAudit: {
        findMany: jest.fn().mockResolvedValue([{ id: 'old-draw-audit' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      sponsor: {
        findMany: jest.fn().mockResolvedValue([{ id: 'expired-sponsor' }]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      managedContent: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'published', version: 2 },
          { id: 'draft', version: 2 },
        ]),
      },
      pointsTransaction: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn().mockResolvedValue(0),
      },
      user: {
        findMany: userFindMany,
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      raffleWinner: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      shopPurchase: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn().mockResolvedValue(0),
      },
      scratchCard: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      emailVerificationToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
      },
      emailChangeToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
      },
      passwordResetToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
      },
      extensionPairing: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
      },
      _findMany: { watchFindMany, fraudFindMany, ticketFindMany, userFindMany },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    };
    return { prisma, tx };
  }

  it('ignore une exécution concurrente sans modifier la base', async () => {
    const { prisma, tx } = creerPrisma(false);

    const resultat = await nettoyerEtatsTemporaires(prisma as never);

    expect(resultat).toMatchObject({
      ignore: true,
      raison: 'execution_concurrente',
    });
    expect(tx.oAuthState.deleteMany).not.toHaveBeenCalled();
    expect(tx.extensionPairingToken.deleteMany).not.toHaveBeenCalled();
    expect(tx.watchSession.updateMany).not.toHaveBeenCalled();
  });

  it('purge les audits de contenu de plus de 365 jours de façon idempotente', async () => {
    const { prisma, tx } = creerPrisma();
    const now = new Date('2026-12-23T00:00:00.000Z');
    await nettoyerEtatsTemporaires(prisma as never, now);
    await nettoyerEtatsTemporaires(prisma as never, now);
    expect(tx.contentAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({
          createdAt: {
            lte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
          },
        }),
        take: 500,
      }),
    );
    expect(tx.contentAuditEvent.deleteMany).toHaveBeenCalledTimes(2);
  });

  it('purge seulement les versions expirées non courantes après contrôle du hold', async () => {
    const { prisma, tx } = creerPrisma();
    const now = new Date('2026-12-23T00:00:00.000Z');
    await nettoyerEtatsTemporaires(prisma as never, now);
    expect(tx.contentVersion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({
          supersededAt: {
            lte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
          },
          OR: [{ legalHoldUntil: null }, { legalHoldUntil: { lte: now } }],
        }),
      }),
    );
    expect(tx.contentVersion.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['expired-old', 'held-old'] } },
    });
  });

  it('détache les acteurs des audits de tirage après 365 jours en gardant les preuves', async () => {
    const { prisma, tx } = creerPrisma();
    const now = new Date('2026-12-23T00:00:00.000Z');
    await nettoyerEtatsTemporaires(prisma as never, now);
    expect(tx.raffleDrawAudit.findMany).toHaveBeenCalledWith({
      where: {
        adminUserId: { not: null },
        executedAt: {
          lte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
        },
      },
      orderBy: { executedAt: 'asc' },
      take: 500,
      select: { id: true },
    });
    expect(tx.raffleDrawAudit.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['old-draw-audit'] }, adminUserId: { not: null } },
      data: { adminUserId: null },
    });
  });

  it('purge par lots le manifeste après 365 jours de publication du résultat', async () => {
    const { prisma, tx } = creerPrisma();
    const now = new Date('2026-12-23T00:00:00.000Z');
    tx.raffleDrawParticipant.findMany.mockResolvedValue([
      { raffleId: 'raffle-old', ticketId: 'ticket-old' },
    ]);
    tx.raffleDrawParticipant.deleteMany.mockResolvedValue({ count: 1 });
    tx.raffleServerSeed.findMany.mockResolvedValue([
      { raffleId: 'raffle-old' },
    ]);
    tx.raffleServerSeed.deleteMany.mockResolvedValue({ count: 1 });

    const result = await nettoyerEtatsTemporaires(prisma as never, now);

    expect(result.participantsTirageSupprimes).toBe(1);
    expect(result.grainesServeurSupprimees).toBe(1);
    expect(tx.raffleDrawParticipant.findMany).toHaveBeenCalledWith({
      where: {
        raffle: {
          is: {
            statut: RaffleStatus.TIRE,
            resultatPublieAt: {
              lte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
            },
          },
        },
      },
      orderBy: [{ raffleId: 'asc' }, { position: 'asc' }],
      take: 500,
      select: { raffleId: true, ticketId: true },
    });
    expect(tx.raffleServerSeed.findMany).toHaveBeenCalledWith({
      where: {
        raffle: {
          is: {
            statut: RaffleStatus.TIRE,
            resultatPublieAt: {
              lte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
            },
          },
        },
      },
      orderBy: { raffleId: 'asc' },
      take: 500,
      select: { raffleId: true },
    });
    expect(tx.raffleServerSeed.deleteMany).toHaveBeenCalledWith({
      where: { raffleId: { in: ['raffle-old'] } },
    });
    expect(tx.raffleDrawParticipant.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [{ raffleId: 'raffle-old', ticketId: 'ticket-old' }],
      },
    });
  });

  it('purge seulement les annonces archivées depuis 365 jours par lots', async () => {
    const { prisma, tx } = creerPrisma();
    const now = new Date('2026-12-23T00:00:00.000Z');
    await nettoyerEtatsTemporaires(prisma as never, now);
    expect(tx.announcement.findMany).toHaveBeenCalledWith({
      where: {
        status: 'ARCHIVED',
        archivedAt: {
          lte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
        },
      },
      orderBy: { archivedAt: 'asc' },
      take: 500,
      select: { id: true },
    });
    expect(tx.announcement.deleteMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['expired-announcement'] },
        status: 'ARCHIVED',
        archivedAt: {
          lte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
        },
      },
    });
  });

  it('purge seulement les sponsors inactifs échus sans lot associé', async () => {
    const { prisma, tx } = creerPrisma();
    const now = new Date('2026-12-23T00:00:00.000Z');
    await nettoyerEtatsTemporaires(prisma as never, now);
    const cutoff = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    expect(tx.sponsor.findMany).toHaveBeenCalledWith({
      where: {
        actif: false,
        deactivatedAt: { lte: cutoff },
        lots: { none: {} },
      },
      orderBy: { deactivatedAt: 'asc' },
      take: 500,
      select: { id: true },
    });
    expect(tx.sponsor.deleteMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['expired-sponsor'] },
        actif: false,
        deactivatedAt: { lte: cutoff },
        lots: { none: {} },
      },
    });
  });

  it('purge les états retenus et clôt les sessions inactives', async () => {
    const { prisma, tx } = creerPrisma();
    const maintenant = new Date('2026-09-05T20:00:00.000Z');

    const resultat = await nettoyerEtatsTemporaires(
      prisma as never,
      maintenant,
    );

    expect(resultat).toEqual({
      ignore: false,
      oauthStatesSupprimes: 2,
      codesAppariementSupprimes: 3,
      sessionsCloturees: 1,
      sessionsAuthSupprimees: 4,
      sessionsVisionnageSupprimees: 0,
      signauxFraudeSupprimes: 0,
      ticketsNonGagnantsSupprimes: 0,
      contentAuditEventsSupprimes: 1,
      contentVersionsSupprimees: 1,
      auditsTirageAnonymises: 1,
      annoncesArchiveesSupprimees: 1,
      sponsorsSupprimes: 1,
      gagnantsAnonymises: 0,
      participantsTirageSupprimes: 0,
      grainesServeurSupprimees: 0,
      achatsExpires: 0,
      dryRun: false,
      jetonsEmailSupprimes: 3,
      appareilsExtensionSupprimes: 1,
      avertissementsInactiviteEnvoyes: 0,
      avertissementsInactiviteEnAttente: 0,
      comptesAnonymises: 0,
      ledgerPointsExpiresPlanifies: 0,
      ledgerPointsSupprimes: 0,
    });
    expect(tx.oAuthState.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { expiresAt: { lt: new Date('2026-09-04T20:00:00.000Z') } },
          { consumedAt: { lt: new Date('2026-09-04T20:00:00.000Z') } },
        ],
      },
    });
    expect(tx.extensionPairingToken.deleteMany).toHaveBeenCalled();
    expect(tx.watchSession.updateMany).toHaveBeenCalledWith({
      where: {
        statut: 'EN_COURS',
        dernierHeartbeatAt: { lt: new Date('2026-09-05T19:50:00.000Z') },
      },
      data: { statut: 'TERMINEE', dernierHeartbeatAt: maintenant },
    });
    expect(tx.authSession.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { expiresAt: { lt: new Date('2026-08-29T20:00:00.000Z') } },
          { revokedAt: { lt: new Date('2026-08-29T20:00:00.000Z') } },
        ],
      },
      orderBy: { expiresAt: 'asc' },
      take: 500,
      select: { id: true },
    });
    expect(tx.authSession.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['s0', 's1', 's2', 's3'] } },
    });
  });

  it('propage une erreur pour laisser BullMQ appliquer ses reprises', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(new Error('base indisponible')),
    };

    await expect(nettoyerEtatsTemporaires(prisma as never)).rejects.toThrow(
      'base indisponible',
    );
  });

  it('applique seuils stricts, holds fraude et exclusion des gagnants par lots de 500', async () => {
    const { prisma, tx } = creerPrisma();
    const maintenant = new Date('2026-09-05T20:00:00.000Z');
    const watchIds = Array.from({ length: 500 }, (_, i) => ({ id: `w${i}` }));
    const fraudIds = Array.from({ length: 500 }, (_, i) => ({ id: `f${i}` }));
    const ticketIds = Array.from({ length: 500 }, (_, i) => ({ id: `t${i}` }));
    tx._findMany.watchFindMany.mockResolvedValue(watchIds);
    tx._findMany.fraudFindMany.mockResolvedValue(fraudIds);
    tx._findMany.ticketFindMany.mockResolvedValue(ticketIds);
    tx.watchSession.deleteMany.mockResolvedValue({ count: 500 });
    tx.fraudFlag.deleteMany.mockResolvedValue({ count: 500 });
    tx.raffleTicket.deleteMany.mockResolvedValue({ count: 500 });

    const result = await nettoyerEtatsTemporaires(prisma as never, maintenant);

    expect(result.sessionsVisionnageSupprimees).toBe(500);
    expect(result.signauxFraudeSupprimes).toBe(500);
    expect(result.ticketsNonGagnantsSupprimes).toBe(500);
    expect(tx.watchSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 500 }),
    );
    expect(tx.watchSession.findMany).toHaveBeenCalledWith({
      where: {
        statut: { not: 'EN_COURS' },
        dernierHeartbeatAt: { lt: new Date('2026-06-07T20:00:00.000Z') },
        fraudFlags: { none: { statut: 'OUVERTE' } },
      },
      orderBy: { dernierHeartbeatAt: 'asc' },
      take: 500,
      select: { id: true },
    });
    expect(tx.fraudFlag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          statut: { not: 'OUVERTE' },
          examineeAt: { lt: new Date('2025-09-05T20:00:00.000Z') },
        },
        take: 500,
      }),
    );
    expect(tx.raffleTicket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 500 }),
    );
    expect(tx.raffleTicket.findMany).toHaveBeenCalledWith({
      where: {
        createdAt: { lt: new Date('2026-06-07T20:00:00.000Z') },
        winner: { is: null },
        raffle: {
          statut: { in: [RaffleStatus.TIRE, RaffleStatus.RONDE_MANQUEE] },
          dateTirage: { lt: new Date('2026-06-07T20:00:00.000Z') },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 500,
      select: { id: true },
    });
    expect(tx.pointsTransaction.updateMany).toHaveBeenCalledWith({
      where: { watchSessionId: { in: watchIds.map(({ id }) => id) } },
      data: { watchSessionId: null },
    });
  });

  it('dry-run compte les candidats sans appeler aucune écriture', async () => {
    const { prisma, tx } = creerPrisma();
    tx.raffleWinner.findMany.mockResolvedValue([
      { id: 'winner-dry-run', ticketId: 'ticket-dry-run' },
    ]);
    tx.shopPurchase.count.mockResolvedValue(2);
    tx._findMany.watchFindMany.mockResolvedValue([{ id: 'w1' }]);
    tx._findMany.fraudFindMany.mockResolvedValue([{ id: 'f1' }]);
    tx._findMany.ticketFindMany.mockResolvedValue([{ id: 't1' }]);
    const result = await nettoyerEtatsTemporaires(
      prisma as never,
      new Date('2026-09-05T20:00:00Z'),
      { dryRun: true },
    );

    expect(result).toMatchObject({
      dryRun: true,
      sessionsVisionnageSupprimees: 1,
      signauxFraudeSupprimes: 1,
      ticketsNonGagnantsSupprimes: 1,
      gagnantsAnonymises: 1,
      achatsExpires: 2,
      jetonsEmailSupprimes: 3,
      appareilsExtensionSupprimes: 1,
    });
    expect(tx.emailVerificationToken.count).toHaveBeenCalledWith({
      where: {
        OR: [
          { expiresAt: { lt: new Date('2026-09-04T20:00:00.000Z') } },
          { consumedAt: { lt: new Date('2026-09-04T20:00:00.000Z') } },
        ],
      },
    });
    expect(tx.emailChangeToken.count).toHaveBeenCalled();
    expect(tx.passwordResetToken.count).toHaveBeenCalled();
    expect(tx.extensionPairing.count).toHaveBeenCalledWith({
      where: {
        OR: [
          { expireAt: { lt: new Date('2026-08-29T20:00:00.000Z') } },
          { revoqueAt: { lt: new Date('2026-08-29T20:00:00.000Z') } },
        ],
      },
    });
    expect(tx.oAuthState.deleteMany).not.toHaveBeenCalled();
    expect(tx.extensionPairingToken.deleteMany).not.toHaveBeenCalled();
    expect(tx.watchSession.updateMany).not.toHaveBeenCalled();
    expect(tx.watchSession.deleteMany).not.toHaveBeenCalled();
    expect(tx.fraudFlag.deleteMany).not.toHaveBeenCalled();
    expect(tx.raffleTicket.deleteMany).not.toHaveBeenCalled();
    expect(tx.raffleWinner.update).not.toHaveBeenCalled();
    expect(tx.shopPurchase.deleteMany).not.toHaveBeenCalled();
    expect(tx.pointsTransaction.updateMany).not.toHaveBeenCalled();
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });

  it('conserve 90 jours une session ancienne clôturée maintenant', async () => {
    const { prisma, tx } = creerPrisma();
    await nettoyerEtatsTemporaires(
      prisma as never,
      new Date('2026-09-05T20:00:00.000Z'),
    );
    expect(tx.watchSession.findMany).toHaveBeenCalledWith({
      where: {
        statut: { not: 'EN_COURS' },
        dernierHeartbeatAt: { lt: new Date('2026-06-07T20:00:00.000Z') },
        fraudFlags: { none: { statut: 'OUVERTE' } },
      },
      orderBy: { dernierHeartbeatAt: 'asc' },
      take: 500,
      select: { id: true },
    });
  });

  it('envoie un préavis à 23 mois et conserve sa date de réservation', async () => {
    const { prisma, tx } = creerPrisma();
    tx._findMany.userFindMany.mockResolvedValueOnce([
      { id: 'viewer-1', email: 'viewer@example.test' },
    ]);
    const mail = { send: jest.fn().mockResolvedValue(undefined) };
    const maintenant = new Date('2026-09-05T20:00:00.000Z');

    const resultat = await nettoyerEtatsTemporaires(
      prisma as never,
      maintenant,
      { mail },
    );

    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'viewer@example.test' }),
    );
    expect(resultat).toMatchObject({
      avertissementsInactiviteEnvoyes: 1,
      avertissementsInactiviteEnAttente: 0,
      comptesAnonymises: 0,
    });
    expect(tx.user.updateMany).toHaveBeenCalledTimes(1);
    const preavisCalls = tx.user.updateMany.mock.calls as unknown as Array<
      [
        {
          where: {
            id: string;
            retentionNoticeSentAt: null;
            OR: Array<{ derniereVisiteAt?: { lte: Date } }>;
          };
          data: { retentionNoticeSentAt: Date };
        },
      ]
    >;
    const preavisCall = preavisCalls[0][0];
    expect(preavisCall.where.id).toBe('viewer-1');
    expect(preavisCall.where.retentionNoticeSentAt).toBeNull();
    expect(preavisCall.where.OR[0].derniereVisiteAt?.lte).toEqual(
      new Date('2024-08-06T20:00:00.000Z'),
    );
    expect(preavisCall.data.retentionNoticeSentAt).toBe(maintenant);
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
    const avertissementQueries = tx.user.findMany.mock
      .calls as unknown as Array<
      [
        {
          where: {
            role: string;
            fraudFlags: { none: { statut: string } };
            raffleTickets: {
              none: { raffle: { is: { statut: { in: string[] } } } };
            };
            raffleWinners: { none: { OR: unknown[] } };
          };
        },
      ]
    >;
    const avertissementQuery = avertissementQueries[0][0];
    expect(avertissementQuery.where.role).toBe('VIEWER');
    expect(avertissementQuery.where.fraudFlags).toEqual({
      none: { statut: 'OUVERTE' },
    });
    expect(
      avertissementQuery.where.raffleTickets.none.raffle.is.statut.in,
    ).toEqual(['OUVERT', 'EN_ATTENTE_BEACON', 'CLOTURE']);
    expect(avertissementQuery.where.raffleWinners).toEqual({ none: {} });
  });

  it('détache les historiques à 24 mois et garde le ledger encore 12 mois', async () => {
    const { prisma, tx } = creerPrisma();
    tx._findMany.userFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'viewer-2' }]);
    tx.user.deleteMany.mockResolvedValue({ count: 1 });
    tx.raffleWinner.findMany.mockResolvedValue([
      { id: 'winner-2', ticketId: 'ticket-redacted' },
    ]);
    const maintenant = new Date('2026-09-05T20:00:00.000Z');

    const resultat = await nettoyerEtatsTemporaires(
      prisma as never,
      maintenant,
      { mail: { send: jest.fn() } },
    );

    const expirationLedger = new Date('2027-09-05T20:00:00.000Z');
    expect(resultat).toMatchObject({
      comptesAnonymises: 1,
      ledgerPointsExpiresPlanifies: 0,
    });
    expect(tx.pointsTransaction.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: ['viewer-2'] } },
      data: { userId: null, retentionExpiresAt: expirationLedger },
    });
    expect(tx.watchSession.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: ['viewer-2'] } },
      data: { userId: null },
    });
    expect(tx.raffleTicket.deleteMany).toHaveBeenCalledWith({
      where: { userId: { in: ['viewer-2'] }, raffleId: null },
    });
    expect(tx.raffleTicket.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(
      tx.raffleTicket.updateMany.mock.invocationCallOrder[0],
    );
    expect(tx.raffleTicket.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: ['viewer-2'] } },
      data: { userId: null },
    });
    expect(tx.raffleWinner.findMany).toHaveBeenCalledWith({
      where: {
        remiseClotureeAt: { lte: new Date('2025-09-05T20:00:00.000Z') },
        OR: [
          { userId: { not: null } },
          { ticketId: { not: null } },
          { remiseClotureeParId: { not: null } },
        ],
      },
      orderBy: { remiseClotureeAt: 'asc' },
      select: { id: true, ticketId: true },
      take: 500,
    });
    expect(tx.raffleWinner.update).toHaveBeenCalledWith({
      where: { id: 'winner-2' },
      data: {
        userId: null,
        ticketId: null,
        remiseClotureeParId: null,
      },
    });
    expect(tx.raffleTicket.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['ticket-redacted'] } },
    });
    expect(tx.shopPurchase.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: ['viewer-2'] } },
      data: {
        userId: null,
        retentionExpiresAt: new Date('2027-09-05T20:00:00.000Z'),
      },
    });
    expect(tx.scratchCard.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: ['viewer-2'] } },
      data: { userId: null },
    });
    expect(tx.fraudFlag.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: ['viewer-2'] } },
      data: { userId: null },
    });
    expect(tx.user.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['viewer-2'] } },
    });
  });

  it("ne supprime pas un compte si aucun canal d'avis n'est configuré", async () => {
    const { prisma, tx } = creerPrisma();
    tx._findMany.userFindMany.mockResolvedValueOnce([
      { id: 'viewer-3', email: 'viewer@example.test' },
    ]);

    const resultat = await nettoyerEtatsTemporaires(
      prisma as never,
      new Date('2026-09-05T20:00:00.000Z'),
    );

    expect(resultat.avertissementsInactiviteEnAttente).toBe(1);
    expect(tx.user.updateMany).not.toHaveBeenCalled();
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });

  it("retente le préavis après un échec d'envoi sans bloquer la maintenance", async () => {
    const { prisma, tx } = creerPrisma();
    tx._findMany.userFindMany.mockResolvedValueOnce([
      { id: 'viewer-4', email: 'viewer@example.test' },
    ]);
    const mail = {
      send: jest.fn().mockRejectedValue(new Error('mail indisponible')),
    };

    const resultat = await nettoyerEtatsTemporaires(
      prisma as never,
      new Date('2026-09-05T20:00:00.000Z'),
      { mail },
    );

    expect(resultat.avertissementsInactiviteEnvoyes).toBe(0);
    expect(resultat.avertissementsInactiviteEnAttente).toBe(1);
    expect(tx.user.updateMany).toHaveBeenCalledTimes(2);
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });

  it('annule une suppression si le compte a eu une activité entre sélection et verrouillage', async () => {
    const { prisma, tx } = creerPrisma();
    tx._findMany.userFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'viewer-5' }]);
    tx.user.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      nettoyerEtatsTemporaires(
        prisma as never,
        new Date('2026-09-05T20:00:00.000Z'),
        { mail: { send: jest.fn() } },
      ),
    ).rejects.toThrow('Eligibility changed during account retention cleanup.');

    expect(tx.pointsTransaction.updateMany).not.toHaveBeenCalled();
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });

  it('exclut les viewers liés aux références Restrict avant toute suppression', async () => {
    const { prisma, tx } = creerPrisma();
    tx._findMany.userFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await nettoyerEtatsTemporaires(
      prisma as never,
      new Date('2026-09-05T20:00:00.000Z'),
      { mail: { send: jest.fn() } },
    );

    const restrictiveRelations = {
      announcementsCreated: { none: {} },
      contentsCreated: { none: {} },
      contentsUpdated: { none: {} },
      contentVersions: { none: {} },
      auditEvents: { none: {} },
      raffleDrawAudits: { none: {} },
    };
    // Jest's asymmetric matcher is typed as `any`; the args are Prisma where filters.
    expect(tx.user.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining(restrictiveRelations),
      }),
    );
    expect(tx.user.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining(restrictiveRelations),
      }),
    );
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });
});
