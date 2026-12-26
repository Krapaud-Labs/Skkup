/* eslint-disable @typescript-eslint/no-unsafe-assignment -- Jest exposes dynamic mock internals in this isolated test fixture. */
import * as bcrypt from 'bcrypt';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { SessionRevocationService } from './session-revocation.service';

describe('AuthService email change', () => {
  const userId = 'user-1';
  const oldEmail = 'old@example.test';
  const newEmail = 'new@example.test';
  const password = 'CorrectHorse123';
  type AsyncMock<Result = unknown> = jest.Mock<Promise<Result>, unknown[]>;
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: AsyncMock;
      findFirst: AsyncMock;
      update: AsyncMock<void>;
    };
    emailChangeToken: {
      deleteMany: AsyncMock<{ count: number }>;
      create: AsyncMock<void>;
      findFirst: AsyncMock;
      findUnique: AsyncMock;
      updateMany: AsyncMock<{ count: number }>;
    };
    $transaction: jest.Mock<unknown, [callback: (tx: unknown) => unknown]>;
  };
  let mail: { send: AsyncMock<void> };
  let passwordHash: string;

  const firstMockArgument = <T>(mock: jest.Mock<unknown, unknown[]>): T => {
    const calls = mock.mock.calls;
    const firstCall = calls[0];
    return firstCall?.[0] as T;
  };

  beforeEach(async () => {
    process.env.FRONTEND_PUBLIC_URL = 'http://localhost:3000';
    process.env.NODE_ENV = 'test';
    passwordHash = await bcrypt.hash(password, 4);
    prisma = {
      user: {
        findUnique: jest
          .fn<Promise<unknown>, unknown[]>()
          .mockResolvedValue({ id: userId, email: oldEmail, passwordHash }),
        findFirst: jest
          .fn<Promise<unknown>, unknown[]>()
          .mockResolvedValue(null),
        update: jest
          .fn<Promise<void>, unknown[]>()
          .mockResolvedValue(undefined),
      },
      emailChangeToken: {
        deleteMany: jest
          .fn<Promise<{ count: number }>, unknown[]>()
          .mockResolvedValue({ count: 0 }),
        create: jest
          .fn<Promise<void>, unknown[]>()
          .mockResolvedValue(undefined),
        findFirst: jest
          .fn<Promise<unknown>, unknown[]>()
          .mockResolvedValue(null),
        findUnique: jest.fn<Promise<unknown>, unknown[]>(),
        updateMany: jest
          .fn<Promise<{ count: number }>, unknown[]>()
          .mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn<unknown, [callback: (tx: unknown) => unknown]>(
        (callback) => callback(prisma),
      ),
    };
    mail = {
      send: jest.fn<Promise<void>, unknown[]>().mockResolvedValue(undefined),
    };
    service = new AuthService(
      prisma as unknown as PrismaService,
      {} as never,
      new SessionRevocationService(),
      undefined,
      mail,
    );
  });

  afterEach(() => {
    delete process.env.FRONTEND_PUBLIC_URL;
    delete process.env.NODE_ENV;
  });

  it('réauthentifie, stocke uniquement le hash du jeton et garde l’adresse courante', async () => {
    const before = Date.now();
    await service.demanderChangementEmail(userId, ` ${newEmail} `, password);

    const payload = firstMockArgument<{
      data: {
        newEmail: string;
        tokenHash: string;
        expiresAt: Date;
      };
    }>(prisma.emailChangeToken.create).data;
    const sent = firstMockArgument<{ to: string; text: string }>(mail.send);
    const token = sent.text.match(/#token=([a-f0-9]{64})/)?.[1];
    expect(sent.to).toBe(newEmail);
    expect(payload.newEmail).toBe(newEmail);
    expect(token).toBeDefined();
    expect(payload.tokenHash).toBe(
      createHash('sha256')
        .update(token ?? '')
        .digest('hex'),
    );
    expect(payload.tokenHash).not.toBe(token);
    expect(payload.expiresAt.getTime()).toBeGreaterThanOrEqual(
      before + 24 * 60 * 60 * 1000,
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(mail.send).toHaveBeenCalledTimes(2);
  });

  it('refuse un mot de passe courant incorrect sans créer de demande', async () => {
    await expect(
      service.demanderChangementEmail(userId, newEmail, 'wrong'),
    ).rejects.toThrow(UnauthorizedException);
    expect(prisma.emailChangeToken.create).not.toHaveBeenCalled();
  });

  it('refuse une adresse déjà détenue ou identique sans distinction de casse', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'other-user' });
    await expect(
      service.demanderChangementEmail(userId, newEmail, password),
    ).rejects.toThrow(ConflictException);
    expect(prisma.emailChangeToken.create).not.toHaveBeenCalled();

    prisma.user.findFirst.mockResolvedValue(null);
    await expect(
      service.demanderChangementEmail(userId, oldEmail.toUpperCase(), password),
    ).rejects.toThrow(BadRequestException);
  });

  it('consomme le jeton une fois et applique l’adresse après confirmation', async () => {
    const token = 'a'.repeat(64);
    prisma.emailChangeToken.findUnique.mockResolvedValue({
      id: 'change-1',
      userId,
      newEmail,
    });
    await service.confirmerChangementEmail(token);
    expect(prisma.emailChangeToken.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'change-1',
        tokenHash: createHash('sha256').update(token).digest('hex'),
        userId,
        consumedAt: null,
        expiresAt: { gt: expect.any(Date) },
      }) as unknown,
      data: { consumedAt: expect.any(Date) as unknown },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { email: newEmail, emailVerifiedAt: expect.any(Date) as unknown },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);

    prisma.emailChangeToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.confirmerChangementEmail(token)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('revérifie l’unicité dans la transaction avant de consommer le jeton', async () => {
    prisma.emailChangeToken.findUnique.mockResolvedValue({
      id: 'change-1',
      userId,
      newEmail,
    });
    prisma.user.findFirst.mockResolvedValue({ id: 'other-user' });
    await expect(
      service.confirmerChangementEmail('c'.repeat(64)),
    ).rejects.toThrow(ConflictException);
    expect(prisma.user.findFirst).toHaveBeenLastCalledWith({
      where: {
        email: { equals: newEmail, mode: 'insensitive' },
        id: { not: userId },
      },
      select: { id: true },
    });
    expect(prisma.emailChangeToken.updateMany).not.toHaveBeenCalled();
  });

  it('refuse un jeton expiré selon la condition atomique en base', async () => {
    prisma.emailChangeToken.findUnique.mockResolvedValue({
      id: 'change-1',
      userId,
      newEmail,
    });
    prisma.emailChangeToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.confirmerChangementEmail('b'.repeat(64)),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('renvoie le lien pour la demande en attente et annule uniquement les demandes du compte', async () => {
    prisma.emailChangeToken.findFirst.mockResolvedValue({ newEmail });
    await service.renvoyerChangementEmail(userId);
    expect(prisma.emailChangeToken.create).toHaveBeenCalledTimes(1);
    expect(prisma.emailChangeToken.deleteMany).toHaveBeenCalledWith({
      where: { userId, consumedAt: null },
    });
    await service.annulerChangementEmail(userId);
    expect(prisma.emailChangeToken.deleteMany).toHaveBeenLastCalledWith({
      where: { userId, consumedAt: null },
    });
  });
});
