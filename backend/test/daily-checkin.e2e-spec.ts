import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import type { App } from 'supertest/types';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { SessionRevocationService } from '../src/auth/session-revocation.service';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { jourConnexion } from '../src/auth/cookie-session';
import { PostAuthThrottlerGuard } from '../src/common/throttler.guards';
import { MeController } from '../src/me/me.controller';
import { MeService } from '../src/me/me.service';
import { ViewerGuard } from '../src/auth/guards/viewer.guard';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { RealtimeService } from '../src/realtime/realtime.service';

const JWT_SECRET = 'isolated-daily-checkin-e2e-only-secret';
const STREAK_MILESTONES = [1, 2, 3, 7, 14] as const;

interface CheckinResponse {
  streakActuel: number;
  streakMax: number;
  soldePoints: number;
  pointsCredites: number;
  carteDebloquee: { id: string; streakPalier: number } | null;
  cartesDebloquees: Array<{ id: string; streakPalier: number }>;
}

type CheckinRequest = ReturnType<ReturnType<typeof request>['post']>;

function assertSafeE2eDatabase(databaseUrl: string | undefined): void {
  if (process.env.DAILY_CHECKIN_E2E_ALLOW_DATABASE !== '1') {
    throw new Error(
      'Set DAILY_CHECKIN_E2E_ALLOW_DATABASE=1 only for an isolated test database.',
    );
  }
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required for this E2E test.');
  }

  const url = new URL(databaseUrl);
  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const safeName = /(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(databaseName);
  const safeHost = ['localhost', '127.0.0.1', '::1', 'postgres'].includes(
    url.hostname.toLowerCase(),
  );
  if (!safeName || !safeHost) {
    throw new Error(
      `Refusing daily check-in E2E against ${url.hostname}/${databaseName}; use a local database named *_test or *_qa.`,
    );
  }
}

/** A noon local-time fixture avoids DST boundary hours and mirrors service TZ. */
function localDayOffset(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(12, 0, 0, 0);
  return date;
}

describe('daily check-in (HTTP + PostgreSQL integration)', () => {
  const runId = randomUUID();
  const userId = `daily-checkin-e2e-${runId}`;
  const email = `daily-checkin-e2e-${runId}@example.test`;
  const pseudo = `daily-e2e-${runId.slice(0, 12)}`;
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;

  async function createHttpApplication(): Promise<void> {
    const moduleRef = await Test.createTestingModule({
      imports: [
        PrismaModule,
        PassportModule,
        JwtModule.register({
          secret: JWT_SECRET,
          signOptions: { expiresIn: '1h' },
        }),
        ThrottlerModule.forRoot([
          { name: 'preauth', ttl: 60_000, limit: 120 },
          { name: 'default', ttl: 60_000, limit: 120 },
        ]),
      ],
      controllers: [MeController],
      providers: [
        MeService,
        JwtAuthGuard,
        JwtStrategy,
        ViewerGuard,
        PostAuthThrottlerGuard,
        SessionRevocationService,
        {
          provide: RealtimeService,
          useValue: {
            notifierPoints: jest.fn(),
            notifierStreak: jest.fn(),
            notifierCarteDebloquee: jest.fn(),
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    prisma = moduleRef.get(PrismaService);
    jwt = moduleRef.get(JwtService);
  }

  beforeAll(async () => {
    assertSafeE2eDatabase(process.env.DATABASE_URL);
    process.env.JWT_SECRET = JWT_SECRET;
    await createHttpApplication();

    await prisma.user.create({
      data: {
        id: userId,
        email,
        passwordHash: 'unused synthetic E2E credential',
        pseudo,
        role: 'VIEWER',
        soldePoints: 0,
      },
    });
  }, 30_000);

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.pointsTransaction.deleteMany({ where: { userId } });
        await prisma.scratchCard.deleteMany({ where: { userId } });
        await prisma.user.deleteMany({ where: { id: userId } });
      }
    } finally {
      await app?.close();
    }
  });

  async function bearerForViewer(): Promise<string> {
    const sid = randomUUID();
    await prisma.authSession.create({
      data: {
        id: sid,
        userId,
        sessionVersion: 0,
        expiresAt: new Date(Date.now() + 60 * 60_000),
      },
    });
    return jwt.signAsync({
      sub: userId,
      email,
      sid,
      sessionVersion: 0,
      jourConnexion: jourConnexion(),
    });
  }

  function checkin(bearer: string): CheckinRequest {
    return request(app.getHttpServer())
      .post('/me/daily-checkin')
      .set('Authorization', `Bearer ${bearer}`)
      .send({ timeZone: 'Europe/Paris' });
  }

  async function seedPreviousDayStreak(streak: number): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: {
        streakActuel: streak,
        streakMax: Math.max(streak, 0),
        dernierCheckinAt: localDayOffset(-1),
        derniereVisiteAt: localDayOffset(-1),
      },
    });
  }

  async function assertBalanceMatchesLedger(): Promise<void> {
    const [user, ledger] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { soldePoints: true },
      }),
      prisma.pointsTransaction.aggregate({
        where: { userId },
        _sum: { montant: true },
      }),
    ]);
    expect(user.soldePoints).toBe(ledger._sum.montant ?? 0);
  }

  it('grants the first classic scratch card after login activity on the same day', async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { derniereVisiteAt: new Date(), dernierCheckinAt: null },
    });
    const bearer = await bearerForViewer();
    const profile = await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${bearer}`)
      .expect(200);
    const profileBody = profile.body as {
      derniereVisiteAt: string | null;
      dernierCheckinAt: string | null;
    };
    expect(profileBody.derniereVisiteAt).not.toBeNull();
    expect(profileBody.dernierCheckinAt).toBeNull();

    const response = await checkin(bearer).expect(201);
    const result = response.body as CheckinResponse;
    expect(result.streakActuel).toBe(1);
    expect(result.cartesDebloquees).toHaveLength(1);
    const storedCards = await prisma.scratchCard.findMany({
      where: { userId },
      select: { id: true, streakPalier: true },
    });
    expect(storedCards).toHaveLength(1);
    expect(storedCards[0]).toMatchObject({ streakPalier: 1 });
    expect(storedCards[0]?.id).toBe(result.cartesDebloquees[0]?.id);
    expect(
      (
        await prisma.user.findUniqueOrThrow({
          where: { id: userId },
          select: { dernierCheckinAt: true },
        })
      ).dernierCheckinAt,
    ).toBeInstanceOf(Date);

    await checkin(bearer).expect(409);
    expect(await prisma.scratchCard.count({ where: { userId } })).toBe(1);
    await prisma.scratchCard.deleteMany({ where: { userId } });
    await prisma.user.update({
      where: { id: userId },
      data: {
        dernierCheckinAt: null,
        derniereVisiteAt: null,
        streakActuel: 0,
        streakMax: 0,
      },
    });
  });

  it('tracks milestones, rejects same-day replay, resets after a missed day, and preserves earned cards', async () => {
    const earnedCardIds = new Set(
      (
        await prisma.scratchCard.findMany({
          where: { userId },
          select: { id: true },
        })
      ).map(({ id }) => id),
    );

    for (const milestone of STREAK_MILESTONES) {
      await seedPreviousDayStreak(milestone - 1);
      const cardCountBefore = await prisma.scratchCard.count({
        where: { userId },
      });
      // Each milestone is an independent seeded scenario. Recreate only the
      // app-local throttle storage so later scenarios don't hit the real
      // five-attempts-per-minute limit; the database and HTTP route stay real.
      await app.close();
      await createHttpApplication();

      const pointsBefore = await prisma.pointsTransaction.count({
        where: { userId },
      });
      const raffleTicketsBefore = await prisma.raffleTicket.count({
        where: { userId },
      });
      const response = await checkin(await bearerForViewer()).expect(201);
      const result = response.body as CheckinResponse;
      expect(result.streakActuel).toBe(milestone);
      expect(result.streakMax).toBeGreaterThanOrEqual(milestone);
      expect(result.pointsCredites).toBe(0);
      expect(result.cartesDebloquees).toHaveLength(
        milestone === 1 || milestone === 2
          ? 1
          : milestone === 3
            ? 2
            : milestone === 7
              ? 3
              : 4,
      );
      expect(result.carteDebloquee).toEqual(result.cartesDebloquees[0]);
      result.cartesDebloquees.forEach(({ id }) => earnedCardIds.add(id));
      expect(await prisma.pointsTransaction.count({ where: { userId } })).toBe(
        pointsBefore,
      );
      expect(await prisma.raffleTicket.count({ where: { userId } })).toBe(
        raffleTicketsBefore,
      );

      const currentDayCards = await prisma.scratchCard.findMany({
        where: { userId, createdAt: { gte: new Date(Date.now() - 60_000) } },
        select: { id: true, streakPalier: true },
      });
      expect(currentDayCards).toHaveLength(
        cardCountBefore + result.cartesDebloquees.length,
      );
      await assertBalanceMatchesLedger();
    }

    const beforeReplay = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          soldePoints: true,
          streakActuel: true,
          dernierCheckinAt: true,
        },
      }),
      prisma.pointsTransaction.count({ where: { userId } }),
      prisma.scratchCard.count({ where: { userId } }),
    ]);
    // The production route allows five attempts per minute. Start a fresh
    // in-memory throttler for the independent replay assertion; HTTP guards,
    // PostgreSQL and persisted check-in data stay real.
    await app.close();
    await createHttpApplication();
    await checkin(await bearerForViewer()).expect(409);
    const afterReplay = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          soldePoints: true,
          streakActuel: true,
          dernierCheckinAt: true,
        },
      }),
      prisma.pointsTransaction.count({ where: { userId } }),
      prisma.scratchCard.count({ where: { userId } }),
    ]);
    expect(afterReplay).toEqual(beforeReplay);
    await assertBalanceMatchesLedger();

    // The production route allows five attempts per minute. Recreate only
    // the isolated Nest application before this independent gap scenario so
    // the real in-memory throttler starts clean; HTTP guards and Prisma stay real.
    await app.close();
    await createHttpApplication();
    await prisma.user.update({
      where: { id: userId },
      data: {
        streakActuel: 30,
        streakMax: 30,
        dernierCheckinAt: localDayOffset(-2),
        derniereVisiteAt: localDayOffset(-2),
      },
    });
    const gapResponse = await checkin(await bearerForViewer()).expect(201);
    const afterGap = gapResponse.body as CheckinResponse;
    expect(afterGap.streakActuel).toBe(1);
    expect(afterGap.streakMax).toBe(30);
    expect(afterGap.cartesDebloquees).toHaveLength(1);
    afterGap.cartesDebloquees.forEach(({ id }) => earnedCardIds.add(id));

    const preservedCards = await prisma.scratchCard.findMany({
      where: { userId },
      select: { id: true, streakPalier: true },
    });
    expect(new Set(preservedCards.map(({ id }) => id))).toEqual(earnedCardIds);
    expect(
      preservedCards.filter((card) => card.streakPalier === 3),
    ).toHaveLength(2);
    expect(
      preservedCards.filter((card) => card.streakPalier === 1),
    ).toHaveLength(2);
    expect(
      preservedCards.filter((card) => card.streakPalier === 2),
    ).toHaveLength(1);
    expect(
      preservedCards.filter((card) => card.streakPalier === 7),
    ).toHaveLength(3);
    expect(
      preservedCards.filter((card) => card.streakPalier === 13),
    ).toHaveLength(3);
    expect(
      preservedCards.filter((card) => card.streakPalier === 14),
    ).toHaveLength(1);
    expect(await prisma.raffleTicket.count({ where: { userId } })).toBe(0);
    await assertBalanceMatchesLedger();

    const bearer = await bearerForViewer();
    const historyResponse = await request(app.getHttpServer())
      .get('/me/points/history')
      .set('Authorization', `Bearer ${bearer}`)
      .expect(200);
    const history = historyResponse.body as {
      transactions: Array<{ id: string; montant: number }>;
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    const ledger = await prisma.pointsTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, montant: true },
    });
    expect(history.page).toBe(1);
    expect(history.total).toBe(ledger.length);
    expect(history.transactions.map(({ id }) => id)).toEqual(
      ledger.slice(0, history.limit).map(({ id }) => id),
    );
    expect(
      history.transactions.reduce((total, { montant }) => total + montant, 0),
    ).toBe(
      ledger
        .slice(0, history.limit)
        .reduce((total, row) => total + row.montant, 0),
    );
  }, 30_000);
});
