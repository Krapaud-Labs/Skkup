import { createHash, randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AdminGuard } from '../src/auth/guards/admin.guard';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { ViewerGuard } from '../src/auth/guards/viewer.guard';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { jourConnexion } from '../src/auth/cookie-session';
import { PostAuthThrottlerGuard } from '../src/common/throttler.guards';
import { MeController } from '../src/me/me.controller';
import { MeService } from '../src/me/me.service';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { RealtimeService } from '../src/realtime/realtime.service';
import { AdminRafflesController } from '../src/raffles/admin-raffles.controller';
import { RafflesController } from '../src/raffles/raffles.controller';
import { RafflesService } from '../src/raffles/raffles.service';
import { executerTiragesDus } from '../src/raffles/raffle-draw';
import {
  DRAND_QUICKNET,
  DrandBeaconService,
} from '../src/raffles/drand-beacon';
import {
  calculerEmpreinteParticipants,
  deriverGraineTirage,
  ordreCanonique,
  tirerGagnants,
  VERSION_ALGORITHME_TIRAGE,
} from '../src/raffles/tirage';

const JWT_SECRET = 'isolated-raffle-admin-draw-e2e-only-secret';
const ROUND = '13335';
const RANDOMNESS =
  'f4eb2e59448d155b1bc34337f2a4160ac5005429644ba61134779a8b8c6087b6';
const SIGNATURE =
  'a38ab268d58c04ce2d22b8317e4b66ecda5fa8841c7215bf7733af8dbaed6c5e7d8d60b77817294a64b891f719bc1b40';

interface DrawResponse {
  raffleId: string;
  graineAleatoire: string;
  empreinteParticipants: string;
  nombreTickets: number;
  gagnants: Array<{ lotId: string; ticketId: string; userId: string | null }>;
}

interface PublishedResult {
  id: string;
  statut: string;
  graineAleatoire: string;
  graineServeurRevelee: string;
  randomnessProtocolVersion: string;
  drandChainHash: string;
  drandRound: string;
  beaconRandomness: string;
  beaconSignature: string;
  drawAlgorithmVersion: string;
  empreinteParticipants: string;
  nombreParticipants: number;
  gagnants: Array<{
    lotId: string;
    lotNom: string;
    ticketId: string;
    pseudo: string | null;
  }>;
}

function assertSafeE2eDatabase(databaseUrl: string | undefined): void {
  if (process.env.RAFFLE_DRAW_E2E_ALLOW_DATABASE !== '1') {
    throw new Error(
      'Set RAFFLE_DRAW_E2E_ALLOW_DATABASE=1 only for an isolated test database.',
    );
  }
  if (!databaseUrl)
    throw new Error('DATABASE_URL is required for this E2E test.');
  const url = new URL(databaseUrl);
  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const safeName = /(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(databaseName);
  const safeHost = ['localhost', '127.0.0.1', '::1', 'postgres'].includes(
    url.hostname.toLowerCase(),
  );
  if (!safeName || !safeHost) {
    throw new Error(
      `Refusing raffle admin draw E2E against ${url.hostname}/${databaseName}; use a local database named *_test or *_qa.`,
    );
  }
}

describe('admin raffle draw (HTTP + isolated PostgreSQL)', () => {
  const runId = randomUUID();
  const adminUserId = `raffle-admin-e2e-${runId}`;
  const viewerUserId = `raffle-viewer-e2e-${runId}`;
  const participantUserId = `raffle-participant-e2e-${runId}`;
  const raffleId = `raffle-e2e-${runId}`;
  const legacyRaffleId = `raffle-e2e-legacy-${runId}`;
  const lotId = `raffle-lot-e2e-${runId}`;
  const legacyLotId = `raffle-lot-legacy-${runId}`;
  const ticketIds = [`raffle-ticket-a-${runId}`, `raffle-ticket-b-${runId}`];
  const legacyTicketId = `raffle-ticket-legacy-${runId}`;
  const accountIds = [adminUserId, viewerUserId, participantUserId];
  const raffleIds = [raffleId, legacyRaffleId];
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  let signatureValide = true;

  const sourceBeacon = {
    lireRonde: jest.fn((round: string) => {
      if (!signatureValide)
        return Promise.reject(new Error('drand signature verification failed'));
      return Promise.resolve({
        chainHash: DRAND_QUICKNET.chainHash,
        round,
        randomness: RANDOMNESS,
        signature: SIGNATURE,
      });
    }),
  };

  beforeAll(async () => {
    assertSafeE2eDatabase(process.env.DATABASE_URL);
    process.env.JWT_SECRET = JWT_SECRET;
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
      controllers: [AdminRafflesController, RafflesController, MeController],
      providers: [
        RafflesService,
        MeService,
        AdminGuard,
        JwtAuthGuard,
        ViewerGuard,
        JwtStrategy,
        PostAuthThrottlerGuard,
        { provide: DrandBeaconService, useValue: sourceBeacon },
        {
          provide: RealtimeService,
          useValue: {
            notifierPoints: jest.fn(),
            notifierStreak: jest.fn(),
            notifierCarteDebloquee: jest.fn(),
            notifierStatutTirage: jest.fn(),
          },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
    prisma = moduleRef.get(PrismaService);
    jwt = moduleRef.get(JwtService);

    await prisma.user.createMany({
      data: accountIds.map((id, index) => ({
        id,
        email: `${id}@example.test`,
        passwordHash: 'synthetic-only-e2e',
        pseudo: `raffle-e2e-${index}-${runId.slice(0, 6)}`,
        role: id === adminUserId ? 'ADMIN' : 'VIEWER',
      })),
    });
    const now = Date.now();
    const seed = '12'.repeat(32);
    const ticketFingerprint = calculerEmpreinteParticipants(ticketIds);
    await prisma.raffle.create({
      data: {
        id: raffleId,
        titre: `E2E raffle ${runId.slice(0, 8)}`,
        description: 'Synthetic fixture for server-managed raffle proof.',
        dateOuverture: new Date(now - 60 * 60_000),
        dateTirage: new Date(now - 120_000),
        statut: 'EN_ATTENTE_BEACON',
        engagementGraine: createHash('sha256')
          .update(Buffer.from(seed, 'hex'))
          .digest('hex'),
        randomnessProtocolVersion: 'drand-quicknet-v1',
        drandChainHash: DRAND_QUICKNET.chainHash,
        drandRound: ROUND,
        drandScheduledAt: new Date(now - 10_000),
        participantsFrozenAt: new Date(now - 60_000),
        empreinteParticipants: ticketFingerprint,
        nombreParticipants: ticketIds.length,
        drawAlgorithmVersion: VERSION_ALGORITHME_TIRAGE,
        serverSeed: { create: { seed } },
        lots: {
          create: [
            {
              id: lotId,
              nom: 'Synthetic prize',
              valeurEstimee: '0',
              quantite: 1,
              fournisseur: 'E2E',
            },
          ],
        },
        tickets: {
          create: ticketIds.map((id) => ({ id, userId: participantUserId })),
        },
      },
    });
    await prisma.raffleDrawParticipant.createMany({
      data: ticketIds.map((ticketId, position) => ({
        raffleId,
        ticketId,
        position,
      })),
    });

    await prisma.raffle.create({
      data: {
        id: legacyRaffleId,
        titre: `E2E legacy raffle ${runId.slice(0, 8)}`,
        description: 'Synthetic legacy raffle for automatic adoption.',
        dateOuverture: new Date(now - 60_000),
        dateTirage: new Date(now + 60_000),
        engagementGraine: 'ab'.repeat(32),
        lots: {
          create: [
            {
              id: legacyLotId,
              nom: 'Legacy fixture prize',
              valeurEstimee: '0',
              quantite: 1,
              fournisseur: 'E2E',
            },
          ],
        },
        tickets: {
          create: [{ id: legacyTicketId, userId: participantUserId }],
        },
      },
    });
  }, 30_000);

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.raffleDrawAudit.deleteMany({
          where: { raffleId: { in: raffleIds } },
        });
        await prisma.raffleWinner.deleteMany({
          where: { raffleId: { in: raffleIds } },
        });
        await prisma.raffleDrawParticipant.deleteMany({
          where: { raffleId: { in: raffleIds } },
        });
        await prisma.raffleTicket.deleteMany({
          where: { raffleId: { in: raffleIds } },
        });
        await prisma.raffleServerSeed.deleteMany({
          where: { raffleId: { in: raffleIds } },
        });
        await prisma.raffleLot.deleteMany({
          where: { raffleId: { in: raffleIds } },
        });
        await prisma.raffle.deleteMany({ where: { id: { in: raffleIds } } });
        await prisma.user.deleteMany({ where: { id: { in: accountIds } } });
      }
    } finally {
      await app?.close();
      if (process.env.JWT_SECRET === JWT_SECRET) delete process.env.JWT_SECRET;
    }
  });

  async function bearerFor(userId: string): Promise<string> {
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
      email: `${userId}@example.test`,
      sid,
      sessionVersion: 0,
      jourConnexion: jourConnexion(),
    });
  }

  it('refuses operator randomness payloads, verifies the fixed beacon, publishes and audits one result', async () => {
    const http = request(app.getHttpServer());
    const adminBearer = await bearerFor(adminUserId);
    const viewerBearer = await bearerFor(viewerUserId);
    const invalidPayload = await http
      .post(`/admin/raffles/${raffleId}/draw`)
      .set('Authorization', `Bearer ${adminBearer}`)
      .send({ graineExploitant: '11'.repeat(32), entropiePublique: 'manual' })
      .expect(400);
    expect(invalidPayload.body).toHaveProperty('message');
    await http
      .post(`/admin/raffles/${raffleId}/draw`)
      .set('Authorization', `Bearer ${viewerBearer}`)
      .send({})
      .expect(403);
    await http.get(`/raffles/${raffleId}/result`).expect(404);
    const preDrawManifest = (
      await http.get(`/raffles/${raffleId}/participants`).expect(200)
    ).body as {
      participants: string[];
      empreinteParticipants: string;
      nombreParticipants: number;
      drandRound: string;
    };
    expect(preDrawManifest).toMatchObject({
      participants: ordreCanonique(ticketIds),
      empreinteParticipants: calculerEmpreinteParticipants(ticketIds),
      nombreParticipants: ticketIds.length,
      drandRound: ROUND,
    });
    expect(preDrawManifest).not.toHaveProperty('graineServeurRevelee');

    signatureValide = false;
    await http
      .post(`/admin/raffles/${raffleId}/draw`)
      .set('Authorization', `Bearer ${adminBearer}`)
      .send({})
      .expect(409);
    expect(await prisma.raffleWinner.count({ where: { raffleId } })).toBe(0);
    expect(await prisma.raffleDrawAudit.count({ where: { raffleId } })).toBe(0);
    expect(
      (await prisma.raffle.findUniqueOrThrow({ where: { id: raffleId } }))
        .statut,
    ).toBe('EN_ATTENTE_BEACON');

    signatureValide = true;
    const draw = (
      await http
        .post(`/admin/raffles/${raffleId}/draw`)
        .set('Authorization', `Bearer ${adminBearer}`)
        .send({})
        .expect(201)
    ).body as DrawResponse;
    expect(draw.raffleId).toBe(raffleId);
    expect(draw.nombreTickets).toBe(2);
    expect(draw.graineAleatoire).toMatch(/^[a-f0-9]{64}$/);

    const [publishedResponse, participantsResponse, stored] = await Promise.all(
      [
        http.get(`/raffles/${raffleId}/result`).expect(200),
        http.get(`/raffles/${raffleId}/participants`).expect(200),
        prisma.raffle.findUniqueOrThrow({ where: { id: raffleId } }),
      ],
    );
    const published = publishedResponse.body as PublishedResult;
    const participants = participantsResponse.body as {
      participants: string[];
    };
    const seed = '12'.repeat(32);
    const canonicalIds = ordreCanonique(ticketIds);
    const expectedDerived = deriverGraineTirage({
      raffleId,
      graineServeur: seed,
      drandChainHash: DRAND_QUICKNET.chainHash,
      drandRound: ROUND,
      randomness: RANDOMNESS,
      empreinteParticipants: calculerEmpreinteParticipants(canonicalIds),
    });
    expect(published).toMatchObject({
      statut: 'TIRE',
      graineServeurRevelee: seed,
      graineAleatoire: expectedDerived,
      randomnessProtocolVersion: 'drand-quicknet-v1',
      drandChainHash: DRAND_QUICKNET.chainHash,
      drandRound: ROUND,
      beaconRandomness: RANDOMNESS,
      beaconSignature: SIGNATURE,
      drawAlgorithmVersion: VERSION_ALGORITHME_TIRAGE,
    });
    expect(participants.participants).toEqual(canonicalIds);
    await http
      .post(`/me/raffles/${raffleId}/register`)
      .set('Authorization', `Bearer ${await bearerFor(viewerUserId)}`)
      .send({})
      .expect(409);
    expect(
      (
        (await http.get(`/raffles/${raffleId}/participants`).expect(200))
          .body as { participants: string[] }
      ).participants,
    ).toEqual(canonicalIds);
    expect(
      published.gagnants.map(({ lotId: id, ticketId }) => ({
        lotId: id,
        ticketId,
      })),
    ).toEqual(
      tirerGagnants(expectedDerived, canonicalIds, [
        { id: lotId, quantite: 1 },
      ]),
    );
    expect(stored.statut).toBe('TIRE');
    expect(
      await prisma.raffleDrawAudit.findMany({ where: { raffleId } }),
    ).toHaveLength(1);
    await http
      .post(`/admin/raffles/${raffleId}/draw`)
      .set('Authorization', `Bearer ${adminBearer}`)
      .send({})
      .expect(409);
    expect(await prisma.raffleDrawAudit.count({ where: { raffleId } })).toBe(1);
  }, 30_000);

  it('adopts an open legacy raffle before closure and the worker later uses the same fixed round', async () => {
    const now = new Date();
    const first = await executerTiragesDus(prisma, {
      maintenant: now,
      beacon: sourceBeacon,
    });
    expect(first).toEqual([]);
    const adopted = await prisma.raffle.findUniqueOrThrow({
      where: { id: legacyRaffleId },
    });
    expect(adopted.randomnessProtocolVersion).toBe('drand-quicknet-v1');
    expect(adopted.legacySeedCommitment).toBe('ab'.repeat(32));
    expect(adopted.drandRound).toMatch(/^\d+$/);
    expect(adopted.drandScheduledAt?.getTime()).toBeGreaterThan(now.getTime());
    expect(adopted.participantsFrozenAt).toBeNull();
    await prisma.raffle.update({
      where: { id: legacyRaffleId },
      data: { dateTirage: new Date(now.getTime() - 1_000) },
    });
    const frozen = await executerTiragesDus(prisma, {
      maintenant: now,
      beacon: sourceBeacon,
    });
    expect(frozen).toEqual([]);
    const afterFreeze = await prisma.raffle.findUniqueOrThrow({
      where: { id: legacyRaffleId },
    });
    expect(afterFreeze.statut).toBe('EN_ATTENTE_BEACON');
    expect(afterFreeze.participantsFrozenAt?.getTime()).toBeLessThan(
      afterFreeze.drandScheduledAt!.getTime(),
    );

    const due = await executerTiragesDus(prisma, {
      maintenant: new Date(adopted.drandScheduledAt!.getTime()),
      beacon: sourceBeacon,
    });
    expect(due.map(({ raffleId: id }) => id)).toEqual([legacyRaffleId]);
    const [stored, audit] = await Promise.all([
      prisma.raffle.findUniqueOrThrow({ where: { id: legacyRaffleId } }),
      prisma.raffleDrawAudit.findFirstOrThrow({
        where: { raffleId: legacyRaffleId },
      }),
    ]);
    expect(stored.statut).toBe('TIRE');
    expect(audit.adminUserId).toBeNull();
    expect(audit.seedCommitment).toBe(stored.engagementGraine);
    expect(stored.beaconRandomness).toBe(RANDOMNESS);
    expect(
      await prisma.raffleDrawAudit.count({
        where: { raffleId: legacyRaffleId },
      }),
    ).toBe(1);
  }, 30_000);
});
