import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AuthService } from './auth.service';
import type { TransactionalMailMessage } from '../mail/transactional-mail.port';

type TokenCreateArgs = { data: { tokenHash: string; expiresAt: Date } };
type ResetConsumeArgs = {
  where: {
    tokenHash: string;
    userId: string;
    consumedAt: null;
    expiresAt: { gt: Date };
  };
  data: { consumedAt: Date };
};

describe('AuthService e-mail token flows', () => {
  const frontendUrlBefore = process.env.FRONTEND_PUBLIC_URL;
  const nodeEnvBefore = process.env.NODE_ENV;
  afterEach(() => {
    if (frontendUrlBefore === undefined) delete process.env.FRONTEND_PUBLIC_URL;
    else process.env.FRONTEND_PUBLIC_URL = frontendUrlBefore;
    if (nodeEnvBefore === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = nodeEnvBefore;
  });

  it('crée un jeton de vérification 24 h stocké uniquement sous forme hashée', async () => {
    process.env.FRONTEND_PUBLIC_URL = 'http://localhost:3000';
    const user = {
      id: 'user-1',
      email: 'alice@example.com',
      emailVerifiedAt: null,
    };
    const txCreate = jest.fn().mockResolvedValue(undefined);
    const txDelete = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(user) },
      emailVerificationToken: {
        create: jest.fn().mockResolvedValue(undefined),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          emailVerificationToken: {
            deleteMany: txDelete,
            create: txCreate,
          },
        }),
      ),
    };
    const mail = { send: jest.fn().mockResolvedValue(undefined) };
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      mail,
    );
    const before = Date.now();
    await service.renvoyerVerificationEmail(user.id);

    const createCalls = txCreate.mock.calls as unknown as Array<
      [TokenCreateArgs]
    >;
    const sendCalls = mail.send.mock.calls as unknown as Array<
      [TransactionalMailMessage]
    >;
    const tokenRow = createCalls[0][0].data;
    const delivered = sendCalls[0][0];
    const token = delivered.text.match(/token=([a-f0-9]{64})/)?.[1];
    expect(token).toBeDefined();
    expect(tokenRow.tokenHash).toBe(
      createHash('sha256')
        .update(token ?? '')
        .digest('hex'),
    );
    expect(tokenRow.tokenHash).not.toBe(token);
    expect(tokenRow.expiresAt.getTime()).toBeGreaterThanOrEqual(
      before + 24 * 60 * 60 * 1000,
    );
    expect(txDelete).toHaveBeenCalledWith({ where: { userId: user.id } });
  });

  it('refuse une URL de frontend non HTTPS ou hors domaine en production', async () => {
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_PUBLIC_URL = 'https://attacker.example';
    const prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'user-1', email: 'alice@example.com' }),
      },
      passwordResetToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue(undefined),
      },
    };
    const mail = { send: jest.fn().mockResolvedValue(undefined) };
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      mail,
    );

    await expect(
      service.demanderReinitialisationMotDePasse('alice@example.com'),
    ).resolves.toBeUndefined();
    expect(mail.send).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.deleteMany).toHaveBeenCalledTimes(2);
  });

  it('supprime le jeton de réinitialisation si le transport échoue', async () => {
    const prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'user-1', email: 'alice@example.com' }),
      },
      passwordResetToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue(undefined),
      },
    };
    const mail = {
      send: jest.fn().mockRejectedValue(new Error('transport unavailable')),
    };
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      mail,
    );
    await expect(
      service.demanderReinitialisationMotDePasse('alice@example.com'),
    ).resolves.toBeUndefined();
    expect(prisma.passwordResetToken.deleteMany.mock.calls).toHaveLength(2);
  });

  it('consomme atomiquement un jeton de reset et révoque les sessions', async () => {
    const token = 'a'.repeat(64);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const tx = {
      passwordResetToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: { update: jest.fn().mockResolvedValue(undefined) },
      authSession: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      extensionPairing: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      extensionPairingToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      watchSession: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const prisma = {
      passwordResetToken: {
        findUnique: jest.fn().mockResolvedValue({ userId: 'user-1' }),
      },
      $transaction: jest.fn(
        (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
      ),
    };
    const revocation = { revoquer: jest.fn() };
    const service = new AuthService(
      prisma as never,
      {} as never,
      revocation as never,
    );
    await service.confirmerReinitialisationMotDePasse(
      token,
      'ValidPassword123!',
    );
    expect(prisma.passwordResetToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash },
      select: { userId: true },
    });
    const consumeCalls = tx.passwordResetToken.updateMany.mock
      .calls as unknown as Array<[ResetConsumeArgs]>;
    expect(consumeCalls[0][0].where).toMatchObject({
      tokenHash,
      consumedAt: null,
    });
    expect(revocation.revoquer).toHaveBeenCalledWith('user-1');

    tx.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.confirmerReinitialisationMotDePasse(token, 'ValidPassword123!'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
