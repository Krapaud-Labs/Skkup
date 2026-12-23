import { randomUUID } from 'node:crypto';
import { nettoyerEtatsTemporaires } from '../src/maintenance/maintenance-cleanup';
import { PrismaService } from '../src/prisma/prisma.service';
import { RafflesService } from '../src/raffles/raffles.service';

function assertSafeE2eDatabase(databaseUrl: string | undefined): void {
  if (process.env.ACCOUNT_RETENTION_E2E_ALLOW_DATABASE !== '1') {
    throw new Error(
      'Set ACCOUNT_RETENTION_E2E_ALLOW_DATABASE=1 only for an isolated test database.',
    );
  }
  if (!databaseUrl)
    throw new Error('DATABASE_URL is required for this E2E test.');
  const url = new URL(databaseUrl);
  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (
    !/(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(databaseName) ||
    !['localhost', '127.0.0.1', '::1', 'postgres'].includes(
      url.hostname.toLowerCase(),
    )
  ) {
    throw new Error(
      `Refusing account retention E2E against ${url.hostname}/${databaseName}; use a local database named *_test or *_qa.`,
    );
  }
}

describe('account retention (synthetic PostgreSQL)', () => {
  const runId = randomUUID();
  const now = new Date('2026-12-23T12:00:00.000Z');
  const eligibleId = `retention-eligible-${runId}`;
  const heldId = `retention-held-${runId}`;
  const adminId = `retention-admin-${runId}`;
  const raffleId = `retention-raffle-${runId}`;
  const lotId = `retention-lot-${runId}`;
  const ticketId = `retention-ticket-${runId}`;
  const winnerId = `retention-winner-${runId}`;
  const shopItemId = `retention-shop-item-${runId}`;
  const expiredPurchaseId = `retention-expired-purchase-${runId}`;
  const accountPurchaseId = `retention-account-purchase-${runId}`;
  const expiredCodeId = `retention-expired-code-${runId}`;
  const emails = [
    `retention-eligible-${runId}@example.test`,
    `retention-held-${runId}@example.test`,
  ];
  let prisma: PrismaService;

  beforeAll(async () => {
    assertSafeE2eDatabase(process.env.DATABASE_URL);
    prisma = new PrismaService();
    await prisma.$connect();
  });

  afterAll(async () => {
    try {
      await prisma?.pointsTransaction.deleteMany({
        where: { userId: { in: [eligibleId, heldId] } },
      });
      await prisma?.fraudFlag.deleteMany({
        where: { userId: { in: [eligibleId, heldId] } },
      });
      await prisma?.raffleDrawAudit.deleteMany({ where: { raffleId } });
      await prisma?.raffle.deleteMany({ where: { id: raffleId } });
      await prisma?.shopPurchase.deleteMany({
        where: { id: { in: [expiredPurchaseId, accountPurchaseId] } },
      });
      await prisma?.shopItem.deleteMany({ where: { id: shopItemId } });
      await prisma?.user.deleteMany({
        where: { id: { in: [eligibleId, heldId, adminId] } },
      });
    } finally {
      await prisma?.$disconnect();
    }
  });

  it('anonymise le compte arrivé à échéance et conserve le compte avec une fraude ouverte', async () => {
    const old = new Date('2024-01-01T12:00:00.000Z');
    await prisma.user.createMany({
      data: [
        {
          id: eligibleId,
          email: emails[0],
          pseudo: 'retention-eligible',
          passwordHash: 'synthetic',
          role: 'VIEWER',
          createdAt: old,
          derniereVisiteAt: old,
          retentionNoticeSentAt: new Date('2026-11-20T12:00:00.000Z'),
        },
        {
          id: heldId,
          email: emails[1],
          pseudo: 'retention-held',
          passwordHash: 'synthetic',
          role: 'VIEWER',
          createdAt: old,
          derniereVisiteAt: old,
          retentionNoticeSentAt: new Date('2026-11-20T12:00:00.000Z'),
        },
        {
          id: adminId,
          email: `retention-admin-${runId}@example.test`,
          pseudo: 'retention-admin',
          passwordHash: 'synthetic',
          role: 'ADMIN',
          createdAt: old,
          derniereVisiteAt: old,
        },
      ],
    });

    await prisma.raffle.create({
      data: {
        id: raffleId,
        titre: 'Synthetic retention draw',
        description: 'Synthetic only',
        dateOuverture: old,
        dateTirage: old,
        statut: 'TIRE',
        resultatPublieAt: old,
        lots: {
          create: {
            id: lotId,
            nom: 'Synthetic prize',
            valeurEstimee: '0',
            quantite: 1,
            fournisseur: 'Synthetic fixture',
          },
        },
        tickets: { create: { id: ticketId, userId: eligibleId } },
      },
    });
    await prisma.raffleWinner.create({
      data: {
        id: winnerId,
        raffleId,
        lotId,
        ticketId,
        userId: eligibleId,
      },
    });
    await prisma.raffleDrawAudit.create({
      data: {
        raffleId,
        adminUserId: adminId,
        resultHash: 'synthetic-aggregate-result-hash',
        seedCommitment: 'synthetic-seed-commitment',
      },
    });
    const rafflesService = new RafflesService(prisma);
    await rafflesService.cloturerRemise(winnerId, adminId);
    await prisma.raffleWinner.update({
      where: { id: winnerId },
      data: { remiseClotureeAt: new Date('2025-12-01T12:00:00.000Z') },
    });

    await prisma.shopItem.create({
      data: {
        id: shopItemId,
        type: 'PROMO_CODE',
        nom: 'Synthetic code item',
        costPoints: 1,
      },
    });
    await prisma.shopPurchase.createMany({
      data: [
        {
          id: expiredPurchaseId,
          shopItemId,
          idempotencyKey: `expired-${runId}`,
          itemType: 'PROMO_CODE',
          itemName: 'Expired synthetic code',
          costPoints: 1,
          status: 'FULFILLED',
          retentionExpiresAt: new Date('2025-12-01T12:00:00.000Z'),
        },
        {
          id: accountPurchaseId,
          userId: eligibleId,
          shopItemId,
          idempotencyKey: `account-${runId}`,
          itemType: 'PROMO_CODE',
          itemName: 'Account synthetic code',
          costPoints: 1,
          status: 'FULFILLED',
        },
      ],
    });
    await prisma.shopDigitalCode.create({
      data: {
        id: expiredCodeId,
        shopItemId,
        codeCiphertext: 'synthetic-ciphertext',
        codeHash: `synthetic-hash-${runId}`,
        status: 'ASSIGNED',
        purchaseId: expiredPurchaseId,
        assignedAt: old,
      },
    });
    await prisma.pointsTransaction.create({
      data: { userId: eligibleId, type: 'WATCH_TIME', montant: 10 },
    });
    await prisma.fraudFlag.create({
      data: {
        userId: heldId,
        type: 'E2E_HOLD',
        details: 'synthetic open hold',
        statut: 'OUVERTE',
      },
    });

    const result = await nettoyerEtatsTemporaires(prisma, now, {
      dryRun: false,
      mail: null,
    });

    expect(result.comptesAnonymises).toBe(0);
    expect(result.gagnantsAnonymises).toBe(1);
    expect(result.achatsExpires).toBe(1);
    const winner = await prisma.raffleWinner.findUnique({
      where: { id: winnerId },
    });
    expect(winner).toMatchObject({
      userId: null,
      ticketId: null,
      remiseClotureeParId: null,
    });
    expect(
      await prisma.raffleTicket.findUnique({ where: { id: ticketId } }),
    ).toBeNull();
    expect(
      await prisma.shopPurchase.findUnique({
        where: { id: expiredPurchaseId },
      }),
    ).toBeNull();
    expect(
      await prisma.shopDigitalCode.findUnique({ where: { id: expiredCodeId } }),
    ).toBeNull();
    expect(await prisma.raffleDrawAudit.count({ where: { raffleId } })).toBe(1);
    const audit = await prisma.raffleDrawAudit.findFirst({
      where: { raffleId },
    });
    expect(audit?.resultHash).not.toContain(eligibleId);
    expect(audit?.resultHash).not.toContain(ticketId);

    const afterWinnerRetention = await nettoyerEtatsTemporaires(prisma, now, {
      dryRun: false,
      mail: null,
    });
    expect(afterWinnerRetention.comptesAnonymises).toBe(1);
    expect(
      await prisma.user.findUnique({ where: { id: eligibleId } }),
    ).toBeNull();
    expect(
      await prisma.user.findUnique({ where: { id: heldId } }),
    ).not.toBeNull();
    expect(
      await prisma.pointsTransaction.findFirst({
        where: { retentionExpiresAt: { not: null } },
      }),
    ).toMatchObject({ userId: null });
    expect(
      await prisma.shopPurchase.findUnique({
        where: { id: accountPurchaseId },
      }),
    ).toMatchObject({
      userId: null,
      retentionExpiresAt: new Date('2027-12-23T12:00:00.000Z'),
    });
  });
});
