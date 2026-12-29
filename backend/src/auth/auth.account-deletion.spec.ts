import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AuthService } from './auth.service';
import { SessionRevocationService } from './session-revocation.service';

type ModeleMock = Record<string, jest.Mock>;

function creerModele(methods: string[]): ModeleMock {
  return Object.fromEntries(methods.map((method) => [method, jest.fn()]));
}

function creerFixture() {
  const tx = {
    user: creerModele(['findUnique', 'updateMany', 'delete']),
    fraudFlag: creerModele(['findFirst', 'updateMany']),
    raffleTicket: creerModele(['findFirst', 'updateMany', 'deleteMany']),
    raffleWinner: creerModele(['findFirst', 'updateMany']),
    announcement: creerModele(['findFirst']),
    managedContent: creerModele(['findFirst']),
    contentVersion: creerModele(['findFirst']),
    contentAuditEvent: creerModele(['findFirst']),
    raffleDrawAudit: creerModele(['findFirst']),
    watchSession: creerModele(['updateMany']),
    pointsTransaction: creerModele(['updateMany']),
    shopPurchase: creerModele(['updateMany']),
    scratchCard: creerModele(['deleteMany']),
  };

  const models = Object.values(tx);
  for (const model of models) {
    for (const method of Object.values(model)) {
      method.mockResolvedValue(null);
    }
  }
  tx.user.findUnique.mockResolvedValue({
    id: 'viewer-test',
    role: 'VIEWER',
    actif: true,
  });
  tx.user.updateMany.mockResolvedValue({ count: 1 });
  tx.user.delete.mockResolvedValue({ id: 'viewer-test' });
  tx.fraudFlag.updateMany.mockResolvedValue({ count: 0 });
  tx.raffleTicket.updateMany.mockResolvedValue({ count: 0 });
  tx.raffleTicket.deleteMany.mockResolvedValue({ count: 0 });
  tx.raffleWinner.updateMany.mockResolvedValue({ count: 0 });
  tx.watchSession.updateMany.mockResolvedValue({ count: 0 });
  tx.pointsTransaction.updateMany.mockResolvedValue({ count: 0 });
  tx.shopPurchase.updateMany.mockResolvedValue({ count: 0 });
  tx.scratchCard.deleteMany.mockResolvedValue({ count: 0 });

  const prisma = {
    ...tx,
    $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) =>
      Promise.resolve(callback(tx)),
    ),
  };
  const sessionRevocation = { revoquer: jest.fn() };
  const realtime = {
    notifierNombreUtilisateurs: jest.fn().mockResolvedValue(undefined),
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    {} as JwtService,
    sessionRevocation as unknown as SessionRevocationService,
    realtime as unknown as RealtimeService,
  );

  return { service, prisma, tx, sessionRevocation, realtime };
}

describe('AuthService.supprimerCompteViewer', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('détache les preuves conservées, les planifie à douze mois puis révoque les accès après commit', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-24T12:00:00.000Z'));
    const { service, prisma, tx, sessionRevocation, realtime } = creerFixture();

    await service.supprimerCompteViewer('viewer-test');

    const retention = new Date('2027-12-24T12:00:00.000Z');
    expect(tx.watchSession.updateMany).toHaveBeenNthCalledWith(1, {
      where: { userId: 'viewer-test', statut: 'EN_COURS' },
      data: {
        statut: 'INVALIDEE',
        dernierHeartbeatAt: new Date('2026-12-24T12:00:00.000Z'),
      },
    });
    expect(tx.watchSession.updateMany).toHaveBeenNthCalledWith(2, {
      where: { userId: 'viewer-test' },
      data: { userId: null },
    });
    expect(tx.pointsTransaction.updateMany).toHaveBeenCalledWith({
      where: { userId: 'viewer-test' },
      data: { userId: null, retentionExpiresAt: retention },
    });
    expect(tx.shopPurchase.updateMany).toHaveBeenCalledWith({
      where: { userId: 'viewer-test' },
      data: { userId: null, retentionExpiresAt: retention },
    });
    expect(tx.raffleTicket.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'viewer-test', raffleId: null },
    });
    expect(tx.raffleTicket.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(
      tx.raffleTicket.updateMany.mock.invocationCallOrder[0],
    );
    expect(tx.fraudFlag.updateMany).toHaveBeenCalledWith({
      where: { userId: 'viewer-test' },
      data: {
        userId: null,
        details: 'Détail neutralisé après suppression du compte.',
      },
    });
    expect(tx.user.delete).toHaveBeenCalledWith({
      where: { id: 'viewer-test' },
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(sessionRevocation.revoquer).toHaveBeenCalledWith('viewer-test');
    expect(realtime.notifierNombreUtilisateurs).toHaveBeenCalledTimes(1);
  });

  it('calcule douze mois calendaires depuis la suppression, y compris après un 29 février', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2028-02-29T12:00:00.000Z'));
    const { service, tx } = creerFixture();

    await service.supprimerCompteViewer('viewer-test');

    const retention = new Date('2029-02-28T12:00:00.000Z');
    expect(tx.pointsTransaction.updateMany).toHaveBeenCalledWith({
      where: { userId: 'viewer-test' },
      data: { userId: null, retentionExpiresAt: retention },
    });
    expect(tx.shopPurchase.updateMany).toHaveBeenCalledWith({
      where: { userId: 'viewer-test' },
      data: { userId: null, retentionExpiresAt: retention },
    });
  });

  it('refuse un viewer avec un signalement ouvert sans poursuivre les mutations ni révoquer sa session', async () => {
    const { service, tx, sessionRevocation, realtime } = creerFixture();
    tx.fraudFlag.findFirst.mockResolvedValue({ id: 'fraud-open-test' });

    await expect(service.supprimerCompteViewer('viewer-test')).rejects.toThrow(
      new ConflictException(
        'La suppression attend la clôture du signalement, du tirage ou de la remise de lot en cours.',
      ),
    );

    expect(tx.pointsTransaction.updateMany).not.toHaveBeenCalled();
    expect(tx.shopPurchase.updateMany).not.toHaveBeenCalled();
    expect(tx.scratchCard.deleteMany).not.toHaveBeenCalled();
    expect(tx.user.delete).not.toHaveBeenCalled();
    expect(sessionRevocation.revoquer).not.toHaveBeenCalled();
    expect(realtime.notifierNombreUtilisateurs).not.toHaveBeenCalled();
  });

  it('refuse la suppression tant qu’un ticket gelé attend le beacon', async () => {
    const { service, tx, sessionRevocation } = creerFixture();
    tx.raffleTicket.findFirst.mockResolvedValue({ id: 'ticket-frozen' });

    await expect(service.supprimerCompteViewer('viewer-test')).rejects.toThrow(
      new ConflictException(
        'La suppression attend la clôture du signalement, du tirage ou de la remise de lot en cours.',
      ),
    );

    expect(tx.raffleTicket.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'viewer-test',
        raffle: { statut: { in: ['OUVERT', 'EN_ATTENTE_BEACON', 'CLOTURE'] } },
      },
      select: { id: true },
    });
    expect(tx.user.delete).not.toHaveBeenCalled();
    expect(sessionRevocation.revoquer).not.toHaveBeenCalled();
  });

  it('refuse un compte absent avant de modifier ou de supprimer des données', async () => {
    const { service, tx, sessionRevocation, realtime } = creerFixture();
    tx.user.findUnique.mockResolvedValue(null);

    await expect(
      service.supprimerCompteViewer('missing-viewer'),
    ).rejects.toThrow(new UnauthorizedException('Session invalide.'));

    expect(tx.user.updateMany).not.toHaveBeenCalled();
    expect(tx.user.delete).not.toHaveBeenCalled();
    expect(sessionRevocation.revoquer).not.toHaveBeenCalled();
    expect(realtime.notifierNombreUtilisateurs).not.toHaveBeenCalled();
  });
});
