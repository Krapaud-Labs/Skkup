import { BadRequestException, Logger } from '@nestjs/common';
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

function creerSignal() {
  let declencher!: () => void;
  const promise = new Promise<void>((resolve) => {
    declencher = resolve;
  });
  return { promise, declencher };
}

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
    await expect(service.renvoyerVerificationEmail(user.id)).resolves.toBe(
      true,
    );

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
    const nettoyageTermine = creerSignal();
    const deleteMany = jest.fn((args: { where: Record<string, unknown> }) => {
      if ('tokenHash' in args.where) nettoyageTermine.declencher();
      return Promise.resolve({ count: 0 });
    });
    const prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'user-1', email: 'alice@example.com' }),
      },
      passwordResetToken: {
        deleteMany,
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
    await nettoyageTermine.promise;
    expect(mail.send).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.deleteMany).toHaveBeenCalledTimes(2);
  });

  it('supprime le jeton de réinitialisation si le transport échoue', async () => {
    process.env.FRONTEND_PUBLIC_URL = 'http://localhost:3000';
    const nettoyageTermine = creerSignal();
    const deleteMany = jest.fn((args: { where: Record<string, unknown> }) => {
      if ('tokenHash' in args.where) nettoyageTermine.declencher();
      return Promise.resolve({ count: 0 });
    });
    const prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'user-1', email: 'alice@example.com' }),
      },
      passwordResetToken: {
        deleteMany,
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
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    await expect(
      service.demanderReinitialisationMotDePasse('alice@example.com'),
    ).resolves.toBeUndefined();
    await nettoyageTermine.promise;
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(prisma.passwordResetToken.deleteMany.mock.calls).toHaveLength(2);
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    log.mockRestore();
    warn.mockRestore();
  });

  it('ne distingue pas un compte inconnu dans le résultat du reset', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(null) },
      passwordResetToken: {
        deleteMany: jest.fn(),
        create: jest.fn(),
      },
    };
    const mail = { send: jest.fn() };
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      mail,
    );

    await expect(
      service.demanderReinitialisationMotDePasse('unknown@example.com'),
    ).resolves.toBeUndefined();
    expect(mail.send).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('répond avant la recherche utilisateur et le transport du reset', async () => {
    process.env.FRONTEND_PUBLIC_URL = 'http://localhost:3000';
    let terminerRecherche:
      ((value: { id: string; email: string }) => void) | undefined;
    const findUnique = jest.fn(
      () =>
        new Promise<{ id: string; email: string }>((resolve) => {
          terminerRecherche = resolve;
        }),
    );
    const sendLance = creerSignal();
    const send = jest.fn(() => {
      sendLance.declencher();
      return new Promise<void>(() => undefined);
    });
    const prisma = {
      user: { findUnique },
      passwordResetToken: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue(undefined),
      },
    };
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      { send },
    );

    await expect(
      service.demanderReinitialisationMotDePasse('alice@example.com'),
    ).resolves.toBeUndefined();
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();

    terminerRecherche?.({ id: 'user-1', email: 'alice@example.com' });
    await sendLance.promise;
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('signale un renvoi de vérification échoué et supprime le jeton associé', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 0 });
    const create = jest.fn().mockResolvedValue(undefined);
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'alice@example.com',
          emailVerifiedAt: null,
        }),
      },
      emailVerificationToken: {
        deleteMany,
        create,
      },
      $transaction: jest.fn((callback: (tx: unknown) => Promise<unknown>) =>
        callback({ emailVerificationToken: { deleteMany, create } }),
      ),
    };
    const mail = {
      send: jest.fn().mockRejectedValue(new Error('private provider response')),
    };
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      mail,
    );
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    await expect(service.renvoyerVerificationEmail('user-1')).resolves.toBe(
      false,
    );
    expect(deleteMany).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(
      'transactional_mail verification resend failed',
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain('alice@example.com');
    expect(JSON.stringify(warn.mock.calls)).not.toContain(
      'private provider response',
    );
    warn.mockRestore();
  });

  it('indique un transport absent sans créer de jeton de vérification', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'alice@example.com',
          emailVerifiedAt: null,
        }),
      },
      emailVerificationToken: {
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
    };
    const service = new AuthService(prisma as never, {} as never, {} as never);
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    await expect(service.renvoyerVerificationEmail('user-1')).resolves.toBe(
      false,
    );
    expect(prisma.emailVerificationToken.create).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      'transactional_mail verification resend transport_unavailable',
    );
    warn.mockRestore();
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

  it('envoie le bienvenue seulement après la consommation réussie du jeton', async () => {
    const tx = {
      emailVerificationToken: {
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
      },
      user: {
        update: jest.fn().mockResolvedValue({
          email: 'alice@example.com',
          pseudo: 'Alice',
          cguVersion:
            '2026-12-26-095119836b206137e95c3e1f7d776256fe256d410c2a8080fa8d2c91de61701c',
          cguAcceptedAt: new Date('2026-12-26T14:00:00.000Z'),
          reglementVersion:
            '2026-12-26-e6448fd7c57df57b56dc2b9fb7075c9251ecab1cff83553b7a26cfb5e1c575b0',
          reglementAcceptedAt: new Date('2026-12-26T14:00:00.000Z'),
        }),
      },
    };
    const prisma = {
      emailVerificationToken: {
        findUnique: jest.fn().mockResolvedValue({ userId: 'user-1' }),
      },
      $transaction: jest.fn(
        (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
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

    await expect(
      service.confirmerAdresseEmail('valid-token'),
    ).resolves.toBeUndefined();
    await expect(
      service.confirmerAdresseEmail('valid-token'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mail.send).toHaveBeenCalledTimes(1);
    const sentMessages = mail.send.mock.calls as unknown as Array<
      [TransactionalMailMessage]
    >;
    expect(sentMessages[0][0]).toMatchObject({
      to: 'alice@example.com',
      subject: 'Bienvenue sur SKKUP : ton aventure commence ici !',
    });
    expect(sentMessages[0][0].text).toContain(
      'Documents acceptés à l’inscription le 26 décembre 2026 à 15:00 :',
    );
    expect(tx.emailVerificationToken.updateMany).toHaveBeenCalledTimes(2);
    expect(tx.user.update).toHaveBeenCalledTimes(1);
  });

  it('ne produit aucun bienvenue si le jeton n’a pas été consommé', async () => {
    const tx = {
      emailVerificationToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user: { update: jest.fn() },
    };
    const prisma = {
      emailVerificationToken: {
        findUnique: jest.fn().mockResolvedValue({ userId: 'user-1' }),
      },
      $transaction: jest.fn(
        (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
      ),
    };
    const mail = { send: jest.fn() };
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      mail,
    );

    await expect(
      service.confirmerAdresseEmail('used-token'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mail.send).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('conserve la validation si le transport du bienvenue échoue', async () => {
    const tx = {
      emailVerificationToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        update: jest.fn().mockResolvedValue({
          email: 'alice@example.com',
          pseudo: 'Alice',
        }),
      },
    };
    const prisma = {
      emailVerificationToken: {
        findUnique: jest.fn().mockResolvedValue({ userId: 'user-1' }),
      },
      $transaction: jest.fn(
        (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
      ),
    };
    const mail = {
      send: jest.fn().mockRejectedValue(new Error('private provider response')),
    };
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      undefined,
      mail,
    );

    await expect(
      service.confirmerAdresseEmail('valid-token'),
    ).resolves.toBeUndefined();
    expect(tx.emailVerificationToken.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.user.update).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('transactional_mail welcome failed');
    expect(JSON.stringify(warn.mock.calls)).not.toContain(
      'private provider response',
    );
    warn.mockRestore();
  });

  it('valide le compte sans transport et journalise uniquement un message générique', async () => {
    const tx = {
      emailVerificationToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        update: jest.fn().mockResolvedValue({
          email: 'alice@example.com',
          pseudo: 'Alice',
        }),
      },
    };
    const prisma = {
      emailVerificationToken: {
        findUnique: jest.fn().mockResolvedValue({ userId: 'user-1' }),
      },
      $transaction: jest.fn(
        (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
      ),
    };
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const service = new AuthService(prisma as never, {} as never, {} as never);

    await expect(
      service.confirmerAdresseEmail('valid-token'),
    ).resolves.toBeUndefined();
    expect(tx.emailVerificationToken.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.user.update).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      'transactional_mail welcome transport_unavailable',
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain('alice@example.com');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Alice');
    warn.mockRestore();
  });
});
